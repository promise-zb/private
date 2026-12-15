//! 拖动选区右下角。数字、日期和尾号按序列续写，公式按相对引用铺开。

use excel_model::{CellRef, Value};
use winit::window::CursorIcon;

use super::super::{paint, App};
use super::series::project;

#[derive(Clone)]
pub(crate) struct FillJob {
    pub series: bool,
    pub vertical: bool,
    pub c0: u32,
    pub c1: u32,
    pub r0: u32,
    pub r1: u32,
    pub tc0: u32,
    pub tc1: u32,
    pub tr0: u32,
    pub tr1: u32,
    pub open: bool,
}

impl App {
    pub(in super::super) fn begin_fill(&mut self, x: f32, y: f32) -> bool {
        if !self.on_fill_handle(x, y) {
            return false;
        }
        self.commit();
        let (_, c1, _, r1) = self.edges();
        self.fill_to = Some(CellRef {
            column: c1,
            row: r1,
        });
        self.fill_job = None;
        self.selecting = false;
        self.set_crosshair(true);
        self.request_redraw();
        true
    }

    pub(in super::super) fn hover_fill(&mut self, x: f32, y: f32) {
        if self.fill_to.is_some() {
            if let paint::Hit::Cell(at) = self.hit(x, y) {
                if self.fill_to != Some(at) {
                    self.fill_to = Some(at);
                    self.request_redraw();
                }
            }
        }
        self.set_crosshair(self.fill_to.is_some() || self.on_fill_handle(x, y));
    }

    pub(in super::super) fn finish_fill(&mut self) {
        let Some(to) = self.fill_to.take() else {
            return;
        };
        self.set_crosshair(false);
        let (_, c1, _, r1) = self.edges();
        if to
            != (CellRef {
                column: c1,
                row: r1,
            })
        {
            self.apply_fill(to);
        }
        self.request_redraw();
    }

    pub(in super::super) fn cancel_fill(&mut self) -> bool {
        if self.fill_to.take().is_none() {
            return false;
        }
        self.set_crosshair(false);
        self.request_redraw();
        true
    }

    pub(in super::super) fn close_fill_menu(&mut self) -> bool {
        let Some(job) = self.fill_job.as_mut() else {
            return false;
        };
        if !job.open {
            return false;
        }
        job.open = false;
        self.request_redraw();
        true
    }

    pub(in super::super) fn press_fill_tag(&mut self, x: f32, y: f32) -> bool {
        let Some(job) = self.fill_job.clone() else {
            return false;
        };
        let Some(tag) = self.tag_at() else {
            return false;
        };
        if x >= tag.x && x < tag.x + tag.size && y >= tag.y && y < tag.y + tag.size {
            if let Some(job) = self.fill_job.as_mut() {
                job.open = !job.open;
            }
            self.request_redraw();
            return true;
        }
        if !job.open || x < tag.x || x >= tag.x + tag.menu || y < tag.y + tag.size {
            return false;
        }
        let row = (y - tag.y - tag.size) / tag.row;
        if !(0.0..2.0).contains(&row) {
            return false;
        }
        let series = row < 1.0;
        if series != job.series {
            let mut next = job;
            next.series = series;
            next.open = false;
            self.write_job(&next);
            excel_calc::recalc(&mut self.book);
            self.fill_job = Some(next);
        } else if let Some(job) = self.fill_job.as_mut() {
            job.open = false;
        }
        self.request_redraw();
        true
    }

    fn apply_fill(&mut self, to: CellRef) {
        let (c0, c1, r0, r1) = self.edges();
        let tc0 = c0.min(to.column);
        let tc1 = c1.max(to.column);
        let tr0 = r0.min(to.row);
        let tr1 = r1.max(to.row);
        if tc0 == c0 && tc1 == c1 && tr0 == r0 && tr1 == r1 {
            return;
        }
        let row_ext = (tr1 - tr0) as i32 - (r1 - r0) as i32;
        let col_ext = (tc1 - tc0) as i32 - (c1 - c0) as i32;
        let vertical = col_ext == 0 || row_ext >= col_ext && row_ext > 0;
        let job = FillJob {
            series: true,
            vertical,
            c0,
            c1,
            r0,
            r1,
            tc0,
            tc1,
            tr0,
            tr1,
            open: false,
        };
        self.push_undo(self.mark());
        self.write_job(&job);
        excel_calc::recalc(&mut self.book);
        self.anchor = CellRef {
            column: tc0,
            row: tr0,
        };
        self.cursor = CellRef {
            column: tc1,
            row: tr1,
        };
        self.fill_job = Some(job);
        self.wake_caret();
    }

    fn write_job(&mut self, job: &FillJob) {
        if job.vertical {
            for column in job.c0..=job.c1 {
                self.fill_axis(job, column, true);
            }
            for row in job.tr0..=job.tr1 {
                if self.row_hidden(row) {
                    continue;
                }
                for column in job.tc0..=job.tc1 {
                    if (job.c0..=job.c1).contains(&column) {
                        continue;
                    }
                    let src = column.clamp(job.c0, job.c1);
                    self.copy_shift(CellRef { column: src, row }, column as i32 - src as i32, 0);
                }
            }
            return;
        }
        for row in job.r0..=job.r1 {
            self.fill_axis(job, row, false);
        }
        for column in job.tc0..=job.tc1 {
            for row in job.tr0..=job.tr1 {
                if self.row_hidden(row) || (job.r0..=job.r1).contains(&row) {
                    continue;
                }
                let src = row.clamp(job.r0, job.r1);
                self.copy_shift(CellRef { column, row: src }, 0, row as i32 - src as i32);
            }
        }
    }

    fn fill_axis(&mut self, job: &FillJob, fixed: u32, vertical: bool) {
        let sources: Vec<_> = if vertical {
            (job.r0..=job.r1)
                .map(|row| self.read_cell(CellRef { column: fixed, row }))
                .collect()
        } else {
            (job.c0..=job.c1)
                .map(|column| self.read_cell(CellRef { column, row: fixed }))
                .collect()
        };
        let (start, end, high, low) = if vertical {
            (job.tr0, job.tr1, job.r1, job.r0)
        } else {
            (job.tc0, job.tc1, job.c1, job.c0)
        };
        for at in start..=end {
            let (toward_high, index) = if at > high {
                (true, at as i32 - high as i32)
            } else if at < low {
                (false, low as i32 - at as i32)
            } else {
                continue;
            };
            let cell = if vertical {
                CellRef {
                    column: fixed,
                    row: at,
                }
            } else {
                CellRef {
                    column: at,
                    row: fixed,
                }
            };
            if self.row_hidden(cell.row) {
                continue;
            }
            let (value, formula) = project(&sources, index, toward_high, job.series, vertical);
            self.book
                .sheet_mut(self.sheet)
                .set_cell(cell, value, formula);
        }
    }

    fn copy_shift(&mut self, src: CellRef, dcol: i32, drow: i32) {
        let (value, formula) = self.read_cell(src);
        let at = CellRef {
            column: (src.column as i32 + dcol) as u32,
            row: (src.row as i32 + drow) as u32,
        };
        let (value, formula) = if let Some(formula) = formula {
            super::formula::entry_value(&super::formula::shift_formula(&formula, dcol, drow))
        } else {
            (value, None)
        };
        self.book.sheet_mut(self.sheet).set_cell(at, value, formula);
    }

    fn read_cell(&self, at: CellRef) -> (Value, Option<String>) {
        self.book
            .sheet(self.sheet)
            .cell(at)
            .map(|cell| (cell.value.clone(), cell.formula.clone()))
            .unwrap_or((Value::Empty, None))
    }

    pub(super) fn edges(&self) -> (u32, u32, u32, u32) {
        (
            self.anchor.column.min(self.cursor.column),
            self.anchor.column.max(self.cursor.column),
            self.anchor.row.min(self.cursor.row),
            self.anchor.row.max(self.cursor.row),
        )
    }

    fn on_fill_handle(&self, x: f32, y: f32) -> bool {
        let Some((right, bottom)) = self.corner_px() else {
            return false;
        };
        let slop = (8.0 * self.scale().max(1.0)).max(6.0);
        (x - right).abs() <= slop && (y - bottom).abs() <= slop
    }

    fn corner_px(&self) -> Option<(f32, f32)> {
        let window = self.window.as_ref()?;
        let size = window.inner_size();
        let grid = self.grid(size.width, size.height);
        let (_, c1, _, r1) = self.edges();
        self.cell_corner(&grid, c1, r1)
    }

    pub(in super::super) fn tag_at(&self) -> Option<paint::TagBox> {
        let (right, bottom) = self.corner_px()?;
        Some(paint::tag_box(self.scale().max(1.0), right, bottom))
    }

    fn cell_corner(&self, grid: &paint::Grid, column: u32, row: u32) -> Option<(f32, f32)> {
        let col = column as i32 - self.origin.column as i32;
        if col < 0 || col >= grid.cols as i32 {
            return None;
        }
        let rows = self.window_rows(self.origin.row, grid.rows);
        let slot = rows.iter().position(|at| *at == row)?;
        let right = grid.header_w + (col as f32 + 1.0) * grid.cell_w;
        let bottom = grid.formula + grid.header_h + (slot as f32 + 1.0) * grid.cell_h;
        Some((right, bottom))
    }

    fn set_crosshair(&self, cross: bool) {
        let Some(window) = &self.window else {
            return;
        };
        window.set_cursor(if cross {
            CursorIcon::Crosshair
        } else {
            CursorIcon::Default
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn drag_continues_numbers_and_shifts_formulas() {
        let mut app = App::new();
        app.book
            .sheet_mut(0)
            .set_cell(CellRef { column: 0, row: 0 }, Value::Number(1.0), None);
        app.book
            .sheet_mut(0)
            .set_cell(CellRef { column: 0, row: 1 }, Value::Number(2.0), None);
        app.anchor = CellRef { column: 0, row: 0 };
        app.cursor = CellRef { column: 0, row: 1 };
        app.apply_fill(CellRef { column: 0, row: 4 });
        let at = |row| {
            app.book
                .sheet(0)
                .cell(CellRef { column: 0, row })
                .map(|cell| cell.value.clone())
        };
        assert_eq!(at(2), Some(Value::Number(3.0)));
        assert_eq!(at(4), Some(Value::Number(5.0)));

        let mut app = App::new();
        app.book
            .sheet_mut(0)
            .set_cell(CellRef { column: 0, row: 2 }, Value::Number(3.0), None);
        app.anchor = CellRef { column: 0, row: 2 };
        app.cursor = app.anchor;
        app.apply_fill(CellRef { column: 0, row: 4 });
        assert_eq!(
            app.book
                .sheet(0)
                .cell(CellRef { column: 0, row: 4 })
                .map(|cell| cell.value.clone()),
            Some(Value::Number(5.0))
        );

        let mut app = App::new();
        app.book.sheet_mut(0).set_cell(
            CellRef { column: 0, row: 0 },
            Value::Empty,
            Some("=sum(B1,C1)".to_string()),
        );
        app.apply_fill(CellRef { column: 0, row: 1 });
        assert_eq!(
            app.book
                .sheet(0)
                .cell(CellRef { column: 0, row: 1 })
                .and_then(|cell| cell.formula.clone())
                .as_deref(),
            Some("=sum(B2,C2)")
        );
    }
}
