//! 撤销、剪贴板，以及写公式时用方向键和鼠标点选单元格。

mod caret;
mod fill;
mod filter;
mod find;
mod formula;
mod series;
mod sum;

pub(crate) use fill::FillJob;
pub(super) use find::Query;

use formula::{active_ref, caret_splice, entry_value, point_mode, shift_formula, Point};

use excel_calc::{recalc, show};
use excel_model::{CellRef, Value, Workbook};

use super::{add_coord, App};

const HISTORY: usize = 100;

pub(super) struct History {
    undo: Vec<Mark>,
    redo: Vec<Mark>,
    steps: Vec<String>,
    mark: Option<Mark>,
    clip: Option<Clip>,
}

struct Mark {
    book: Workbook,
    sheet: usize,
    cursor: CellRef,
    origin: CellRef,
}

struct Clip {
    sheet: usize,
    from: CellRef,
    text: String,
}

impl History {
    pub(super) fn new() -> Self {
        Self {
            undo: Vec::new(),
            redo: Vec::new(),
            steps: Vec::new(),
            mark: None,
            clip: None,
        }
    }
}

impl App {
    pub(super) fn clear_history(&mut self) {
        self.history = History::new();
        self.point = None;
        self.revising = false;
        self.caret = 0;
        self.fill_to = None;
        self.fill_job = None;
        self.anchor = self.cursor;
        self.reset_view();
    }

    pub(super) fn type_text(&mut self, text: &str) {
        self.fill_job = None;
        if let Some((when, committed)) = &self.last_commit {
            if when.elapsed() < std::time::Duration::from_millis(40) && committed == text {
                return;
            }
        }
        self.insert_chars(text);
    }

    pub(super) fn commit(&mut self) {
        self.point = None;
        self.revising = false;
        self.caret = 0;
        let Some(text) = self.editing.take() else {
            self.history.mark = None;
            self.history.steps.clear();
            return;
        };
        let (value, formula) = entry_value(&text);
        if !self.same_cell(&value, &formula) {
            let mark = self.history.mark.take().unwrap_or_else(|| self.mark());
            self.push_undo(mark);
            self.book
                .sheet_mut(self.sheet)
                .set_cell(self.cursor, value, formula);
            recalc(&mut self.book);
        } else {
            self.history.mark = None;
        }
        self.history.steps.clear();
    }

    pub(super) fn cancel_edit(&mut self) {
        self.editing = None;
        self.preedit.clear();
        self.point = None;
        self.revising = false;
        self.caret = 0;
        self.history.steps.clear();
        self.history.mark = None;
    }

    pub(super) fn formula_pointing(&self) -> bool {
        self.editing.as_deref().is_some_and(|text| {
            if self.revising {
                caret_splice(text, self.caret).is_some()
            } else {
                point_mode(text).is_some()
            }
        })
    }

    pub(super) fn nudge(&mut self, column_delta: i32, row_delta: i32) {
        if self.revising {
            self.shift_caret(column_delta, row_delta);
            return;
        }
        let extend = self.modifiers.shift_key();
        let Some(text) = self
            .editing
            .clone()
            .filter(|text| point_mode(text).is_some())
        else {
            self.move_cursor(column_delta, row_delta);
            return;
        };
        let base = active_ref(&text)
            .map(|active| active.focus)
            .unwrap_or(self.cursor);
        let next = CellRef {
            column: add_coord(base.column, column_delta, 16_384),
            row: add_coord(base.row, row_delta, 1_048_576),
        };
        self.apply_point(&text, next, extend);
    }

    pub(super) fn point_cell(&mut self, at: CellRef, extend: bool) {
        let Some(text) = self
            .editing
            .clone()
            .filter(|text| point_mode(text).is_some())
        else {
            return;
        };
        self.apply_point(&text, at, extend);
    }

    pub(super) fn undo(&mut self) {
        if self.editing.is_some() {
            if let Some(prev) = self.history.steps.pop() {
                let len = prev.chars().count();
                self.editing = Some(prev);
                if self.caret > len {
                    self.caret = len;
                }
                self.point = None;
                self.wake_caret();
                self.request_redraw();
                return;
            }
            self.cancel_edit();
            self.wake_caret();
            self.request_redraw();
            return;
        }
        let Some(mark) = self.history.undo.pop() else {
            return;
        };
        self.history.redo.push(self.mark());
        self.restore(mark);
    }

    pub(super) fn redo(&mut self) {
        if self.editing.is_some() {
            return;
        }
        let Some(mark) = self.history.redo.pop() else {
            return;
        };
        self.history.undo.push(self.mark());
        self.restore(mark);
    }

    pub(super) fn copy_cell(&mut self) {
        let text = if let Some(editing) = &self.editing {
            editing.clone()
        } else {
            self.cell_text()
        };
        if self.editing.is_none() {
            self.history.clip = Some(Clip {
                sheet: self.sheet,
                from: self.cursor,
                text: text.clone(),
            });
        }
        if let Err(error) =
            arboard::Clipboard::new().and_then(|mut clipboard| clipboard.set_text(text))
        {
            self.note = format!("复制失败：{error}");
            self.request_redraw();
        }
    }

    pub(super) fn cut_cell(&mut self) {
        self.copy_cell();
        if self.editing.is_some() {
            self.replace_editing(String::new());
            return;
        }
        self.clear_cell();
    }

    pub(super) fn paste_cell(&mut self) {
        let text = match arboard::Clipboard::new().and_then(|mut clipboard| clipboard.get_text()) {
            Ok(text) => text,
            Err(error) => {
                self.note = format!("粘贴失败：{error}");
                self.request_redraw();
                return;
            }
        };
        let text = text.lines().next().unwrap_or("").trim().to_string();
        if self.editing.is_some() {
            self.insert_chars(&text);
            return;
        }
        let text = self.shift_paste(text);
        if text.is_empty() {
            self.clear_cell();
            return;
        }
        let (value, formula) = entry_value(&text);
        if self.same_cell(&value, &formula) {
            return;
        }
        self.push_undo(self.mark());
        self.book
            .sheet_mut(self.sheet)
            .set_cell(self.cursor, value, formula);
        recalc(&mut self.book);
        self.wake_caret();
        self.request_redraw();
    }

    fn apply_point(&mut self, text: &str, next: CellRef, extend: bool) {
        if self.revising {
            self.rewrite_caret(next, extend);
            return;
        }
        let addr = next.to_a1();
        let updated = match point_mode(text) {
            Some(Point::Replace(start)) if extend => {
                let anchor = active_ref(text).map(|active| active.anchor).unwrap_or(next);
                format!("{}{}:{addr}", &text[..start], anchor.to_a1())
            }
            Some(Point::Replace(start)) => format!("{}{addr}", &text[..start]),
            Some(Point::Insert) if extend => format!("{text}{}:{addr}", self.cursor.to_a1()),
            Some(Point::Insert) => format!("{text}{addr}"),
            None => return,
        };
        self.point = Some(next);
        self.replace_editing(updated);
        self.reveal_at(next);
    }

    fn replace_editing(&mut self, next: String) {
        if self.editing.is_none() {
            self.remember_edit();
        } else if let Some(current) = self.editing.clone() {
            self.history.steps.push(current);
            if self.history.steps.len() > HISTORY {
                self.history.steps.remove(0);
            }
        }
        let len = next.chars().count();
        self.editing = Some(next);
        if self.caret > len {
            self.caret = len;
        }
        self.preedit.clear();
        self.note.clear();
        self.wake_caret();
        self.request_redraw();
    }

    fn clear_cell(&mut self) {
        if self.same_cell(&Value::Empty, &None) {
            return;
        }
        self.push_undo(self.mark());
        self.book
            .sheet_mut(self.sheet)
            .set_cell(self.cursor, Value::Empty, None);
        recalc(&mut self.book);
        self.wake_caret();
        self.request_redraw();
    }

    fn shift_paste(&self, text: String) -> String {
        let Some(clip) = &self.history.clip else {
            return text;
        };
        if clip.sheet != self.sheet || clip.text != text || !text.starts_with('=') {
            return text;
        }
        let dcol = self.cursor.column as i32 - clip.from.column as i32;
        let drow = self.cursor.row as i32 - clip.from.row as i32;
        shift_formula(&text, dcol, drow)
    }

    fn cell_text(&self) -> String {
        let Some(cell) = self.book.sheet(self.sheet).cell(self.cursor) else {
            return String::new();
        };
        cell.formula.clone().unwrap_or_else(|| show(&cell.value))
    }

    fn same_cell(&self, value: &Value, formula: &Option<String>) -> bool {
        match (self.book.sheet(self.sheet).cell(self.cursor), formula) {
            (None, None) => *value == Value::Empty,
            (Some(cell), Some(next)) => cell.formula.as_deref() == Some(next.as_str()),
            (Some(cell), None) if cell.formula.is_none() => cell.value == *value,
            _ => false,
        }
    }

    fn remember_edit(&mut self) {
        if self.history.mark.is_none() {
            self.history.mark = Some(self.mark());
        }
    }

    fn push_undo(&mut self, mark: Mark) {
        self.history.undo.push(mark);
        if self.history.undo.len() > HISTORY {
            self.history.undo.remove(0);
        }
        self.history.redo.clear();
    }

    fn mark(&self) -> Mark {
        Mark {
            book: self.book.clone(),
            sheet: self.sheet,
            cursor: self.cursor,
            origin: self.origin,
        }
    }

    fn restore(&mut self, mark: Mark) {
        self.book = mark.book;
        self.sheet = mark.sheet;
        self.cursor = mark.cursor;
        self.origin = mark.origin;
        self.editing = None;
        self.preedit.clear();
        self.point = None;
        self.revising = false;
        self.caret = 0;
        self.fill_to = None;
        self.fill_job = None;
        self.anchor = self.cursor;
        self.history.steps.clear();
        self.history.mark = None;
        recalc(&mut self.book);
        self.reveal();
        self.wake_caret();
        self.request_redraw();
    }

    fn reveal_at(&mut self, at: CellRef) {
        let cursor = self.cursor;
        self.cursor = at;
        self.reveal();
        self.cursor = cursor;
    }
}
