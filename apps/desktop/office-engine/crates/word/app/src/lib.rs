//! 文字预览窗口。页面怎么画在 paint.rs，文档、排版、docx 都在旁边的 crate 里。

mod bar;
mod host;
mod paint;

pub use host::run;

use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, Instant};

use winit::application::ApplicationHandler;
use winit::dpi::{LogicalSize, PhysicalPosition};
use winit::event::{ElementState, MouseButton, MouseScrollDelta, WindowEvent};
use winit::event_loop::{ActiveEventLoop, ControlFlow};
use winit::keyboard::{Key, ModifiersState, NamedKey};
use winit::window::{Window, WindowId};
use word_layout::{move_in_frame, LayoutEngine, Motion};
use word_model::{Position, Session};

struct Surface {
    // Surface 内部引用它，字段本身不读。
    #[allow(dead_code)]
    context: softbuffer::Context<Arc<Window>>,
    surface: softbuffer::Surface<Arc<Window>, Arc<Window>>,
}

pub struct App {
    window: Option<Arc<Window>>,
    surface: Option<Surface>,
    engine: LayoutEngine,
    session: Session,
    path: Option<PathBuf>,
    note: String,
    scroll: f32,
    modifiers: ModifiersState,
    pointer: PhysicalPosition<f64>,
    dragging: bool,
    preedit: String,
    caret_on: bool,
    last_blink: Instant,
    home_request: bool,
    embedded: bool,
}

impl Default for App {
    fn default() -> Self {
        Self::new()
    }
}

impl App {
    pub fn new() -> Self {
        Self {
            window: None,
            surface: None,
            engine: LayoutEngine::new(),
            session: Session::new(),
            path: None,
            note: String::new(),
            scroll: 0.0,
            modifiers: ModifiersState::empty(),
            pointer: PhysicalPosition::new(0.0, 0.0),
            dragging: false,
            preedit: String::new(),
            caret_on: true,
            last_blink: Instant::now(),
            home_request: false,
            embedded: false,
        }
    }

    fn scale(&self) -> f32 {
        self.window
            .as_ref()
            .map(|window| window.scale_factor() as f32)
            .filter(|scale| scale.is_finite() && *scale > 0.0)
            .unwrap_or(1.0)
    }

    fn request_redraw(&self) {
        if let Some(window) = &self.window {
            window.request_redraw();
        }
    }

    fn sync(&mut self) {
        self.engine.sync(&self.session.document, self.scale());
        self.reveal_caret();
    }

    fn open_file(&mut self) {
        let Some(path) = rfd::FileDialog::new()
            .add_filter("Word", &["docx"])
            .pick_file()
        else {
            return;
        };
        self.open_path(&path);
    }

    fn shortcut(&mut self, text: &str) {
        match text.to_ascii_lowercase().as_str() {
            "o" => self.open_file(),
            "c" => {
                self.copy_text();
                return;
            }
            "a" => {
                let last = self.session.document.paragraph_count() - 1;
                let offset = self.session.document.paragraph(last).text.len();
                self.session.anchor = Position::start();
                self.session.caret = Position {
                    paragraph: last,
                    offset,
                };
            }
            _ => return,
        }
        self.sync();
        self.request_redraw();
    }

    fn copy_text(&mut self) -> bool {
        let text = self.session.selected_text();
        if text.is_empty() {
            return false;
        }
        match arboard::Clipboard::new().and_then(|mut clipboard| clipboard.set_text(text)) {
            Ok(()) => {
                self.note.clear();
                true
            }
            Err(error) => {
                self.note = format!("复制失败：{error}");
                self.request_redraw();
                false
            }
        }
    }

    fn move_caret(&mut self, motion: Motion, select: bool) {
        self.engine.sync(&self.session.document, self.scale());
        let caret = self.session.caret;
        let mut preferred = self.session.preferred_x;
        let next = move_in_frame(self.engine.frame(), caret, motion, &mut preferred);
        let keep_x = matches!(motion, Motion::Up | Motion::Down);
        self.session.preferred_x = preferred;
        self.session.place(next, select, keep_x);
        self.reveal_caret();
        self.request_redraw();
    }

    fn scroll_page(&mut self, direction: f32) {
        let height = self
            .window
            .as_ref()
            .map(|window| window.inner_size().height as f32)
            .unwrap_or(800.0);
        self.scroll = (self.scroll + direction * height * 0.9).max(0.0);
        self.request_redraw();
    }
}

impl ApplicationHandler for App {
    fn resumed(&mut self, event_loop: &ActiveEventLoop) {
        if self.window.is_some() {
            return;
        }
        let attributes = Window::default_attributes()
            .with_title("文字预览")
            .with_inner_size(LogicalSize::new(1100.0, 860.0));
        let window = Arc::new(event_loop.create_window(attributes).expect("创建窗口"));
        window.set_ime_allowed(false);
        let context = softbuffer::Context::new(window.clone()).expect("绘图上下文");
        let surface = softbuffer::Surface::new(&context, window.clone()).expect("绘图表面");
        self.window = Some(window);
        self.surface = Some(Surface { context, surface });
        self.request_redraw();
    }

    fn about_to_wait(&mut self, event_loop: &ActiveEventLoop) {
        if self.last_blink.elapsed() >= Duration::from_millis(530) {
            self.caret_on = !self.caret_on;
            self.last_blink = Instant::now();
            self.request_redraw();
        }
        event_loop.set_control_flow(ControlFlow::WaitUntil(
            Instant::now() + Duration::from_millis(530),
        ));
    }

    fn window_event(&mut self, event_loop: &ActiveEventLoop, _id: WindowId, event: WindowEvent) {
        match event {
            WindowEvent::CloseRequested => event_loop.exit(),
            WindowEvent::RedrawRequested => self.paint(),
            WindowEvent::ScaleFactorChanged { .. } => self.request_redraw(),
            WindowEvent::Resized(_) => self.request_redraw(),
            WindowEvent::ModifiersChanged(modifiers) => {
                self.modifiers = modifiers.state();
            }
            WindowEvent::Ime(_) => {}
            WindowEvent::KeyboardInput {
                event,
                is_synthetic,
                ..
            } => {
                if event.state != ElementState::Pressed || is_synthetic {
                    return;
                }
                let select = self.modifiers.shift_key();
                let command = self.modifiers.super_key() || self.modifiers.control_key();
                if command {
                    if let Key::Character(text) = &event.logical_key {
                        self.shortcut(text);
                    }
                    return;
                }
                match &event.logical_key {
                    Key::Named(NamedKey::ArrowLeft) => {
                        self.session.move_left(select);
                        self.reveal_caret();
                        self.request_redraw();
                    }
                    Key::Named(NamedKey::ArrowRight) => {
                        self.session.move_right(select);
                        self.reveal_caret();
                        self.request_redraw();
                    }
                    Key::Named(NamedKey::ArrowUp) => self.move_caret(Motion::Up, select),
                    Key::Named(NamedKey::ArrowDown) => self.move_caret(Motion::Down, select),
                    Key::Named(NamedKey::Home) => self.move_caret(Motion::Home, select),
                    Key::Named(NamedKey::End) => self.move_caret(Motion::End, select),
                    Key::Named(NamedKey::PageUp) => self.scroll_page(-1.0),
                    Key::Named(NamedKey::PageDown) => self.scroll_page(1.0),
                    _ => {}
                }
            }
            WindowEvent::MouseWheel { delta, .. } => {
                let scale = self.scale();
                let delta = match delta {
                    MouseScrollDelta::LineDelta(_, y) => -y * 48.0 * scale,
                    MouseScrollDelta::PixelDelta(offset) => -offset.y as f32,
                };
                self.scroll = (self.scroll + delta).max(0.0);
                self.request_redraw();
            }
            WindowEvent::CursorMoved { position, .. } => {
                self.pointer = position;
                if self.dragging {
                    let caret = self.hit_at(position);
                    self.session.set_caret(caret, true);
                    self.request_redraw();
                }
            }
            WindowEvent::MouseInput { state, button, .. } => {
                if button != MouseButton::Left {
                    return;
                }
                if state == ElementState::Pressed {
                    self.press_at_pointer();
                } else {
                    self.release_pointer();
                }
            }
            _ => {}
        }
    }
}
