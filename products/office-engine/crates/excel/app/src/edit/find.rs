//! 查找，以及往当前格插入本地日期或时间。

use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

use excel_calc::show;
use excel_model::{CellRef, Sheet, Value};
use winit::keyboard::{Key, NamedKey};

use super::super::App;

#[derive(Clone)]
pub(in super::super) enum Query {
    Find(String),
    Filter { column: u32, text: String },
}

pub(super) fn cell_blob(sheet: &Sheet, at: CellRef) -> String {
    let Some(cell) = sheet.cell(at) else {
        return String::new();
    };
    match &cell.formula {
        Some(formula) => format!("{} {formula}", show(&cell.value)),
        None => show(&cell.value),
    }
}

pub(super) fn seek(
    cells: &[CellRef],
    from: CellRef,
    forward: bool,
    include: bool,
) -> Option<CellRef> {
    if cells.is_empty() {
        return None;
    }
    let key = |at: &CellRef| (at.row, at.column);
    let from_key = key(&from);
    if forward {
        cells
            .iter()
            .copied()
            .find(|at| {
                if include {
                    key(at) >= from_key
                } else {
                    key(at) > from_key
                }
            })
            .or_else(|| cells.first().copied())
    } else {
        cells
            .iter()
            .copied()
            .rev()
            .find(|at| {
                if include {
                    key(at) <= from_key
                } else {
                    key(at) < from_key
                }
            })
            .or_else(|| cells.last().copied())
    }
}

pub(super) fn format_unix(secs: i64, clock: bool) -> String {
    let day = secs.div_euclid(86_400);
    let tod = secs.rem_euclid(86_400);
    if clock {
        return format!("{:02}:{:02}", tod / 3600, (tod % 3600) / 60);
    }
    let (year, month, day) = civil_from_days(day);
    format!("{year:04}-{month:02}-{day:02}")
}

pub(super) fn civil_from_days(days: i64) -> (i32, u32, u32) {
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let year = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let month = (if mp < 10 { mp + 3 } else { mp - 9 }) as u32;
    let year = if month <= 2 { year + 1 } else { year };
    (year as i32, month, day)
}

impl App {
    pub(in super::super) fn query_bar(&self) -> Option<String> {
        let preedit = &self.preedit;
        match &self.query {
            Some(Query::Find(text)) => Some(format!("查找  {text}{preedit}")),
            Some(Query::Filter { column, text }) => {
                let name = CellRef {
                    column: *column,
                    row: 0,
                }
                .to_a1();
                let name = name.trim_end_matches('1');
                Some(format!("筛选 {name}  {text}{preedit}"))
            }
            None => None,
        }
    }

    pub(in super::super) fn query_key(&mut self, key: &Key) -> bool {
        if self.query.is_none() {
            return false;
        }
        match key {
            Key::Named(NamedKey::Escape) => false,
            Key::Named(NamedKey::Enter) => {
                self.accept_query();
                true
            }
            Key::Named(NamedKey::Backspace) => {
                self.pop_query();
                true
            }
            Key::Named(NamedKey::Space) => {
                self.push_query(" ");
                true
            }
            Key::Character(text) => {
                self.push_query(text);
                true
            }
            _ => true,
        }
    }

    pub(in super::super) fn query_insert(&mut self, text: &str) -> bool {
        if self.query.is_none() {
            return false;
        }
        self.last_commit = Some((std::time::Instant::now(), text.to_string()));
        self.preedit.clear();
        self.push_query(text);
        true
    }

    pub(in super::super) fn close_query(&mut self) -> bool {
        if self.query.take().is_none() {
            return false;
        }
        self.preedit.clear();
        self.note.clear();
        self.wake_caret();
        self.request_redraw();
        true
    }

    pub(in super::super) fn begin_find(&mut self) {
        if matches!(self.query, Some(Query::Find(_))) {
            self.step_find(false);
            return;
        }
        self.commit();
        self.query = Some(Query::Find(String::new()));
        self.note = "输入要查找的文字，回车下一个".to_string();
        self.wake_caret();
        self.request_redraw();
    }

    pub(in super::super) fn step_find(&mut self, backward: bool) {
        let Some(Query::Find(query)) = &self.query else {
            self.begin_find();
            return;
        };
        let query = query.clone();
        self.place_find(&query, !backward, false);
    }

    pub(in super::super) fn insert_now(&mut self, clock: bool) {
        let stamp = local_stamp(clock);
        if self.editing.is_some() {
            self.insert_chars(&stamp);
            return;
        }
        self.push_undo(self.mark());
        self.book
            .sheet_mut(self.sheet)
            .set_cell(self.cursor, Value::Text(stamp), None);
        excel_calc::recalc(&mut self.book);
        self.wake_caret();
        self.request_redraw();
    }

    fn accept_query(&mut self) {
        if matches!(self.query, Some(Query::Find(_))) {
            let backward = self.modifiers.shift_key();
            self.step_find(backward);
            return;
        }
        self.query = None;
        self.preedit.clear();
        self.note = if self.filters.is_empty() {
            "筛选已打开，还没有条件".to_string()
        } else {
            "筛选已应用".to_string()
        };
        self.wake_caret();
        self.request_redraw();
    }

    fn push_query(&mut self, extra: &str) {
        if let Some((when, committed)) = &self.last_commit {
            if when.elapsed() < std::time::Duration::from_millis(40) && committed == extra {
                return;
            }
        }
        match self.query.clone() {
            Some(Query::Find(mut text)) => {
                text.push_str(extra);
                self.query = Some(Query::Find(text.clone()));
                self.place_find(&text, true, true);
            }
            Some(Query::Filter { column, mut text }) => {
                text.push_str(extra);
                self.query = Some(Query::Filter {
                    column,
                    text: text.clone(),
                });
                self.set_rule(column, &text);
            }
            None => {}
        }
    }

    fn pop_query(&mut self) {
        match self.query.clone() {
            Some(Query::Find(mut text)) => {
                text.pop();
                self.query = Some(Query::Find(text.clone()));
                self.place_find(&text, true, true);
            }
            Some(Query::Filter { column, mut text }) => {
                text.pop();
                self.query = Some(Query::Filter {
                    column,
                    text: text.clone(),
                });
                self.set_rule(column, &text);
            }
            None => {}
        }
    }

    fn place_find(&mut self, query: &str, forward: bool, include: bool) {
        let hits = self.hits(query);
        let Some(at) = seek(&hits, self.cursor, forward, include) else {
            self.note = "没有匹配".to_string();
            self.request_redraw();
            return;
        };
        let index = hits.iter().position(|cell| *cell == at).unwrap_or(0) + 1;
        self.note = format!("{index}/{}", hits.len());
        self.cursor = at;
        self.editing = None;
        self.revising = false;
        self.reveal();
        self.wake_caret();
        self.request_redraw();
    }

    fn hits(&self, query: &str) -> Vec<CellRef> {
        let query = query.trim().to_lowercase();
        if query.is_empty() {
            return Vec::new();
        }
        let mut cells: Vec<CellRef> = self
            .book
            .sheet(self.sheet)
            .cells()
            .iter()
            .map(|cell| cell.at)
            .collect();
        cells.retain(|at| {
            !self.row_hidden(at.row) && self.blob(*at).to_lowercase().contains(&query)
        });
        cells.sort_by_key(|at| (at.row, at.column));
        cells
    }

    fn blob(&self, at: CellRef) -> String {
        cell_blob(self.book.sheet(self.sheet), at)
    }
}

fn local_stamp(clock: bool) -> String {
    let utc = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|span| span.as_secs() as i64)
        .unwrap_or(0);
    format_unix(utc + local_offset(), clock)
}

fn local_offset() -> i64 {
    let Ok(output) = Command::new("date").arg("+%z").output() else {
        return 0;
    };
    let Ok(text) = String::from_utf8(output.stdout) else {
        return 0;
    };
    let text = text.trim();
    let sign = if text.starts_with('-') { -1 } else { 1 };
    let digits = text.trim_start_matches(['+', '-']);
    let Some(hours) = digits.get(0..2).and_then(|text| text.parse::<i64>().ok()) else {
        return 0;
    };
    let mins = digits
        .get(2..4)
        .and_then(|text| text.parse::<i64>().ok())
        .unwrap_or(0);
    sign * (hours * 3600 + mins * 60)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unix_epoch_is_1970_and_seek_wraps() {
        assert_eq!(format_unix(0, false), "1970-01-01");
        assert_eq!(format_unix(0, true), "00:00");
        assert_eq!(format_unix(86_400 + 3_660, true), "01:01");
        let cells = [
            CellRef { column: 0, row: 0 },
            CellRef { column: 1, row: 0 },
            CellRef { column: 0, row: 2 },
        ];
        let from = cells[1];
        assert_eq!(seek(&cells, from, true, false), Some(cells[2]));
        assert_eq!(seek(&cells, cells[2], true, false), Some(cells[0]));
        assert_eq!(seek(&cells, cells[0], true, true), Some(cells[0]));
    }
}
