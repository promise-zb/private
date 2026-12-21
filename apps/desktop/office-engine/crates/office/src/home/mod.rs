//! 开始页：打开文档，以及最近看过的文件。

use std::path::{Path, PathBuf};
use std::sync::Arc;

use winit::dpi::PhysicalPosition;
use winit::event::{ElementState, MouseButton, WindowEvent};
use winit::window::Window;

use super::ink::Ink;

mod draw;

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum Kind {
    Word,
    Excel,
    Ppt,
    Pdf,
}

pub(super) enum Action {
    Back(Kind),
    Open(PathBuf),
    Dialog,
}

struct Surface {
    #[allow(dead_code)]
    context: softbuffer::Context<Arc<Window>>,
    surface: softbuffer::Surface<Arc<Window>, Arc<Window>>,
}

struct Row {
    label: String,
    detail: String,
    badge: &'static str,
    badge_color: u32,
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    action: Action,
}

pub(super) struct Home {
    window: Option<Arc<Window>>,
    surface: Option<Surface>,
    ink: Ink,
    recent: Vec<PathBuf>,
    note: String,
    pointer: PhysicalPosition<f64>,
    hot: Option<usize>,
    action: Option<Action>,
    back_word: bool,
    back_excel: bool,
    back_ppt: bool,
    back_pdf: bool,
}

impl Home {
    pub(super) fn new() -> Self {
        Self {
            window: None,
            surface: None,
            ink: Ink::new(),
            recent: super::recent::load(),
            note: String::new(),
            pointer: PhysicalPosition::new(0.0, 0.0),
            hot: None,
            action: None,
            back_word: false,
            back_excel: false,
            back_ppt: false,
            back_pdf: false,
        }
    }

    pub(super) fn adopt(&mut self, window: Arc<Window>) {
        self.surface = None;
        window.set_title("Office");
        let context = softbuffer::Context::new(window.clone()).expect("绘图上下文");
        let surface = softbuffer::Surface::new(&context, window.clone()).expect("绘图表面");
        self.window = Some(window);
        self.surface = Some(Surface { context, surface });
        self.redraw();
    }

    pub(super) fn release(&mut self) -> Option<Arc<Window>> {
        self.surface = None;
        self.window.take()
    }

    pub(super) fn attached(&self) -> bool {
        self.window.is_some()
    }

    pub(super) fn set_back(&mut self, word: bool, excel: bool, ppt: bool, pdf: bool) {
        self.back_word = word;
        self.back_excel = excel;
        self.back_ppt = ppt;
        self.back_pdf = pdf;
    }

    pub(super) fn take_action(&mut self) -> Option<Action> {
        self.action.take()
    }

    pub(super) fn fail(&mut self, note: &str) {
        self.note = note.to_string();
        self.redraw();
    }

    pub(super) fn remember(&mut self, path: &Path) {
        super::recent::remember(&mut self.recent, path);
    }

    pub(super) fn on_event(&mut self, event: &WindowEvent) {
        match event {
            WindowEvent::RedrawRequested => self.paint(),
            WindowEvent::ScaleFactorChanged { .. } | WindowEvent::Resized(_) => self.redraw(),
            WindowEvent::CursorMoved { position, .. } => {
                self.pointer = *position;
                let hot = self.hot(position.x as f32, position.y as f32);
                if hot != self.hot {
                    self.hot = hot;
                    self.redraw();
                }
            }
            WindowEvent::MouseInput { state, button, .. } => {
                if *button == MouseButton::Left && *state == ElementState::Pressed {
                    self.press(self.pointer.x as f32, self.pointer.y as f32);
                }
            }
            _ => {}
        }
    }

    fn press(&mut self, x: f32, y: f32) {
        let Some(row) = self
            .rows()
            .into_iter()
            .find(|row| x >= row.x && x < row.x + row.w && y >= row.y && y < row.y + row.h)
        else {
            return;
        };
        if matches!(row.action, Action::Dialog) {
            if let Some(path) = rfd::FileDialog::new()
                .add_filter("文档", &["docx", "xlsx", "pptx", "pdf"])
                .pick_file()
            {
                self.action = Some(Action::Open(path));
            }
            return;
        }
        self.action = Some(row.action);
    }

    fn rows(&self) -> Vec<Row> {
        let scale = self.scale();
        let mut rows = Vec::new();
        let mut y = 92.0 * scale;
        rows.push(button(
            "打开",
            28.0 * scale,
            y,
            168.0 * scale,
            32.0 * scale,
            Action::Dialog,
        ));
        y += 44.0 * scale;
        y += 8.0 * scale;
        if self.back_word {
            rows.push(button(
                "返回文字",
                28.0 * scale,
                y,
                168.0 * scale,
                32.0 * scale,
                Action::Back(Kind::Word),
            ));
            y += 40.0 * scale;
        }
        if self.back_excel {
            rows.push(button(
                "返回表格",
                28.0 * scale,
                y,
                168.0 * scale,
                32.0 * scale,
                Action::Back(Kind::Excel),
            ));
            y += 40.0 * scale;
        }
        if self.back_ppt {
            rows.push(button(
                "返回演示",
                28.0 * scale,
                y,
                168.0 * scale,
                32.0 * scale,
                Action::Back(Kind::Ppt),
            ));
            y += 40.0 * scale;
        }
        if self.back_pdf {
            rows.push(button(
                "返回 PDF",
                28.0 * scale,
                y,
                168.0 * scale,
                32.0 * scale,
                Action::Back(Kind::Pdf),
            ));
        }
        let mut y = 92.0 * scale;
        let mut shown = 0;
        for path in &self.recent {
            let Some(line) = super::recent::line(path) else {
                continue;
            };
            rows.push(Row {
                label: line.name,
                detail: line.detail,
                badge: line.kind,
                badge_color: line.color,
                x: 280.0 * scale,
                y,
                w: 640.0 * scale,
                h: 46.0 * scale,
                action: Action::Open(path.clone()),
            });
            y += 52.0 * scale;
            shown += 1;
            if shown == 12 {
                break;
            }
        }
        rows
    }

    fn hot(&self, x: f32, y: f32) -> Option<usize> {
        self.rows()
            .iter()
            .position(|row| x >= row.x && x < row.x + row.w && y >= row.y && y < row.y + row.h)
    }

    fn scale(&self) -> f32 {
        self.window
            .as_ref()
            .map(|window| window.scale_factor() as f32)
            .filter(|scale| scale.is_finite() && *scale > 0.0)
            .unwrap_or(1.0)
    }

    fn redraw(&self) {
        if let Some(window) = &self.window {
            window.request_redraw();
        }
    }
}

fn button(label: &str, x: f32, y: f32, w: f32, h: f32, action: Action) -> Row {
    Row {
        label: label.to_string(),
        detail: String::new(),
        badge: "",
        badge_color: 0,
        x,
        y,
        w,
        h,
        action,
    }
}
