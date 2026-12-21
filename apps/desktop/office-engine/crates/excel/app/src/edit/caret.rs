//! 编辑已经写好的公式：光标停在字符中间，点公式栏或双击格子进入。

use std::time::{Duration, Instant};

use excel_model::CellRef;

use super::super::{paint, App};
use super::formula::{byte_index, rewrite_at};

impl App {
    pub(in super::super) fn begin_revise(&mut self) {
        let entering = !self.revising;
        if self.editing.is_none() {
            let text = self.cell_text();
            self.remember_edit();
            self.editing = Some(text);
            self.history.steps.clear();
        }
        self.revising = true;
        self.point = None;
        if entering {
            self.caret = self
                .editing
                .as_deref()
                .map(|text| text.chars().count())
                .unwrap_or(0);
        }
        self.wake_caret();
        self.request_redraw();
    }

    pub(super) fn place_bar_caret(&mut self, x: f32) {
        self.begin_revise();
        let text = self.editing.clone().unwrap_or_default();
        let scale = self.scale().max(1.0);
        let lead = format!("{}  ", self.cursor.to_a1());
        let origin = 8.0 * scale + self.painter.width(&lead, 14.0 * scale) as f32;
        self.caret = self.text_index_at(&text, x, origin, 14.0 * scale);
        self.point = None;
        self.wake_caret();
        self.request_redraw();
    }

    pub(super) fn place_cell_caret(&mut self, x: f32) {
        let text = self.editing.clone().unwrap_or_default();
        let scale = self.scale().max(1.0);
        let col = self.cursor.column as i32 - self.origin.column as i32;
        let origin = 52.0 * scale + col as f32 * 104.0 * scale + 4.0 * scale;
        self.caret = self.text_index_at(&text, x, origin, 13.0 * scale);
        self.point = None;
        self.wake_caret();
        self.request_redraw();
    }

    pub(super) fn shift_caret(&mut self, column_delta: i32, row_delta: i32) {
        let len = self
            .editing
            .as_deref()
            .map(|text| text.chars().count())
            .unwrap_or(0);
        if row_delta < 0 {
            self.caret = 0;
        } else if row_delta > 0 {
            self.caret = len;
        } else if column_delta < 0 {
            self.caret = self.caret.saturating_sub(1);
        } else if column_delta > 0 {
            self.caret = (self.caret + 1).min(len);
        }
        self.point = None;
        self.wake_caret();
        self.request_redraw();
    }

    pub(in super::super) fn move_caret_edge(&mut self, to_end: bool) {
        if !self.revising {
            return;
        }
        let len = self
            .editing
            .as_deref()
            .map(|text| text.chars().count())
            .unwrap_or(0);
        self.caret = if to_end { len } else { 0 };
        self.point = None;
        self.wake_caret();
        self.request_redraw();
    }

    pub(super) fn insert_chars(&mut self, extra: &str) {
        let current = self.editing.clone().unwrap_or_default();
        let at = if self.revising {
            byte_index(&current, self.caret)
        } else {
            current.len()
        };
        let mut next = current;
        next.insert_str(at, extra);
        if self.revising {
            self.caret += extra.chars().count();
        } else {
            self.caret = next.chars().count();
        }
        self.point = None;
        self.replace_editing(next);
    }

    pub(in super::super) fn delete_char(&mut self, forward: bool) {
        let mut forward = forward;
        if self.editing.is_none() {
            self.begin_revise();
            forward = false;
        }
        let Some(text) = self.editing.clone() else {
            return;
        };
        if !self.revising {
            let mut next = text;
            next.pop();
            self.caret = next.chars().count();
            self.point = None;
            self.replace_editing(next);
            return;
        }
        let len = text.chars().count();
        let remove_at = if forward {
            if self.caret >= len {
                return;
            }
            self.caret
        } else if self.caret == 0 {
            return;
        } else {
            self.caret -= 1;
            self.caret
        };
        let next: String = text
            .chars()
            .enumerate()
            .filter(|(index, _)| *index != remove_at)
            .map(|(_, ch)| ch)
            .collect();
        self.point = None;
        self.replace_editing(next);
    }

    pub(super) fn rewrite_caret(&mut self, next: CellRef, extend: bool) {
        let Some(text) = self.editing.clone() else {
            return;
        };
        let Some((updated, caret)) = rewrite_at(
            &text,
            self.caret,
            &next.to_a1(),
            extend,
            &self.cursor.to_a1(),
        ) else {
            return;
        };
        self.point = Some(next);
        self.replace_editing(updated);
        self.caret = caret;
        self.reveal_at(next);
    }

    pub(in super::super) fn press_at(&mut self, x: f32, y: f32) {
        let hit = self.hit(x, y);
        if matches!(hit, paint::Hit::Formula) {
            self.place_bar_caret(x);
            return;
        }
        if let paint::Hit::Cell(at) = hit {
            if self.revising && at == self.cursor {
                self.place_cell_caret(x);
                return;
            }
            if self.formula_pointing() {
                self.point_cell(at, self.modifiers.shift_key());
                return;
            }
            let double = self.take_double(at);
            if double && at == self.cursor {
                self.begin_revise();
                return;
            }
            self.commit();
            self.cursor = at;
            if !self.modifiers.shift_key() {
                self.anchor = at;
            }
            self.fill_job = None;
            self.selecting = true;
            self.editing = None;
            self.revising = false;
            self.reveal();
        } else {
            self.commit();
            match hit {
                paint::Hit::Sheet(index) => {
                    self.sheet = index;
                    self.book.set_active(index);
                    self.editing = None;
                    self.revising = false;
                    self.reset_view();
                }
                paint::Hit::Column(column) => self.begin_column_filter(column),
                paint::Hit::AddSheet => {
                    self.sheet = self.book.add_sheet("Sheet");
                    self.reset_view();
                    self.cursor = CellRef { column: 0, row: 0 };
                    self.anchor = self.cursor;
                    self.origin = self.cursor;
                }
                _ => {}
            }
        }
        self.wake_caret();
        self.request_redraw();
    }

    fn text_index_at(&mut self, text: &str, x: f32, origin: f32, size: f32) -> usize {
        let target = x - origin;
        if target <= 0.0 {
            return 0;
        }
        let mut chosen = 0;
        for index in 1..=text.chars().count() {
            let prefix: String = text.chars().take(index).collect();
            if self.painter.width(&prefix, size) as f32 <= target {
                chosen = index;
            } else {
                break;
            }
        }
        chosen
    }

    fn take_double(&mut self, at: CellRef) -> bool {
        let double = self
            .clicked
            .is_some_and(|(when, prev)| prev == at && when.elapsed() < Duration::from_millis(500));
        self.clicked = Some((Instant::now(), at));
        double
    }
}
