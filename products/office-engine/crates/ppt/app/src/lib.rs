//! PPT 窗口：一页幻灯片、文本框和翻页。排版与 pptx 在旁边的 crate 里。

mod bar;
mod host;
mod paint;

pub use host::run;

use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, Instant};

use ppt_layout::SlideEngine;
use ppt_model::{Deck, EmuBox, Shape};
use winit::application::ApplicationHandler;
use winit::dpi::{LogicalSize, PhysicalPosition};
use winit::event::{ElementState, Ime, MouseButton, WindowEvent};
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
    last_commit: Option<(Instant, String)>,
    view_key: Option<(usize, u64, u16)>,
    home_request: bool,
    embedded: bool,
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
            last_commit: None,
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

    fn type_text(&mut self, text: &str) {
        if let Some((when, committed)) = &self.last_commit {
            if when.elapsed() < Duration::from_millis(40) && committed == text {
                return;
            }
        }
        self.ensure_box();
        let Some(index) = self.selected else {
            return;
        };
        let Shape::TextBox { text: current, .. } = &self.deck.slide(self.slide).shapes()[index];
        let next = format!("{current}{text}");
        self.deck.slide_mut(self.slide).set_text(index, next);
        self.note.clear();
        self.invalidate();
        self.request_redraw();
    }

    fn ensure_box(&mut self) {
        if self.deck.slide(self.slide).shapes().is_empty() {
            let place = default_box(&self.deck);
            self.deck.slide_mut(self.slide).add_text_box(place, "");
            self.selected = Some(0);
        } else if self.selected.is_none() {
            self.selected = Some(0);
        }
    }

    fn backspace(&mut self) {
        let Some(index) = self.selected else {
            return;
        };
        let Shape::TextBox { text, .. } = &self.deck.slide(self.slide).shapes()[index];
        let mut chars: Vec<char> = text.chars().collect();
        chars.pop();
        let next: String = chars.into_iter().collect();
        self.deck.slide_mut(self.slide).set_text(index, next);
        self.invalidate();
        self.request_redraw();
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
        let shift = self.modifiers.shift_key();
        match text.to_ascii_lowercase().as_str() {
            "n" => {
                self.deck = Deck::new();
                self.path = None;
                self.slide = 0;
                self.selected = None;
                self.note.clear();
                self.invalidate();
            }
            "m" => {
                self.slide = self.deck.add_slide();
                self.selected = None;
                self.invalidate();
            }
            "o" => self.open_file(),
            "s" => self.save_file(shift),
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

    fn save_file(&mut self, save_as: bool) {
        let chosen = if !save_as { self.path.clone() } else { None };
        let Some(path) = chosen.or_else(|| {
            rfd::FileDialog::new()
                .add_filter("PowerPoint", &["pptx"])
                .set_file_name("未命名.pptx")
                .save_file()
                .map(ensure_pptx)
        }) else {
            return;
        };
        match ppt_pptx::save(&path, &self.deck) {
            Ok(()) => {
                self.path = Some(path);
                self.note.clear();
                self.refresh_title();
            }
            Err(error) => self.note = format!("保存失败：{error}"),
        }
    }
}

fn default_box(deck: &Deck) -> EmuBox {
    let margin = 685_800;
    EmuBox {
        x: margin,
        y: margin,
        width: (deck.width_emu - margin * 2).max(margin),
        height: 1_371_600,
    }
}

fn ensure_pptx(mut path: PathBuf) -> PathBuf {
    let is_pptx = path
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("pptx"));
    if !is_pptx {
        path.set_extension("pptx");
    }
    path
}

impl ApplicationHandler for App {
    fn resumed(&mut self, event_loop: &ActiveEventLoop) {
        if self.window.is_some() {
            return;
        }
        let attributes = Window::default_attributes()
            .with_title("PowerPoint")
            .with_inner_size(LogicalSize::new(1100.0, 720.0));
        let window = Arc::new(event_loop.create_window(attributes).expect("创建窗口"));
        window.set_ime_allowed(true);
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
            WindowEvent::Ime(Ime::Preedit(text, _)) => {
                self.preedit = text;
                self.request_redraw();
            }
            WindowEvent::Ime(Ime::Commit(text)) => {
                self.preedit.clear();
                self.last_commit = Some((Instant::now(), text.clone()));
                self.type_text(&text);
            }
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
                    Key::Named(NamedKey::Backspace) => self.backspace(),
                    Key::Named(NamedKey::Enter) => self.type_text("\n"),
                    Key::Named(NamedKey::ArrowLeft) | Key::Named(NamedKey::PageUp) => {
                        self.change_slide(-1)
                    }
                    Key::Named(NamedKey::ArrowRight) | Key::Named(NamedKey::PageDown) => {
                        self.change_slide(1)
                    }
                    Key::Named(NamedKey::Space) => self.type_text(" "),
                    Key::Character(text) => self.type_text(text),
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
