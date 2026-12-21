//! 纸张上方的预览栏。按钮在 chips.rs。

mod chips;

use std::time::Instant;

use super::App;

#[derive(Clone, Copy)]
pub(super) enum Command {
    Home,
    Open,
    Copy,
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
    40.0 * scale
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
        self.dragging = false;
    }

    fn click_ui(&mut self, x: f32, y: f32) -> bool {
        if y >= height(self.scale()) {
            return false;
        }
        let Some(command) = command_at(self, x, y) else {
            return true;
        };
        self.run_command(command);
        true
    }

    fn run_command(&mut self, command: Command) {
        match command {
            Command::Home => self.home_request = true,
            Command::Open => {
                self.shortcut("o");
                self.refresh_title();
            }
            Command::Copy => {
                self.copy_text();
            }
        }
    }

    pub(super) fn draw_bar(&mut self, width: u32) -> BarView {
        let scale = self.scale();
        let bar_h = height(scale);
        let chips = chips::chips(self);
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
        self.paint_note(width, bar_h, text_size, &chips, &mut pixels);
        BarView {
            height: bar_h,
            fills,
            pixels,
        }
    }

    #[allow(clippy::too_many_arguments)]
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

fn command_at(app: &App, x: f32, y: f32) -> Option<Command> {
    chips::chips(app).into_iter().find_map(|chip| {
        let inside = x >= chip.x && x < chip.x + chip.w && y >= chip.y && y < chip.y + chip.h;
        inside.then_some(chip.command).flatten()
    })
}

fn note_text(app: &App) -> String {
    if !app.preedit.is_empty() {
        return format!("输入 {}", app.preedit);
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
