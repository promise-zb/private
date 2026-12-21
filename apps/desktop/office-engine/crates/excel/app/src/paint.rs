//! 画公式栏、表头、格子、光标和标签。文字用系统字体光栅，并按字符串缓存。

use std::cell::RefCell;
use std::collections::HashMap;
use std::sync::Arc;

use cosmic_text::{FontSystem, SwashCache};
use excel_model::{CellAlign, CellRef, Value};
use winit::dpi::{PhysicalPosition, PhysicalSize};
use winit::window::Window;

mod blit;
mod geom;
mod look;
mod pixels;
mod ribbon;
mod stamp;
mod tag;

use super::App;

pub(super) struct Surface {
    #[allow(dead_code)]
    pub(super) context: softbuffer::Context<Arc<Window>>,
    pub(super) surface: softbuffer::Surface<Arc<Window>, Arc<Window>>,
}

type GlyphCache = HashMap<(String, u16, u32, bool, bool), Vec<(i32, i32, u32)>>;

pub(super) struct Painter {
    fonts: FontSystem,
    swash: RefCell<SwashCache>,
    cache: GlyphCache,
}

pub(super) enum Hit {
    Formula,
    Column(u32),
    Cell(CellRef),
    Sheet(usize),
    AddSheet,
    Miss,
}

pub(super) struct Grid {
    pub(super) ribbon: f32,
    pub(super) formula: f32,
    pub(super) header_h: f32,
    pub(super) header_w: f32,
    pub(super) cell_w: f32,
    pub(super) cell_h: f32,
    pub(super) tab: f32,
    pub(super) cols: u32,
    pub(super) rows: u32,
    pub(super) scale: f32,
    pub(super) widths: Vec<f32>,
    pub(super) heights: Vec<f32>,
    pub(super) columns: Vec<u32>,
    pub(super) sheet_rows: Vec<u32>,
}

impl Grid {
    pub(super) fn sheet_col(&self, slot: u32) -> u32 {
        self.columns.get(slot as usize).copied().unwrap_or(slot)
    }
}

impl App {
    pub(super) fn reveal(&mut self) {
        let Some(window) = self.window.clone() else {
            return;
        };
        let size = window.inner_size();
        let grid = self.grid(size.width, size.height);
        let freeze = self.book.sheet(self.sheet).freeze_cols();
        if self.cursor.column >= freeze && self.cursor.column < self.origin.column.max(freeze) {
            self.origin.column = self.cursor.column;
        } else if !grid.columns.contains(&self.cursor.column) {
            let room = grid.cols.saturating_sub(freeze).max(1);
            self.origin.column = self.cursor.column + 1 - room;
        }
        self.reveal_row(grid.rows);
    }

    pub(super) fn paint(&mut self) {
        let Some(window) = self.window.clone() else {
            return;
        };
        let size = window.inner_size();
        let grid = self.grid(size.width, size.height);
        let mut glyphs = Vec::new();
        let sheet_rows = grid.sheet_rows.clone();
        self.draw_ribbon(&grid, size.width as i32, &mut glyphs);
        let (cell_width, bar_width) =
            self.draw_grid(&grid, size.width, size.height, &sheet_rows, &mut glyphs);
        let paints = look::cell_paints(self, &grid, &sheet_rows);
        let caret = if let Some(surface) = self.surface.as_mut() {
            pixels::present(
                surface,
                size.width,
                size.height,
                &grid,
                self.origin,
                &sheet_rows,
                self.cursor,
                self.anchor,
                None,
                None,
                None,
                self.filter_on,
                self.embedded,
                &glyphs,
                self.caret_on,
                cell_width,
                bar_width,
                &paints,
            )
        } else {
            return;
        };
        window.set_ime_cursor_area(
            PhysicalPosition::new(caret.x as f64, caret.y as f64),
            PhysicalSize::new(grid.scale.max(1.0) as f64, caret.height.max(1) as f64),
        );
    }

    fn draw_grid(
        &mut self,
        grid: &Grid,
        width: u32,
        height: u32,
        sheet_rows: &[u32],
        glyphs: &mut Vec<(i32, i32, u32)>,
    ) -> (i32, i32) {
        let preedit = self.preedit.clone();
        let cursor = self.cursor;
        let note = self.note.clone();
        let sheet_index = self.sheet;
        let formula = self
            .book
            .sheet(sheet_index)
            .cell(cursor)
            .and_then(|cell| cell.formula.clone());
        let current = self
            .book
            .sheet(sheet_index)
            .cell(cursor)
            .map(look::display_cell)
            .unwrap_or_default();
        let cursor_text = if preedit.is_empty() {
            current.clone()
        } else {
            preedit.clone()
        };
        let caret_text = cursor_text.clone();
        let names: Vec<String> = (0..self.book.sheet_count())
            .map(|index| self.book.sheet(index).name.clone())
            .collect();
        let mut labels = Vec::new();
        for (row, sheet_row) in sheet_rows.iter().copied().enumerate() {
            let row = row as u32;
            for column in 0..grid.cols {
                let cell_at = CellRef {
                    column: grid.sheet_col(column),
                    row: sheet_row,
                };
                let merge = self.book.sheet(sheet_index).merge_at(cell_at);
                let hidden = merge.is_some_and(|range| !range.origin(cell_at));
                let text = if hidden {
                    String::new()
                } else if cell_at == cursor {
                    cursor_text.clone()
                } else {
                    self.book
                        .sheet(sheet_index)
                        .cell(cell_at)
                        .map(look::display_cell)
                        .unwrap_or_default()
                };
                let look = self
                    .book
                    .sheet(sheet_index)
                    .cell(cell_at)
                    .map(|cell| cell.look.clone())
                    .unwrap_or_else(excel_model::CellLook::plain);
                labels.push((column, row, text, look, merge));
            }
        }
        let bar = if let Some(text) = self.query_bar() {
            text
        } else if !preedit.is_empty() {
            format!("{}  {cursor_text}", cursor.to_a1())
        } else if let Some(formula) = formula {
            format!("{}  {formula}", cursor.to_a1())
        } else {
            format!("{}  {current}    {note}", cursor.to_a1())
        };
        self.painter.stamp(
            &bar,
            14.0 * grid.scale,
            (8.0 * grid.scale) as i32,
            (grid.ribbon + 8.0 * grid.scale) as i32,
            [0, grid.ribbon as i32, width as i32, grid.formula as i32],
            0,
            false,
            false,
            glyphs,
        );
        for column in 0..grid.cols {
            let at = grid.sheet_col(column);
            let mut label = CellRef { column: at, row: 0 }
                .to_a1()
                .trim_end_matches('1')
                .to_string();
            if self.filter_on {
                label.push('▾');
            }
            let x = grid.col_x(column);
            let width_px = grid.col_w(column);
            if width_px <= 0.0 {
                continue;
            }
            self.painter.stamp(
                &label,
                12.0 * grid.scale,
                (x + 6.0 * grid.scale) as i32,
                (grid.formula + 4.0 * grid.scale) as i32,
                [
                    x as i32,
                    grid.formula as i32,
                    (x + width_px) as i32,
                    (grid.formula + grid.header_h) as i32,
                ],
                0,
                false,
                false,
                glyphs,
            );
        }
        for (row, sheet_row) in sheet_rows.iter().copied().enumerate() {
            let row = row as u32;
            let at = sheet_row;
            let y = grid.row_y(row);
            let height_px = grid.row_h(row);
            if height_px <= 0.0 {
                continue;
            }
            self.painter.stamp(
                &(at + 1).to_string(),
                12.0 * grid.scale,
                (6.0 * grid.scale) as i32,
                (y + 3.0 * grid.scale) as i32,
                [0, y as i32, grid.header_w as i32, (y + height_px) as i32],
                0,
                false,
                false,
                glyphs,
            );
        }
        for (column, row, text, look, merge) in labels {
            let span = merge
                .map(|range| range.end.column.saturating_sub(range.start.column) + 1)
                .unwrap_or(1);
            let x = grid.col_x(column);
            let y = grid.row_y(row);
            let mut width_px = 0.0;
            for extra in 0..span {
                width_px += grid.col_w(column + extra);
            }
            let height_px = grid.row_h(row);
            if width_px <= 0.0 || height_px <= 0.0 {
                continue;
            }
            let size = (look.size.max(8.0) * grid.scale * 96.0 / 72.0).max(10.0);
            let text_w = self.painter.width(&text, size) as f32;
            let pad = 4.0 * grid.scale;
            let mut text_x = x + pad;
            match look.align {
                CellAlign::Center => text_x = x + ((width_px - text_w) / 2.0).max(pad),
                CellAlign::Right => text_x = x + (width_px - text_w - pad).max(pad),
                CellAlign::General
                    if matches!(
                        self.book
                            .sheet(sheet_index)
                            .cell(CellRef {
                                column: grid.sheet_col(column),
                                row: sheet_rows.get(row as usize).copied().unwrap_or(0),
                            })
                            .map(|cell| &cell.value),
                        Some(Value::Number(_))
                    ) =>
                {
                    text_x = x + (width_px - text_w - pad).max(pad);
                }
                _ => {}
            }
            let clip = [
                x as i32 + 1,
                y as i32 + 1,
                (x + width_px) as i32 - 1,
                (y + height_px) as i32 - 1,
            ];
            if look.wrap {
                self.painter.stamp_wrap(
                    &text,
                    size,
                    (x + pad) as i32,
                    (y + 2.0 * grid.scale) as i32,
                    clip,
                    look.color,
                    look.bold,
                    look.italic,
                    (width_px - pad * 2.0).max(8.0),
                    glyphs,
                );
            } else {
                self.painter.stamp(
                    &text,
                    size,
                    text_x as i32,
                    (y + 3.0 * grid.scale) as i32,
                    clip,
                    look.color,
                    look.bold,
                    look.italic,
                    glyphs,
                );
            }
        }
        let mut tab_x = 8.0 * grid.scale;
        let tab_y = height as f32 - grid.tab + 6.0 * grid.scale;
        for name in &names {
            self.painter.stamp(
                name,
                12.0 * grid.scale,
                tab_x as i32,
                tab_y as i32,
                [
                    0,
                    (height as f32 - grid.tab) as i32,
                    width as i32,
                    height as i32,
                ],
                0,
                false,
                false,
                glyphs,
            );
            tab_x += (name.chars().count() as f32 * 8.0 + 24.0) * grid.scale;
        }
        let bar_width = self.painter.width(&bar, 14.0 * grid.scale);
        (
            self.painter.width(&caret_text, 13.0 * grid.scale),
            bar_width,
        )
    }
}
