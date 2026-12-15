//! 开始栏两行按钮：文件、剪贴板、字体，以及段落对齐。

use word_model::Align;

use super::{style_name, Chip, Command, MenuKind};
use crate::App;

pub(super) fn chips(app: &App) -> Vec<Chip> {
    let scale = app.scale();
    let face = &app.session.typing;
    let align = app
        .session
        .document
        .paragraph(app.session.caret.paragraph)
        .align;
    let specs = [
        spec(Some(Command::Home), "主页", 52.0, false, 0, false),
        spec(Some(Command::New), "新建", 52.0, false, 0, false),
        spec(Some(Command::Open), "打开", 52.0, false, 0, false),
        spec(Some(Command::Save), "保存", 52.0, false, 0, false),
        spec(Some(Command::Paste), "粘贴", 52.0, false, 0, true),
        spec(Some(Command::Cut), "剪切", 52.0, false, 0, false),
        spec(Some(Command::Copy), "复制", 52.0, false, 0, false),
        spec(
            Some(Command::Brush),
            "格式刷",
            64.0,
            app.brush.is_some(),
            0,
            false,
        ),
        spec(
            Some(Command::Style),
            &format!("{} ▾", style_name(face)),
            88.0,
            app.menu == Some(MenuKind::Style),
            0,
            true,
        ),
        spec(
            Some(Command::Font),
            &format!("{} ▾", super::short_font(&face.font)),
            132.0,
            app.menu == Some(MenuKind::Font),
            0,
            false,
        ),
        spec(Some(Command::Smaller), "−", 28.0, false, 0, false),
        spec(
            None,
            &super::size_label(face.half_points),
            48.0,
            false,
            0,
            false,
        ),
        spec(Some(Command::Larger), "+", 28.0, false, 0, false),
        spec(Some(Command::Undo), "撤销", 52.0, false, 0, true),
        spec(Some(Command::Redo), "重做", 52.0, false, 0, false),
        spec(Some(Command::Bold), "粗体", 48.0, face.bold, 1, false),
        spec(Some(Command::Italic), "斜体", 48.0, face.italic, 1, false),
        spec(
            Some(Command::Underline),
            "下划线",
            60.0,
            face.underline,
            1,
            false,
        ),
        spec(Some(Command::Strike), "删除线", 60.0, face.strike, 1, false),
        spec(
            Some(Command::AlignStart),
            "居左",
            48.0,
            align == Align::Start,
            1,
            true,
        ),
        spec(
            Some(Command::AlignCenter),
            "居中",
            48.0,
            align == Align::Center,
            1,
            false,
        ),
        spec(
            Some(Command::AlignEnd),
            "居右",
            48.0,
            align == Align::End,
            1,
            false,
        ),
        spec(
            Some(Command::AlignJustify),
            "两端",
            48.0,
            align == Align::Justify,
            1,
            false,
        ),
        spec(Some(Command::Insert), "插入段", 64.0, false, 1, true),
    ];
    let mut chips = Vec::new();
    for row in 0..2 {
        let mut x = 10.0 * scale;
        let y = (6.0 + row as f32 * 32.0) * scale;
        for item in specs.iter().filter(|item| item.row == row) {
            if !app.embedded && matches!(item.command, Some(Command::Home)) {
                continue;
            }
            if item.gap {
                x += 8.0 * scale;
            }
            let w = item.width * scale;
            chips.push(Chip {
                command: item.command,
                label: item.label.clone(),
                x,
                y,
                w,
                h: 28.0 * scale,
                on: item.on,
            });
            x += w + 6.0 * scale;
        }
    }
    chips
}

struct Spec {
    command: Option<Command>,
    label: String,
    width: f32,
    on: bool,
    row: u8,
    gap: bool,
}

fn spec(command: Option<Command>, label: &str, width: f32, on: bool, row: u8, gap: bool) -> Spec {
    Spec {
        command,
        label: label.to_string(),
        width,
        on,
        row,
        gap,
    }
}
