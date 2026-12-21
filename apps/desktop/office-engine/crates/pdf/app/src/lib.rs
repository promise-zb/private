//! PDF 预览窗口：打开、翻页和滚动。光栅用 hayro。

mod host;
mod ink;
mod paint;

pub use host::run;

use std::path::PathBuf;
use std::sync::Arc;

use hayro::hayro_syntax::Pdf;
use winit::application::ApplicationHandler;
use winit::dpi::{LogicalSize, PhysicalPosition};
use winit::event::{ElementState, MouseButton, MouseScrollDelta, WindowEvent};
use winit::event_loop::ActiveEventLoop;
use winit::keyboard::{Key, ModifiersState, NamedKey};
use winit::window::{Window, WindowId};

use ink::Ink;
use paint::{PageInk, Surface};

pub struct App {
    window: Option<Arc<Window>>,
    surface: Option<Surface>,
    pdf: Option<Pdf>,
    path: Option<PathBuf>,
    page: usize,
    pages: usize,
    scroll: f32,
    note: String,
    modifiers: ModifiersState,
    pointer: PhysicalPosition<f64>,
    home_request: bool,
    embedded: bool,
    ink: Option<PageInk>,
    cache_key: Option<(usize, u16)>,
    glyphs: Ink,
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
            pdf: None,
            path: None,
            page: 0,
            pages: 0,
            scroll: 0.0,
            note: String::new(),
            modifiers: ModifiersState::empty(),
            pointer: PhysicalPosition::new(0.0, 0.0),
            home_request: false,
            embedded: false,
            ink: None,
            cache_key: None,
            glyphs: Ink::new(),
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

    fn change_page(&mut self, delta: i32) {
        if self.pages == 0 {
            return;
        }
        let next = self.page as i32 + delta;
        if next < 0 || next >= self.pages as i32 {
            return;
        }
        self.page = next as usize;
        self.scroll = 0.0;
        self.cache_key = None;
        self.request_redraw();
    }

    fn open_file(&mut self) {
        let Some(path) = rfd::FileDialog::new()
            .add_filter("PDF", &["pdf"])
            .pick_file()
        else {
            return;
        };
        self.open_path(&path);
    }

    fn press_bar(&mut self, x: f32, y: f32) -> bool {
        let scale = self.scale();
        if y > 36.0 * scale {
            return false;
        }
        if self.embedded && x < 72.0 * scale {
            self.home_request = true;
            return true;
        }
        let open_x = if self.embedded {
            80.0 * scale
        } else {
            12.0 * scale
        };
        if x >= open_x && x < open_x + 56.0 * scale {
            self.open_file();
            return true;
        }
        if x >= open_x + 64.0 * scale && x < open_x + 120.0 * scale {
            self.change_page(-1);
            return true;
        }
        if x >= open_x + 128.0 * scale && x < open_x + 184.0 * scale {
            self.change_page(1);
            return true;
        }
        false
    }
}

impl ApplicationHandler for App {
    fn resumed(&mut self, event_loop: &ActiveEventLoop) {
        if self.window.is_some() {
            return;
        }
        let attributes = Window::default_attributes()
            .with_title("PDF 预览")
            .with_inner_size(LogicalSize::new(1100.0, 720.0));
        let window = Arc::new(event_loop.create_window(attributes).expect("创建窗口"));
        window.set_ime_allowed(false);
        let context = softbuffer::Context::new(window.clone()).expect("绘图上下文");
        let surface = softbuffer::Surface::new(&context, window.clone()).expect("绘图表面");
        self.window = Some(window);
        self.surface = Some(Surface { context, surface });
        self.request_redraw();
    }

    fn window_event(&mut self, event_loop: &ActiveEventLoop, _id: WindowId, event: WindowEvent) {
        match event {
            WindowEvent::CloseRequested => event_loop.exit(),
            WindowEvent::RedrawRequested => self.paint(),
            WindowEvent::ScaleFactorChanged { .. } | WindowEvent::Resized(_) => {
                self.cache_key = None;
                self.request_redraw();
            }
            WindowEvent::ModifiersChanged(modifiers) => self.modifiers = modifiers.state(),
            WindowEvent::KeyboardInput {
                event,
                is_synthetic,
                ..
            } => {
                if event.state != ElementState::Pressed || is_synthetic {
                    return;
                }
                let command = self.modifiers.super_key() || self.modifiers.control_key();
                if command {
                    if let Key::Character(text) = &event.logical_key {
                        if text.eq_ignore_ascii_case("o") {
                            self.open_file();
                        }
                    }
                    return;
                }
                match &event.logical_key {
                    Key::Named(NamedKey::ArrowLeft)
                    | Key::Named(NamedKey::PageUp)
                    | Key::Named(NamedKey::Home) => self.change_page(-1),
                    Key::Named(NamedKey::ArrowRight)
                    | Key::Named(NamedKey::PageDown)
                    | Key::Named(NamedKey::End)
                    | Key::Named(NamedKey::Space) => self.change_page(1),
                    Key::Named(NamedKey::ArrowUp) => {
                        self.scroll = (self.scroll - 48.0).max(0.0);
                        self.request_redraw();
                    }
                    Key::Named(NamedKey::ArrowDown) => {
                        self.scroll += 48.0;
                        self.request_redraw();
                    }
                    _ => {}
                }
            }
            WindowEvent::MouseWheel { delta, .. } => {
                let lines = match delta {
                    MouseScrollDelta::LineDelta(_, y) => -y,
                    MouseScrollDelta::PixelDelta(offset) => -offset.y as f32 / 24.0,
                };
                self.scroll = (self.scroll + lines * 48.0).max(0.0);
                self.request_redraw();
            }
            WindowEvent::CursorMoved { position, .. } => self.pointer = position,
            WindowEvent::MouseInput { state, button, .. } => {
                if button != MouseButton::Left || state != ElementState::Pressed {
                    return;
                }
                let _ = self.press_bar(self.pointer.x as f32, self.pointer.y as f32);
            }
            _ => {}
        }
    }
}
