//! 按列包含的文字筛选，把不符合的行从窗口里藏起来。

use excel_model::CellRef;

use super::super::App;
use super::find::cell_blob;

impl App {
    pub(in super::super) fn toggle_filter(&mut self) {
        self.query = None;
        if self.filter_on {
            self.filter_on = false;
            self.filters.clear();
            self.note = "筛选已关闭".to_string();
        } else {
            self.filter_on = true;
            self.note = "筛选已打开，点列表头输入条件".to_string();
        }
        self.wake_caret();
        self.request_redraw();
    }

    pub(in super::super) fn begin_column_filter(&mut self, column: u32) {
        if !self.filter_on {
            return;
        }
        let text = self
            .filters
            .iter()
            .find(|(at, _)| *at == column)
            .map(|(_, text)| text.clone())
            .unwrap_or_default();
        self.query = Some(super::find::Query::Filter { column, text });
        self.preedit.clear();
        self.note = "输入要包含的文字，回车结束".to_string();
        self.wake_caret();
        self.request_redraw();
    }

    pub(in super::super) fn reset_view(&mut self) {
        self.query = None;
        self.filter_on = false;
        self.filters.clear();
    }

    pub(super) fn set_rule(&mut self, column: u32, text: &str) {
        let text = text.trim().to_lowercase();
        self.filters.retain(|(at, _)| *at != column);
        if !text.is_empty() {
            self.filters.push((column, text));
        }
        self.filter_on = true;
        if self.row_hidden(self.cursor.row) {
            self.cursor.row = self.nearest_visible(self.cursor.row, 1);
        }
        self.reveal();
        self.request_redraw();
    }

    pub(in super::super) fn row_hidden(&self, row: u32) -> bool {
        if !self.filter_on {
            return false;
        }
        let rules = self.filters.clone();
        rules.iter().any(|(column, query)| {
            !query.is_empty()
                && !self
                    .blob_at(CellRef {
                        column: *column,
                        row,
                    })
                    .to_lowercase()
                    .contains(query)
        })
    }

    pub(in super::super) fn window_rows(&self, start: u32, count: u32) -> Vec<u32> {
        let mut rows = Vec::new();
        let mut row = start;
        let end = self.row_limit();
        while rows.len() < count as usize && row <= end {
            if !self.row_hidden(row) {
                rows.push(row);
            }
            if row == end {
                break;
            }
            row += 1;
        }
        rows
    }

    pub(in super::super) fn sheet_row(&self, start: u32, slot: u32) -> u32 {
        self.window_rows(start, slot.saturating_add(1))
            .last()
            .copied()
            .unwrap_or(start.saturating_add(slot).min(1_048_575))
    }

    pub(in super::super) fn nearest_visible(&self, mut row: u32, dir: i32) -> u32 {
        if !self.row_hidden(row) {
            return row;
        }
        let step: i32 = if dir < 0 { -1 } else { 1 };
        let end = self.row_limit();
        for _ in 0..300_000 {
            if step < 0 {
                if row == 0 {
                    break;
                }
                row -= 1;
            } else if row >= end {
                break;
            } else {
                row += 1;
            }
            if !self.row_hidden(row) {
                return row;
            }
        }
        row
    }

    pub(in super::super) fn scroll_rows(&self, start: u32, lines: i32) -> u32 {
        if lines > 0 {
            self.sheet_row(start, lines as u32)
        } else if lines < 0 {
            self.retreat_row(start, (-lines) as u32)
        } else {
            start
        }
    }

    pub(in super::super) fn reveal_row(&mut self, slots: u32) {
        if self.row_hidden(self.cursor.row) {
            self.cursor.row = self.nearest_visible(self.cursor.row, 1);
        }
        let slots = slots.max(1);
        let freeze = self.book.sheet(self.sheet).freeze_rows();
        if self.cursor.row < freeze {
            return;
        }
        if self.cursor.row < self.origin.row.max(freeze) {
            self.origin.row = self.cursor.row;
            return;
        }
        let start = self.origin.row.max(freeze);
        let last = self.sheet_row(start, slots.saturating_sub(freeze).saturating_sub(1));
        if self.cursor.row > last {
            self.origin.row = self.retreat_row(
                self.cursor.row,
                slots.saturating_sub(freeze).saturating_sub(1),
            );
        }
    }

    fn row_limit(&self) -> u32 {
        if !self.filter_on {
            return 1_048_575;
        }
        self.book
            .sheet(self.sheet)
            .cells()
            .iter()
            .map(|cell| cell.at.row)
            .max()
            .unwrap_or(0)
    }

    fn retreat_row(&self, start: u32, steps: u32) -> u32 {
        let mut row = start;
        let mut left = steps;
        let mut guard = 0u32;
        while left > 0 && row > 0 && guard < 300_000 {
            row -= 1;
            guard += 1;
            if !self.row_hidden(row) {
                left -= 1;
            }
        }
        row
    }

    fn blob_at(&self, at: CellRef) -> String {
        cell_blob(self.book.sheet(self.sheet), at)
    }
}

#[cfg(test)]
mod tests {
    use excel_model::{CellRef, Value};

    use super::super::super::App;

    #[test]
    fn filter_hides_rows_that_miss_every_column_rule() {
        let mut app = App::new();
        app.book.sheet_mut(0).set_cell(
            CellRef { column: 0, row: 0 },
            Value::Text("东".into()),
            None,
        );
        app.book.sheet_mut(0).set_cell(
            CellRef { column: 0, row: 1 },
            Value::Text("西".into()),
            None,
        );
        app.filter_on = true;
        app.filters.push((0, "东".into()));
        assert!(!app.row_hidden(0));
        assert!(app.row_hidden(1));
        assert!(app.row_hidden(2));
        assert_eq!(app.window_rows(0, 1), vec![0]);
    }
}
