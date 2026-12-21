//! 演示上方的预览栏：主页、打开和翻页。

use super::paint::{blend, fill};
use super::App;

#[derive(Clone, Copy)]
enum Command {
    Home,
    Open,
    Prev,
    Next,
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
            Command::Open => {
                self.shortcut("o");
                self.refresh_title();
            }
            Command::Prev => self.change_slide(-1),
            Command::Next => self.change_slide(1),
        }
        true
    }
}

fn buttons(app: &App) -> Vec<Button> {
    let specs = [
        (Some(Command::Home), "主页", 52.0),
        (Some(Command::Open), "打开", 52.0),
        (Some(Command::Prev), "上页", 52.0),
        (Some(Command::Next), "下页", 52.0),
    ];
    let scale = app.scale();
    let mut x = 52.0 * scale;
    let h = 24.0 * scale;
    let y = ((height(scale) - h) / 2.0).max(0.0);
    let mut buttons = Vec::new();
    for (command, label, width) in specs {
        if !app.embedded && matches!(command, Some(Command::Home)) {
            continue;
        }
        let w = width * scale;
        buttons.push(Button {
            x,
            y,
            w,
            h,
            on: false,
            label: label.to_string(),
            command,
        });
        x += w + 4.0 * scale;
    }
    buttons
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
        assert!(labels.iter().any(|label| label == "打开"));
        assert!(labels.iter().any(|label| label == "下页"));
    }
}
