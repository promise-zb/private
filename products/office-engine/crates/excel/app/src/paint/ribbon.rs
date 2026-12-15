//! 表格上方的开始栏。按钮都对应已经能用的命令。

use super::super::App;
use super::blit::fill;
use super::Grid;

#[derive(Clone, Copy)]
enum Tool {
    Home,
    New,
    Open,
    Save,
    Paste,
    Cut,
    Copy,
    Sum,
    Date,
    Filter,
    Find,
    Undo,
    Redo,
}

pub(super) struct Button {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub on: bool,
    label: &'static str,
    tool: Tool,
}

const LABELS: &[(Tool, &str, f32)] = &[
    (Tool::Home, "主页", 52.0),
    (Tool::New, "新建", 52.0),
    (Tool::Open, "打开", 52.0),
    (Tool::Save, "保存", 52.0),
    (Tool::Paste, "粘贴", 52.0),
    (Tool::Cut, "剪切", 52.0),
    (Tool::Copy, "复制", 52.0),
    (Tool::Sum, "求和", 52.0),
    (Tool::Date, "日期", 52.0),
    (Tool::Filter, "筛选", 52.0),
    (Tool::Find, "查找", 52.0),
    (Tool::Undo, "撤销", 52.0),
    (Tool::Redo, "重做", 52.0),
];

pub(super) fn paint_bar(
    buffer: &mut [u32],
    stride: i32,
    limit: i32,
    grid: &Grid,
    filter_on: bool,
    home: bool,
) {
    fill(
        buffer,
        stride,
        limit,
        0,
        0,
        stride,
        grid.ribbon as i32,
        0x00F4F6F8,
    );
    fill(
        buffer,
        stride,
        limit,
        0,
        grid.ribbon as i32,
        stride,
        (grid.formula - grid.ribbon) as i32,
        0x00FFFFFF,
    );
    if grid.ribbon <= 0.0 {
        return;
    }
    for button in buttons(grid.scale, grid.ribbon, filter_on, home) {
        fill(
            buffer,
            stride,
            limit,
            button.x as i32,
            button.y as i32,
            button.w as i32,
            button.h as i32,
            if button.on { 0x00D6E6FA } else { 0x00FFFFFF },
        );
    }
}

pub(super) fn buttons(scale: f32, ribbon: f32, filter_on: bool, home: bool) -> Vec<Button> {
    let mut x = 52.0 * scale;
    let h = 24.0 * scale;
    let y = ((ribbon - h) / 2.0).max(0.0);
    LABELS
        .iter()
        .filter(|(tool, _, _)| home || !matches!(tool, Tool::Home))
        .map(|(tool, label, width)| {
            let button = Button {
                x,
                y,
                w: width * scale,
                h,
                on: matches!(tool, Tool::Filter) && filter_on,
                label,
                tool: *tool,
            };
            x += button.w + 4.0 * scale;
            button
        })
        .collect()
}

impl App {
    pub(in super::super) fn press_ribbon(&mut self, x: f32, y: f32) -> bool {
        let Some(window) = self.window.clone() else {
            return false;
        };
        let size = window.inner_size();
        let grid = self.grid(size.width, size.height);
        if grid.ribbon <= 0.0 || y >= grid.ribbon {
            return false;
        }
        let Some(tool) = buttons(grid.scale, grid.ribbon, self.filter_on, self.embedded)
            .into_iter()
            .find(|button| {
                x >= button.x && x < button.x + button.w && y >= button.y && y < button.y + button.h
            })
            .map(|button| button.tool)
        else {
            return true;
        };
        match tool {
            Tool::Home => self.home_request = true,
            Tool::New => self.shortcut("n"),
            Tool::Open => self.shortcut("o"),
            Tool::Save => self.shortcut("s"),
            Tool::Paste => self.paste_cell(),
            Tool::Cut => self.cut_cell(),
            Tool::Copy => self.copy_cell(),
            Tool::Sum => self.insert_sum(),
            Tool::Date => self.insert_now(false),
            Tool::Filter => self.toggle_filter(),
            Tool::Find => self.begin_find(),
            Tool::Undo => self.undo(),
            Tool::Redo => self.redo(),
        }
        self.refresh_title();
        self.wake_caret();
        self.request_redraw();
        true
    }

    pub(super) fn draw_ribbon(
        &mut self,
        grid: &Grid,
        width: i32,
        glyphs: &mut Vec<(i32, i32, u32)>,
    ) {
        if grid.ribbon <= 0.0 {
            return;
        }
        self.painter.stamp(
            "开始",
            13.0 * grid.scale,
            (10.0 * grid.scale) as i32,
            (10.0 * grid.scale) as i32,
            [0, 0, width, grid.ribbon as i32],
            glyphs,
        );
        for button in buttons(grid.scale, grid.ribbon, self.filter_on, self.embedded) {
            self.painter.stamp(
                button.label,
                12.0 * grid.scale,
                (button.x + 8.0 * grid.scale) as i32,
                (button.y + 4.0 * grid.scale) as i32,
                [
                    button.x as i32,
                    button.y as i32,
                    (button.x + button.w) as i32,
                    (button.y + button.h) as i32,
                ],
                glyphs,
            );
        }
    }
}
