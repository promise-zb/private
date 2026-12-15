//! 演示上方的开始栏。按钮都对应已经能用的命令。

use ppt_model::{Align, Shape, TextStyle};

use super::paint::{blend, fill};
use super::App;

#[derive(Clone, Copy)]
enum Command {
    Home,
    New,
    Open,
    Save,
    Slide,
    Prev,
    Next,
    Box,
    Smaller,
    Larger,
    Bold,
    AlignStart,
    AlignCenter,
    AlignEnd,
    AlignJustify,
}

pub(super) struct Button {
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    on: bool,
    label: String,
    command: Option<Command>,
}

pub(super) struct BarPaint {
    pub buttons: Vec<Button>,
    pub pixels: Vec<(i32, i32, u32)>,
}

pub(super) fn height(scale: f32) -> f32 {
    36.0 * scale
}

pub(super) fn collect(app: &mut App) -> BarPaint {
    let buttons = buttons(app);
    let size = 12.0 * app.scale();
    let mut pixels = Vec::new();
    for (x, y, color) in app.engine.label("开始", 13.0 * app.scale()) {
        pixels.push((
            (10.0 * app.scale()) as i32 + x,
            (8.0 * app.scale()) as i32 + y,
            color,
        ));
    }
    for button in &buttons {
        for (x, y, color) in app.engine.label(&button.label, size) {
            pixels.push((
                button.x as i32 + (8.0 * app.scale()) as i32 + x,
                button.y as i32 + y,
                color,
            ));
        }
    }
    BarPaint { buttons, pixels }
}

pub(super) fn draw(buffer: &mut [u32], stride: i32, limit: i32, scale: f32, bar: &BarPaint) {
    fill(
        buffer,
        stride,
        limit,
        0.0,
        0.0,
        stride as f32,
        height(scale),
        0x00F4F6F8,
    );
    for button in &bar.buttons {
        let color = if button.on { 0x00D6E6FA } else { 0x00FFFFFF };
        fill(
            buffer, stride, limit, button.x, button.y, button.w, button.h, color,
        );
    }
    for (x, y, color) in &bar.pixels {
        blend(buffer, stride, limit, *x, *y, *color);
    }
}

impl App {
    pub(super) fn press_bar(&mut self, x: f32, y: f32) -> bool {
        if y >= height(self.scale()) {
            return false;
        }
        let Some(command) = buttons(self).into_iter().find_map(|button| {
            let inside = x >= button.x
                && x < button.x + button.w
                && y >= button.y
                && y < button.y + button.h;
            inside.then_some(button.command).flatten()
        }) else {
            return true;
        };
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
            Command::Slide => self.shortcut("m"),
            Command::Prev => self.change_slide(-1),
            Command::Next => self.change_slide(1),
            Command::Box => self.insert_box(),
            Command::Smaller => self.restyle(|style| step_size(style, -1)),
            Command::Larger => self.restyle(|style| step_size(style, 1)),
            Command::Bold => self.restyle(|style| style.bold = !style.bold),
            Command::AlignStart => self.restyle(|style| style.align = Align::Start),
            Command::AlignCenter => self.restyle(|style| style.align = Align::Center),
            Command::AlignEnd => self.restyle(|style| style.align = Align::End),
            Command::AlignJustify => self.restyle(|style| style.align = Align::Justify),
        }
        true
    }

    fn insert_box(&mut self) {
        let mut place = super::default_box(&self.deck);
        let count = self.deck.slide(self.slide).shapes().len() as i64;
        place.y += count * 280_000;
        self.deck.slide_mut(self.slide).add_text_box(place, "");
        self.selected = Some(self.deck.slide(self.slide).shapes().len() - 1);
        self.invalidate();
        self.request_redraw();
    }

    fn restyle(&mut self, change: impl FnOnce(&mut TextStyle)) {
        self.ensure_box();
        let Some(index) = self.selected else {
            return;
        };
        let Shape::TextBox { style, .. } = self.deck.slide(self.slide).shapes()[index];
        let mut style = style;
        change(&mut style);
        self.deck.slide_mut(self.slide).set_style(index, style);
        self.invalidate();
        self.request_redraw();
    }
}

fn buttons(app: &App) -> Vec<Button> {
    let style = selected_style(app);
    let size = style.map(|style| style.half_points).unwrap_or(36);
    let specs = [
        (Some(Command::Home), "主页".to_string(), 52.0, false),
        (Some(Command::New), "新建".to_string(), 52.0, false),
        (Some(Command::Open), "打开".to_string(), 52.0, false),
        (Some(Command::Save), "保存".to_string(), 52.0, false),
        (Some(Command::Slide), "新页".to_string(), 52.0, false),
        (Some(Command::Prev), "上页".to_string(), 52.0, false),
        (Some(Command::Next), "下页".to_string(), 52.0, false),
        (Some(Command::Box), "文本框".to_string(), 64.0, false),
        (Some(Command::Smaller), "−".to_string(), 28.0, false),
        (None, points_label(size), 40.0, false),
        (Some(Command::Larger), "+".to_string(), 28.0, false),
        (
            Some(Command::Bold),
            "粗体".to_string(),
            48.0,
            style.is_some_and(|style| style.bold),
        ),
        (
            Some(Command::AlignStart),
            "居左".to_string(),
            48.0,
            aligned(style, Align::Start),
        ),
        (
            Some(Command::AlignCenter),
            "居中".to_string(),
            48.0,
            aligned(style, Align::Center),
        ),
        (
            Some(Command::AlignEnd),
            "居右".to_string(),
            48.0,
            aligned(style, Align::End),
        ),
        (
            Some(Command::AlignJustify),
            "两端".to_string(),
            48.0,
            aligned(style, Align::Justify),
        ),
    ];
    let scale = app.scale();
    let mut x = 52.0 * scale;
    let h = 24.0 * scale;
    let y = ((height(scale) - h) / 2.0).max(0.0);
    let mut buttons = Vec::new();
    for (index, (command, label, width, on)) in specs.into_iter().enumerate() {
        if !app.embedded && matches!(command, Some(Command::Home)) {
            continue;
        }
        if matches!(index, 4 | 7 | 8 | 11) {
            x += 8.0 * scale;
        }
        let w = width * scale;
        buttons.push(Button {
            x,
            y,
            w,
            h,
            on,
            label,
            command,
        });
        x += w + 4.0 * scale;
    }
    buttons
}

fn selected_style(app: &App) -> Option<TextStyle> {
    let index = app.selected?;
    match app.deck.slide(app.slide).shapes().get(index) {
        Some(Shape::TextBox { style, .. }) => Some(*style),
        _ => None,
    }
}

fn aligned(style: Option<TextStyle>, align: Align) -> bool {
    style.is_some_and(|style| style.align == align)
}

fn points_label(half_points: u16) -> String {
    if half_points % 2 == 0 {
        format!("{}", half_points / 2)
    } else {
        format!("{}.5", half_points / 2)
    }
}

fn step_size(style: &mut TextStyle, delta: i32) {
    let next = style.half_points as i32 + delta * 4;
    style.half_points = next.clamp(16, 96) as u16;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn standalone_bar_skips_home() {
        let app = App::new();
        let labels: Vec<_> = buttons(&app)
            .into_iter()
            .map(|button| button.label)
            .collect();
        assert!(!labels.iter().any(|label| label == "主页"));
        assert!(labels.iter().any(|label| label == "新页"));
        assert!(labels.iter().any(|label| label == "文本框"));
    }
}
