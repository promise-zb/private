//! 纸张上方的开始栏。按钮在 chips.rs，下拉列表在 menu.rs。

mod chips;
mod menu;

use std::time::Instant;

use word_model::{Align, ParaStyle};

use super::App;

pub(super) const FONTS: &[&str] = &[
    "PingFang SC",
    "Songti SC",
    "Heiti SC",
    "Kaiti SC",
    "Arial",
    "Times New Roman",
];

pub(super) const STYLES: &[ParaStyle] = &[
    ParaStyle::Body,
    ParaStyle::Heading1,
    ParaStyle::Heading2,
    ParaStyle::Heading3,
];

const SIZES: &[u16] = &[16, 21, 24, 28, 32, 36, 44, 48, 72, 96];

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum MenuKind {
    Font,
    Style,
}

#[derive(Clone, Copy)]
pub(super) enum Command {
    Home,
    New,
    Open,
    Save,
    Paste,
    Cut,
    Copy,
    Style,
    Font,
    Smaller,
    Larger,
    Undo,
    Redo,
    Bold,
    Italic,
    Underline,
    Strike,
    AlignStart,
    AlignCenter,
    AlignEnd,
    AlignJustify,
    Brush,
    Insert,
}

pub(super) struct Chip {
    command: Option<Command>,
    label: String,
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    on: bool,
}

pub(super) struct BarView {
    pub height: f32,
    pub fills: Vec<(f32, f32, f32, f32, u32)>,
    pub pixels: Vec<(i32, i32, u32)>,
}

pub(super) fn height(scale: f32) -> f32 {
    72.0 * scale
}

impl App {
    pub(super) fn press_at_pointer(&mut self) {
        let x = self.pointer.x as f32;
        let y = self.pointer.y as f32;
        if self.click_ui(x, y) {
            self.dragging = false;
            self.caret_on = true;
            self.last_blink = Instant::now();
            return;
        }
        let caret = self.hit_at(self.pointer);
        self.session.set_caret(caret, self.modifiers.shift_key());
        self.dragging = true;
        self.caret_on = true;
        self.last_blink = Instant::now();
        self.request_redraw();
    }

    pub(super) fn release_pointer(&mut self) {
        let dragged = self.dragging;
        self.dragging = false;
        if dragged {
            self.finish_brush();
        }
    }

    pub(super) fn finish_brush(&mut self) {
        let Some(look) = self.brush.clone() else {
            return;
        };
        self.brush = None;
        self.session.apply_look(&look);
        self.sync();
        self.request_redraw();
    }

    fn click_ui(&mut self, x: f32, y: f32) -> bool {
        if let Some(index) = menu::row_at(self, x, y) {
            let kind = self.menu.take();
            match kind {
                Some(MenuKind::Font) => self.session.set_font(FONTS[index]),
                Some(MenuKind::Style) => self.session.apply_para_style(STYLES[index]),
                None => {}
            }
            self.sync();
            self.request_redraw();
            return true;
        }
        if y >= height(self.scale()) {
            if self.menu.take().is_some() {
                self.request_redraw();
                return true;
            }
            return false;
        }
        let Some(command) = command_at(self, x, y) else {
            if self.menu.take().is_some() {
                self.request_redraw();
            }
            return true;
        };
        match command {
            Command::Style => self.toggle_menu(MenuKind::Style),
            Command::Font => self.toggle_menu(MenuKind::Font),
            other => {
                self.menu = None;
                self.run_command(other);
            }
        }
        true
    }

    fn toggle_menu(&mut self, kind: MenuKind) {
        self.menu = if self.menu == Some(kind) {
            None
        } else {
            Some(kind)
        };
        self.request_redraw();
    }

    fn run_command(&mut self, command: Command) {
        match command {
            Command::Home => self.home_request = true,
            Command::New => {
                self.shortcut("n");
                self.refresh_title();
            }
            Command::Open => {
                self.shortcut("o");
                self.refresh_title();
            }
            Command::Save => {
                self.shortcut("s");
                self.refresh_title();
            }
            Command::Paste => self.paste_text(),
            Command::Cut => self.cut_text(),
            Command::Copy => {
                self.copy_text();
            }
            Command::Undo => self.step_history(false),
            Command::Redo => self.step_history(true),
            Command::Bold => self.shortcut("b"),
            Command::Italic => self.shortcut("i"),
            Command::Underline => self.shortcut("u"),
            Command::Strike => {
                self.session.toggle_strike();
                self.sync();
                self.request_redraw();
            }
            Command::Smaller => self.step_size(-1),
            Command::Larger => self.step_size(1),
            Command::AlignStart => self.align(Align::Start),
            Command::AlignCenter => self.align(Align::Center),
            Command::AlignEnd => self.align(Align::End),
            Command::AlignJustify => self.align(Align::Justify),
            Command::Brush => {
                self.brush = if self.brush.is_some() {
                    None
                } else {
                    Some(self.session.capture_look())
                };
                self.request_redraw();
            }
            Command::Insert => {
                self.session.enter();
                self.sync();
                self.request_redraw();
            }
            Command::Style | Command::Font => {}
        }
    }

    fn align(&mut self, align: Align) {
        self.session.set_align(align);
        self.sync();
        self.request_redraw();
    }

    fn step_history(&mut self, redo: bool) {
        if redo {
            self.session.redo();
        } else {
            self.session.undo();
        }
        self.sync();
        self.request_redraw();
    }

    fn step_size(&mut self, delta: i32) {
        self.session
            .set_half_points(step_size(self.session.typing.half_points, delta));
        self.sync();
        self.request_redraw();
    }

    pub(super) fn draw_bar(&mut self, width: u32) -> BarView {
        let scale = self.scale();
        let bar_h = height(scale);
        let chips = chips::chips(self);
        let rows = menu::rows(self);
        let mut fills = vec![(0.0, 0.0, width as f32, bar_h, 0x00F4F6F8)];
        fills.push((
            0.0,
            bar_h - scale.max(1.0),
            width as f32,
            scale.max(1.0),
            0x00D0D0D0,
        ));
        for chip in &chips {
            let fill = if chip.on { 0x00D6E6FA } else { 0x00FFFFFF };
            fills.push((chip.x, chip.y, chip.w, chip.h, fill));
        }
        menu::add_fills(&rows, scale, &mut fills);
        let mut pixels = Vec::new();
        let text_size = 13.0 * scale;
        for chip in &chips {
            self.paint_label(
                &chip.label,
                text_size,
                chip.x,
                chip.y,
                chip.w,
                chip.h,
                true,
                &mut pixels,
            );
        }
        for row in &rows {
            self.paint_label(
                &row.label,
                text_size,
                row.x,
                row.y,
                row.w,
                row.h,
                false,
                &mut pixels,
            );
        }
        self.paint_note(width, bar_h, text_size, &chips, &mut pixels);
        BarView {
            height: bar_h,
            fills,
            pixels,
        }
    }
}

fn command_at(app: &App, x: f32, y: f32) -> Option<Command> {
    chips::chips(app).into_iter().find_map(|chip| {
        let inside = x >= chip.x && x < chip.x + chip.w && y >= chip.y && y < chip.y + chip.h;
        inside.then_some(chip.command).flatten()
    })
}

pub(super) fn style_name(face: &word_model::Face) -> &'static str {
    match (face.bold, face.half_points) {
        (true, 44) => "标题 1",
        (true, 32) => "标题 2",
        (true, 28) => "标题 3",
        _ => "正文",
    }
}

pub(super) fn short_font(font: &str) -> String {
    let name = font.trim();
    if name.is_empty() {
        "字体".to_string()
    } else {
        name.to_string()
    }
}

pub(super) fn size_label(half_points: u16) -> String {
    if half_points % 2 == 0 {
        format!("{}", half_points / 2)
    } else {
        format!("{}.5", half_points / 2)
    }
}

fn step_size(current: u16, delta: i32) -> u16 {
    let index = SIZES
        .iter()
        .position(|size| *size >= current)
        .unwrap_or(SIZES.len() - 1);
    let next = if delta < 0 {
        index.saturating_sub(1)
    } else if SIZES[index] == current {
        (index + 1).min(SIZES.len() - 1)
    } else {
        index
    };
    SIZES[next]
}
