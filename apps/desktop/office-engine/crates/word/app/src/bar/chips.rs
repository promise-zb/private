//! 预览栏：主页、打开、复制。

use super::{Chip, Command};
use crate::App;

pub(super) fn chips(app: &App) -> Vec<Chip> {
    let scale = app.scale();
    let specs = [
        spec(Some(Command::Home), "主页", 52.0),
        spec(Some(Command::Open), "打开", 52.0),
        spec(Some(Command::Copy), "复制", 52.0),
    ];
    let mut chips = Vec::new();
    let mut x = 10.0 * scale;
    let y = 6.0 * scale;
    for item in specs {
        if !app.embedded && matches!(item.command, Some(Command::Home)) {
            continue;
        }
        let w = item.width * scale;
        chips.push(Chip {
            command: item.command,
            label: item.label.clone(),
            x,
            y,
            w,
            h: 28.0 * scale,
            on: false,
        });
        x += w + 6.0 * scale;
    }
    chips
}

struct Spec {
    command: Option<Command>,
    label: String,
    width: f32,
}

fn spec(command: Option<Command>, label: &str, width: f32) -> Spec {
    Spec {
        command,
        label: label.to_string(),
        width,
    }
}
