//! 演示预览窗口：一页幻灯片和翻页。排版与 pptx 在旁边的 crate 里。

mod bar;
mod host;
mod paint;

pub use host::run;

use std::path::PathBuf;
use std::sync::Arc;

use ppt_layout::SlideEngine;
use ppt_model::Deck;
use winit::application::ApplicationHandler;
use winit::dpi::{LogicalSize, PhysicalPosition};
use winit::event::{ElementState, MouseButton, WindowEvent};
use winit::event_loop::ActiveEventLoop;
use winit::keyboard::{Key, ModifiersState, NamedKey};
use winit::window::{Window, WindowId};

use paint::Surface;

pub struct App {
    window: Option<Arc<Window>>,
    surface: Option<Surface>,
    engine: SlideEngine,
    deck: Deck,
    path: Option<PathBuf>,
    slide: usize,
    selected: Option<usize>,
    note: String,
    preedit: String,
    modifiers: ModifiersState,
    pointer: PhysicalPosition<f64>,
    view_key: Option<(usize, u64, u16)>,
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
            engine: SlideEngine::new(),
            deck: Deck::new(),
            path: None,
            slide: 0,
            selected: None,
            note: String::new(),
            preedit: String::new(),
            modifiers: ModifiersState::empty(),
            pointer: PhysicalPosition::new(0.0, 0.0),
            view_key: None,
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

    fn invalidate(&mut self) {
        self.view_key = None;
    }

    fn change_slide(&mut self, delta: i32) {
        let count = self.deck.slide_count() as i32;
        if count == 0 {
            return;
        }
        self.slide = (self.slide as i32 + delta).rem_euclid(count) as usize;
        self.selected = None;
        self.preedit.clear();
        self.invalidate();
        self.request_redraw();
    }

    fn shortcut(&mut self, text: &str) {
        match text.to_ascii_lowercase().as_str() {
            "o" => self.open_file(),
            _ => return,
        }
        self.request_redraw();
    }

    fn open_file(&mut self) {
        let Some(path) = rfd::FileDialog::new()
            .add_filter("PowerPoint", &["pptx"])
            .pick_file()
        else {
            return;
        };
        self.open_path(&path);
    }
}

impl ApplicationHandler for App {
    fn resumed(&mut self, event_loop: &ActiveEventLoop) {
        if self.window.is_some() {
            return;
        }
        let attributes = Window::default_attributes()
            .with_title("演示预览")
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
                self.invalidate();
                self.request_redraw();
            }
            WindowEvent::ModifiersChanged(modifiers) => self.modifiers = modifiers.state(),
            WindowEvent::Ime(_) => {}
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
                        self.shortcut(text);
                    }
                    return;
                }
                match &event.logical_key {
                    Key::Named(NamedKey::ArrowLeft)
                    | Key::Named(NamedKey::PageUp)
                    | Key::Named(NamedKey::Home) => self.change_slide(-1),
                    Key::Named(NamedKey::ArrowRight)
                    | Key::Named(NamedKey::PageDown)
                    | Key::Named(NamedKey::End)
                    | Key::Named(NamedKey::Space) => self.change_slide(1),
                    _ => {}
                }
            }
            WindowEvent::CursorMoved { position, .. } => self.pointer = position,
            WindowEvent::MouseInput { state, button, .. } => {
                if button != MouseButton::Left || state != ElementState::Pressed {
                    return;
                }
                if self.press_bar(self.pointer.x as f32, self.pointer.y as f32) {
                    return;
                }
                self.selected = self.hit(self.pointer.x as f32, self.pointer.y as f32);
                self.request_redraw();
            }
            _ => {}
        }
    }
}
