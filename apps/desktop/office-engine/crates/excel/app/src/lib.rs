//! 表格预览窗口：格子、公式栏、工作表标签。计算和 xlsx 在旁边的 crate 里。

mod edit;
mod host;
mod paint;

pub use host::run;

use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, Instant};

use excel_model::{CellRef, Workbook};
use winit::application::ApplicationHandler;
use winit::dpi::{LogicalSize, PhysicalPosition};
use winit::event::{ElementState, Ime, MouseButton, MouseScrollDelta, WindowEvent};
use winit::event_loop::{ActiveEventLoop, ControlFlow};
use winit::keyboard::{Key, ModifiersState, NamedKey};
use winit::window::{Window, WindowId};

use paint::Surface;

pub struct App {
    window: Option<Arc<Window>>,
    surface: Option<Surface>,
    painter: paint::Painter,
    book: Workbook,
    path: Option<PathBuf>,
    sheet: usize,
    cursor: CellRef,
    anchor: CellRef,
    origin: CellRef,
    preedit: String,
    note: String,
    modifiers: ModifiersState,
    pointer: PhysicalPosition<f64>,
    last_commit: Option<(Instant, String)>,
    caret_on: bool,
    last_blink: Instant,
    selecting: bool,
    query: Option<edit::Query>,
    filter_on: bool,
    filters: Vec<(u32, String)>,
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
            painter: paint::Painter::new(),
            book: Workbook::new(),
            path: None,
            sheet: 0,
            cursor: CellRef { column: 0, row: 0 },
            anchor: CellRef { column: 0, row: 0 },
            origin: CellRef { column: 0, row: 0 },
            preedit: String::new(),
            note: String::new(),
            modifiers: ModifiersState::empty(),
            pointer: PhysicalPosition::new(0.0, 0.0),
            last_commit: None,
            caret_on: true,
            last_blink: Instant::now(),
            selecting: false,
            query: None,
            filter_on: false,
            filters: Vec::new(),
            home_request: false,
            embedded: false,
        }
    }

    fn wake_caret(&mut self) {
        self.caret_on = true;
        self.last_blink = Instant::now();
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

    fn move_cursor(&mut self, column_delta: i32, row_delta: i32) {
        self.cursor.column = add_coord(self.cursor.column, column_delta, 16_384);
        self.cursor.row = add_coord(self.cursor.row, row_delta, 1_048_576);
        self.cursor.row = self.nearest_visible(self.cursor.row, row_delta);
        if !self.modifiers.shift_key() {
            self.anchor = self.cursor;
        }
        self.reveal();
        self.wake_caret();
        self.request_redraw();
    }

    fn shortcut(&mut self, text: &str) {
        let shift = self.modifiers.shift_key();
        match text.to_ascii_lowercase().as_str() {
            "c" => self.copy_cell(),
            "o" => self.open_file(),
            "f" => self.begin_find(),
            "g" => self.step_find(shift),
            "l" if shift => self.toggle_filter(),
            "]" => self.switch_sheet(1),
            "[" => self.switch_sheet(-1),
            _ => return,
        }
        self.wake_caret();
        self.request_redraw();
    }

    fn switch_sheet(&mut self, delta: i32) {
        let count = self.book.sheet_count() as i32;
        if count == 0 {
            return;
        }
        let next = (self.sheet as i32 + delta).rem_euclid(count) as usize;
        self.sheet = next;
        self.book.set_active(next);
        self.reset_view();
        self.cursor = CellRef { column: 0, row: 0 };
        self.anchor = self.cursor;
        self.origin = self.cursor;
    }

    fn open_file(&mut self) {
        let Some(path) = rfd::FileDialog::new()
            .add_filter("Excel", &["xlsx"])
            .pick_file()
        else {
            return;
        };
        self.open_path(&path);
    }
}

fn add_coord(value: u32, delta: i32, limit: u32) -> u32 {
    let next = value as i64 + i64::from(delta);
    if next < 0 {
        0
    } else if next >= i64::from(limit) {
        limit - 1
    } else {
        next as u32
    }
}

impl ApplicationHandler for App {
    fn resumed(&mut self, event_loop: &ActiveEventLoop) {
        if self.window.is_some() {
            return;
        }
        let attributes = Window::default_attributes()
            .with_title("表格预览")
            .with_inner_size(LogicalSize::new(1100.0, 720.0));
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
            WindowEvent::ScaleFactorChanged { .. } | WindowEvent::Resized(_) => {
                self.request_redraw()
            }
            WindowEvent::ModifiersChanged(modifiers) => self.modifiers = modifiers.state(),
            WindowEvent::Ime(Ime::Commit(text)) => {
                if self.query.is_some() {
                    let _ = self.query_insert(&text);
                }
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
                if self.query_key(&event.logical_key) {
                    return;
                }
                match &event.logical_key {
                    Key::Named(NamedKey::Escape) => {
                        if self.close_query() {
                            return;
                        }
                        self.wake_caret();
                        self.request_redraw();
                    }
                    Key::Named(NamedKey::Home) => self.move_cursor(-16_384, 0),
                    Key::Named(NamedKey::End) => self.move_cursor(16_384, 0),
                    Key::Named(NamedKey::Enter) => self.move_cursor(0, 1),
                    Key::Named(NamedKey::Tab) => self.move_cursor(1, 0),
                    Key::Named(NamedKey::ArrowLeft) => self.move_cursor(-1, 0),
                    Key::Named(NamedKey::ArrowRight) => self.move_cursor(1, 0),
                    Key::Named(NamedKey::ArrowUp) => self.move_cursor(0, -1),
                    Key::Named(NamedKey::ArrowDown) => self.move_cursor(0, 1),
                    Key::Named(NamedKey::PageUp) => self.move_cursor(0, -20),
                    Key::Named(NamedKey::PageDown) => self.move_cursor(0, 20),
                    _ => {}
                }
            }
            WindowEvent::MouseWheel { delta, .. } => {
                let lines = match delta {
                    MouseScrollDelta::LineDelta(_, y) => -y.round() as i32,
                    MouseScrollDelta::PixelDelta(offset) => {
                        if offset.y.abs() < 1.0 {
                            0
                        } else {
                            -offset.y.signum() as i32
                        }
                    }
                };
                if lines != 0 {
                    self.origin.row = self.scroll_rows(self.origin.row, lines);
                    self.request_redraw();
                }
            }
            WindowEvent::CursorMoved { position, .. } => {
                self.pointer = position;
                if self.selecting {
                    if let paint::Hit::Cell(at) = self.hit(position.x as f32, position.y as f32) {
                        if self.cursor != at {
                            self.cursor = at;
                            self.reveal();
                            self.request_redraw();
                        }
                    }
                }
            }
            WindowEvent::MouseInput { state, button, .. } => {
                if button != MouseButton::Left {
                    return;
                }
                if state != ElementState::Pressed {
                    self.selecting = false;
                    return;
                }
                let x = self.pointer.x as f32;
                let y = self.pointer.y as f32;
                if self.press_ribbon(x, y) {
                    return;
                }
                self.press_at(x, y);
            }
            _ => {}
        }
    }
}
