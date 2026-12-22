//! 格子尺寸，以及鼠标落在公式栏、表头、单元格还是工作表标签上。

use excel_model::CellRef;

use super::super::App;
use super::{Grid, Hit};

impl Grid {
    pub(crate) fn col_w(&self, slot: u32) -> f32 {
        self.widths
            .get(slot as usize)
            .copied()
            .unwrap_or(self.cell_w)
            .max(0.0)
    }

    pub(crate) fn row_h(&self, slot: u32) -> f32 {
        self.heights
            .get(slot as usize)
            .copied()
            .unwrap_or(self.cell_h)
            .max(0.0)
    }

    pub(crate) fn col_x(&self, slot: u32) -> f32 {
        let mut x = self.header_w;
        for index in 0..slot {
            x += self.col_w(index);
        }
        x
    }

    pub(crate) fn row_y(&self, slot: u32) -> f32 {
        let mut y = self.formula + self.header_h;
        for index in 0..slot {
            y += self.row_h(index);
        }
        y
    }

    pub(crate) fn col_at(&self, x: f32) -> Option<u32> {
        if x < self.header_w {
            return None;
        }
        let mut cursor = self.header_w;
        for slot in 0..self.cols {
            let width = self.col_w(slot);
            if width <= 0.0 {
                continue;
            }
            if x < cursor + width {
                return Some(slot);
            }
            cursor += width;
        }
        None
    }

    pub(crate) fn row_at(&self, y: f32) -> Option<u32> {
        let top = self.formula + self.header_h;
        if y < top {
            return None;
        }
        let mut cursor = top;
        for slot in 0..self.rows {
            let height = self.row_h(slot);
            if height <= 0.0 {
                continue;
            }
            if y < cursor + height {
                return Some(slot);
            }
            cursor += height;
        }
        None
    }
}

impl App {
    pub(in super::super) fn hit(&self, x: f32, y: f32) -> Hit {
        let Some(window) = &self.window else {
            return Hit::Miss;
        };
        let size = window.inner_size();
        let grid = self.grid(size.width, size.height);
        let height = size.height as f32;
        if y >= height - grid.tab {
            return self.hit_tab(&grid, x);
        }
        if y < grid.ribbon {
            return Hit::Miss;
        }
        if y < grid.formula {
            return Hit::Formula;
        }
        if y < grid.formula + grid.header_h {
            if let Some(slot) = grid.col_at(x) {
                let column = grid.sheet_col(slot);
                if column < 16_384 {
                    return Hit::Column(column);
                }
            }
            return Hit::Miss;
        }
        let Some(slot) = grid.col_at(x) else {
            return Hit::Miss;
        };
        let Some(row_slot) = grid.row_at(y) else {
            return Hit::Miss;
        };
        let column = grid.sheet_col(slot);
        let row = grid
            .sheet_rows
            .get(row_slot as usize)
            .copied()
            .unwrap_or(self.origin.row.saturating_add(row_slot));
        if column >= 16_384 || row >= 1_048_576 {
            Hit::Miss
        } else {
            Hit::Cell(CellRef { column, row })
        }
    }

    pub(in super::super) fn grid(&self, width: u32, height: u32) -> Grid {
        let scale = self.scale().max(1.0);
        let ribbon = 36.0 * scale;
        let formula = ribbon + 36.0 * scale;
        let header_h = 22.0 * scale;
        let header_w = 52.0 * scale;
        let cell_w = 64.0 * scale;
        let cell_h = 20.0 * scale;
        let tab = 30.0 * scale;
        let sheet = self.book.sheet(self.sheet);
        let freeze_cols = sheet.freeze_cols();
        let freeze_rows = sheet.freeze_rows();
        let mut columns = Vec::new();
        let mut widths = Vec::new();
        let mut used = 0.0;
        let limit = (width as f32 - header_w).max(cell_w);
        for column in 0..freeze_cols {
            if used >= limit || columns.len() >= 256 {
                break;
            }
            let px = col_px(sheet.col_width(column)) * scale;
            columns.push(column);
            widths.push(px);
            used += px.max(1.0);
        }
        let mut column = self.origin.column.max(freeze_cols);
        while used < limit && column < 16_384 && widths.len() < 256 {
            let px = col_px(sheet.col_width(column)) * scale;
            columns.push(column);
            widths.push(px);
            used += px.max(1.0);
            column += 1;
        }
        if widths.is_empty() {
            columns.push(self.origin.column);
            widths.push(cell_w);
        }
        let mut rows_ids = Vec::new();
        for row in 0..freeze_rows {
            if !self.row_hidden(row) {
                rows_ids.push(row);
            }
        }
        let start = self.origin.row.max(freeze_rows);
        rows_ids.extend(self.window_rows(start, 256));
        let mut heights = Vec::new();
        let mut used_h = 0.0;
        let room = (height as f32 - formula - header_h - tab).max(cell_h);
        let mut sheet_rows = Vec::new();
        for row in rows_ids {
            if used_h >= room {
                break;
            }
            let px = row_px(sheet.row_height(row)) * scale;
            sheet_rows.push(row);
            heights.push(px);
            used_h += px.max(1.0);
        }
        if heights.is_empty() {
            sheet_rows.push(self.origin.row);
            heights.push(cell_h);
        }
        Grid {
            ribbon,
            formula,
            header_h,
            header_w,
            cell_w,
            cell_h,
            tab,
            cols: widths.len() as u32,
            rows: heights.len() as u32,
            scale,
            widths,
            heights,
            columns,
            sheet_rows,
        }
    }

    fn hit_tab(&self, grid: &Grid, x: f32) -> Hit {
        let mut cursor = 8.0 * grid.scale;
        for index in 0..self.book.sheet_count() {
            let name = &self.book.sheet(index).name;
            let span = (name.chars().count() as f32 * 8.0 + 24.0) * grid.scale;
            if x >= cursor && x < cursor + span {
                return Hit::Sheet(index);
            }
            cursor += span;
        }
        if x >= cursor && x < cursor + 28.0 * grid.scale {
            Hit::AddSheet
        } else {
            Hit::Miss
        }
    }
}

fn col_px(width: f32) -> f32 {
    if width <= 0.0 {
        0.0
    } else {
        ((256.0 * width + 18.0) / 256.0 * 7.0).floor().max(4.0)
    }
}

fn row_px(points: f32) -> f32 {
    if points <= 0.0 {
        0.0
    } else {
        (points * 96.0 / 72.0).max(4.0)
    }
}
