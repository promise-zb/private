//! 预览里的复制、查找和筛选。

mod caret;
mod filter;
mod find;

pub(super) use find::Query;

use excel_calc::show;

use super::App;

impl App {
    pub(super) fn clear_history(&mut self) {
        self.anchor = self.cursor;
        self.reset_view();
    }

    pub(super) fn copy_cell(&mut self) {
        let text = self.cell_text();
        if let Err(error) =
            arboard::Clipboard::new().and_then(|mut clipboard| clipboard.set_text(text))
        {
            self.note = format!("复制失败：{error}");
            self.request_redraw();
        }
    }

    fn cell_text(&self) -> String {
        let Some(cell) = self.book.sheet(self.sheet).cell(self.cursor) else {
            return String::new();
        };
        cell.formula.clone().unwrap_or_else(|| show(&cell.value))
    }
}
