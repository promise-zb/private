//! 字体和样式的下拉列表。按钮本身在 mod.rs。

use super::chips::chips;
use super::{style_name, Chip, Command, MenuKind, FONTS, STYLES};
use crate::App;

pub(super) struct Row {
    pub index: usize,
    pub label: String,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub chosen: bool,
    pub hot: bool,
}

pub(super) fn row_at(app: &App, x: f32, y: f32) -> Option<usize> {
    rows(app).into_iter().find_map(|row| {
        let inside = x >= row.x && x < row.x + row.w && y >= row.y && y < row.y + row.h;
        inside.then_some(row.index)
    })
}

pub(super) fn rows(app: &App) -> Vec<Row> {
    let Some(kind) = app.menu else {
        return Vec::new();
    };
    let scale = app.scale();
    let chips = chips(app);
    let anchor = match kind {
        MenuKind::Style => chips
            .iter()
            .find(|chip| matches!(chip.command, Some(Command::Style))),
        MenuKind::Font => chips
            .iter()
            .find(|chip| matches!(chip.command, Some(Command::Font))),
    };
    let Some(anchor) = anchor else {
        return Vec::new();
    };
    let labels: Vec<&str> = match kind {
        MenuKind::Style => STYLES.iter().map(|style| style.label()).collect(),
        MenuKind::Font => FONTS.to_vec(),
    };
    let current = match kind {
        MenuKind::Style => style_name(&app.session.typing).to_string(),
        MenuKind::Font => app.session.typing.font.clone(),
    };
    let h = 28.0 * scale;
    let w = anchor.w.max(168.0 * scale);
    let mut y = super::height(scale) + 2.0 * scale;
    let pointer_x = app.pointer.x as f32;
    let pointer_y = app.pointer.y as f32;
    labels
        .into_iter()
        .enumerate()
        .map(|(index, label)| {
            let row = Row {
                index,
                chosen: label == current,
                hot: pointer_x >= anchor.x
                    && pointer_x < anchor.x + w
                    && pointer_y >= y
                    && pointer_y < y + h,
                label: label.to_string(),
                x: anchor.x,
                y,
                w,
                h,
            };
            y += h;
            row
        })
        .collect()
}

pub(super) fn add_fills(rows: &[Row], scale: f32, fills: &mut Vec<(f32, f32, f32, f32, u32)>) {
    let (Some(first), Some(last)) = (rows.first(), rows.last()) else {
        return;
    };
    let menu_h = last.y + last.h - first.y;
    fills.push((
        first.x - scale,
        first.y - scale,
        first.w + scale * 2.0,
        menu_h + scale * 2.0,
        0x00B4B4B4,
    ));
    fills.push((first.x, first.y, first.w, menu_h, 0x00FFFFFF));
    for row in rows {
        if row.hot || row.chosen {
            fills.push((row.x, row.y, row.w, row.h, 0x00D6E6FA));
        }
    }
}

impl App {
    pub(super) fn paint_label(
        &mut self,
        label: &str,
        text_size: f32,
        x: f32,
        y: f32,
        w: f32,
        h: f32,
        center: bool,
        pixels: &mut Vec<(i32, i32, u32)>,
    ) {
        let scale = self.scale();
        let shaped = self.engine.shape_ui(label, text_size);
        let text_w = shaped.width();
        let pad = 8.0 * scale;
        let text_x = if center {
            x + ((w - text_w) / 2.0).max(pad)
        } else {
            x + pad
        };
        let text_y = y + (h - text_size * 1.35) / 2.0;
        let right = (x + w - 4.0 * scale) as i32;
        self.engine
            .paint_ui(&shaped, text_x, text_y, |px, py, color| {
                if px < right {
                    pixels.push((px, py, color));
                }
            });
    }

    pub(super) fn paint_note(
        &mut self,
        width: u32,
        bar_h: f32,
        text_size: f32,
        chips: &[Chip],
        pixels: &mut Vec<(i32, i32, u32)>,
    ) {
        let note = note_text(self);
        if note.is_empty() {
            return;
        }
        let scale = self.scale();
        let shaped = self.engine.shape_ui(&note, text_size);
        let text_w = shaped.width();
        let chips_right = chips.iter().map(|chip| chip.x + chip.w).fold(0.0, f32::max);
        let x = (width as f32 - text_w - 16.0 * scale).max(chips_right + 16.0 * scale);
        if x + text_w < width as f32 - 8.0 * scale {
            let text_y = (bar_h - text_size * 1.35) / 2.0;
            self.engine.paint_ui(&shaped, x, text_y, |px, py, color| {
                pixels.push((px, py, color));
            });
        }
    }
}

fn note_text(app: &App) -> String {
    if !app.preedit.is_empty() {
        return format!("输入 {}", app.preedit);
    }
    if app.brush.is_some() {
        return "格式刷：点一段或拖选".to_string();
    }
    if !app.note.is_empty() {
        return app.note.clone();
    }
    app.path
        .as_ref()
        .and_then(|path| path.file_name())
        .and_then(|name| name.to_str())
        .unwrap_or("未命名")
        .to_string()
}
