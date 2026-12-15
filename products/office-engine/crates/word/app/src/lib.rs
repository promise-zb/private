//! 桌面外壳。页面怎么画在 paint.rs，文档、排版、docx 都在旁边的 crate 里。

mod bar;
mod host;
mod paint;

pub use host::run;

use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, Instant};

use winit::application::ApplicationHandler;
use winit::dpi::{LogicalSize, PhysicalPosition};
use winit::event::{ElementState, Ime, MouseButton, MouseScrollDelta, WindowEvent};
use winit::event_loop::{ActiveEventLoop, ControlFlow};
use winit::keyboard::{Key, ModifiersState, NamedKey};
use winit::window::{Window, WindowId};
use word_layout::{move_in_frame, LayoutEngine, Motion};
use word_model::{Document, Look, Position, Session};

use bar::MenuKind;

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
    last_commit: Option<(Instant, String)>,
    menu: Option<MenuKind>,
    brush: Option<Look>,
    home_request: bool,
    embedded: bool,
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
            last_commit: None,
            menu: None,
            brush: None,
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

    fn save_file(&mut self, save_as: bool) {
        let chosen = if !save_as { self.path.clone() } else { None };
        let Some(path) = chosen.or_else(|| {
            rfd::FileDialog::new()
                .add_filter("Word", &["docx"])
                .set_file_name("未命名.docx")
                .save_file()
                .map(ensure_docx)
        }) else {
            return;
        };
        match word_docx::save(&path, &self.session.document) {
            Ok(()) => {
                self.path = Some(path);
                self.note.clear();
                self.refresh_title();
            }
            Err(error) => self.note = format!("保存失败：{error}"),
        }
        self.request_redraw();
    }

    fn insert_text(&mut self, text: &str) {
        if let Some((when, committed)) = &self.last_commit {
            if when.elapsed() < Duration::from_millis(40) && committed == text {
                return;
            }
        }
        self.session.insert(text);
        self.note.clear();
        self.sync();
        self.request_redraw();
    }

    fn shortcut(&mut self, text: &str) {
        let shift = self.modifiers.shift_key();
        match text.to_ascii_lowercase().as_str() {
            "n" => {
                self.session.replace_document(Document::new());
                self.path = None;
                self.note.clear();
                self.scroll = 0.0;
            }
            "o" => self.open_file(),
            "s" => self.save_file(shift),
            "b" => self.session.toggle_bold(),
            "i" => self.session.toggle_italic(),
            "u" => self.session.toggle_underline(),
            "x" if shift => self.session.toggle_strike(),
            "c" => {
                self.copy_text();
                return;
            }
            "x" => {
                self.cut_text();
                return;
            }
            "v" => {
                self.paste_text();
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
            "z" if shift => self.session.redo(),
            "z" => self.session.undo(),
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

    fn cut_text(&mut self) {
        if !self.copy_text() {
            return;
        }
        self.session.backspace();
        self.sync();
        self.request_redraw();
    }

    fn paste_text(&mut self) {
        let text = match arboard::Clipboard::new().and_then(|mut clipboard| clipboard.get_text()) {
            Ok(text) => text,
            Err(error) => {
                self.note = format!("粘贴失败：{error}");
                self.request_redraw();
                return;
            }
        };
        self.insert_text(&text);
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
}

impl ApplicationHandler for App {
    fn resumed(&mut self, event_loop: &ActiveEventLoop) {
        if self.window.is_some() {
            return;
        }
        let attributes = Window::default_attributes()
            .with_title("Word")
            .with_inner_size(LogicalSize::new(1100.0, 860.0));
        let window = Arc::new(event_loop.create_window(attributes).expect("创建窗口"));
        window.set_ime_allowed(true);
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
            WindowEvent::Ime(Ime::Preedit(text, _)) => {
                self.preedit = text;
                self.request_redraw();
            }
            WindowEvent::Ime(Ime::Commit(text)) => {
                self.preedit.clear();
                self.last_commit = Some((Instant::now(), text.clone()));
                self.session.insert(&text);
                self.note.clear();
                self.sync();
                self.request_redraw();
            }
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
                    Key::Named(NamedKey::Backspace) => {
                        self.session.backspace();
                        self.sync();
                        self.request_redraw();
                    }
                    Key::Named(NamedKey::Delete) => {
                        self.session.delete_forward();
                        self.sync();
                        self.request_redraw();
                    }
                    Key::Named(NamedKey::Enter) => {
                        self.session.enter();
                        self.sync();
                        self.request_redraw();
                    }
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
                    Key::Named(NamedKey::Space) => self.insert_text(" "),
                    Key::Named(NamedKey::Tab) => self.insert_text("\t"),
                    Key::Character(text) => self.insert_text(text),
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
                } else if self.menu.is_some() {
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

fn ensure_docx(mut path: PathBuf) -> PathBuf {
    let is_docx = path
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("docx"));
    if !is_docx {
        path.set_extension("docx");
    }
    path
}
