//! 格子显示文字、填充色和边线。合并区只在左上角那一格取样式。

use excel_calc::format_value;
use excel_model::{CellLook, CellRef, Value};

use super::super::App;
use super::Grid;

#[derive(Clone, Copy)]
pub(super) struct CellPaint {
    pub fill: u32,
    pub border: [Option<u32>; 4],
}

pub(super) fn display_cell(cell: &excel_model::Cell) -> String {
    if cell.value == Value::Empty && cell.formula.is_some() {
        cell.formula.clone().unwrap_or_default()
    } else {
        format_value(&cell.value, cell.look.num_fmt, &cell.look.format)
    }
}

pub(super) fn cell_paints(app: &App, grid: &Grid, sheet_rows: &[u32]) -> Vec<CellPaint> {
    let mut paints = Vec::new();
    for sheet_row in sheet_rows {
        for column in 0..grid.cols {
            let at = CellRef {
                column: grid.sheet_col(column),
                row: *sheet_row,
            };
            let sheet = app.book.sheet(app.sheet);
            let origin = sheet.merge_at(at).map(|range| range.start).unwrap_or(at);
            let look = sheet
                .cell(origin)
                .map(|cell| cell.look.clone())
                .unwrap_or_else(CellLook::plain);
            paints.push(CellPaint {
                fill: look.fill,
                border: look.border,
            });
        }
    }
    paints
}
