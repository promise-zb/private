//! 格子尺寸，以及鼠标落在公式栏、表头、单元格还是工作表标签上。

use excel_model::CellRef;

use super::super::App;
use super::{Grid, Hit};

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
            if x >= grid.header_w {
                let column = self.origin.column + ((x - grid.header_w) / grid.cell_w) as u32;
                if column < 16_384 {
                    return Hit::Column(column);
                }
            }
            return Hit::Miss;
        }
        if x < grid.header_w {
            return Hit::Miss;
        }
        let column = self.origin.column + ((x - grid.header_w) / grid.cell_w) as u32;
        let slot = ((y - grid.formula - grid.header_h) / grid.cell_h) as u32;
        let row = self.sheet_row(self.origin.row, slot);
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
        let cell_w = 104.0 * scale;
        let cell_h = 22.0 * scale;
        let tab = 30.0 * scale;
        let cols = ((width as f32 - header_w) / cell_w).floor().max(1.0) as u32;
        let rows = ((height as f32 - formula - header_h - tab) / cell_h)
            .floor()
            .max(1.0) as u32;
        Grid {
            ribbon,
            formula,
            header_h,
            header_w,
            cell_w,
            cell_h,
            tab,
            cols,
            rows,
            scale,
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
