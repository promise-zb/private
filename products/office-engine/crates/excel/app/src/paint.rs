//! 画公式栏、表头、格子、光标和标签。文字用系统字体光栅，并按字符串缓存。

use std::cell::RefCell;
use std::collections::HashMap;
use std::sync::Arc;

use cosmic_text::{FontSystem, SwashCache};
use excel_calc::show;
use excel_model::{CellRef, Value};
use winit::dpi::{PhysicalPosition, PhysicalSize};
use winit::window::Window;

mod blit;
mod geom;
mod pixels;
mod ribbon;
mod tag;

pub(crate) use tag::{tag_box, TagBox};

use super::App;

pub(super) struct Surface {
    #[allow(dead_code)]
    pub(super) context: softbuffer::Context<Arc<Window>>,
    pub(super) surface: softbuffer::Surface<Arc<Window>, Arc<Window>>,
}

pub(super) struct Painter {
    fonts: FontSystem,
    swash: RefCell<SwashCache>,
    cache: HashMap<(String, u16), Vec<(i32, i32, u32)>>,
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
}

impl Painter {
    pub(super) fn new() -> Self {
        Self {
            fonts: FontSystem::new(),
            swash: RefCell::new(SwashCache::new()),
            cache: HashMap::new(),
        }
    }

    fn stamp(
        &mut self,
        text: &str,
        size: f32,
        x: i32,
        y: i32,
        clip: [i32; 4],
        out: &mut Vec<(i32, i32, u32)>,
    ) {
        if text.is_empty() {
            return;
        }
        let key = (text.to_string(), size.round().max(1.0) as u16);
        if !self.cache.contains_key(&key) {
            self.cache.insert(
                key.clone(),
                pixels::raster(&mut self.fonts, &self.swash, text, size),
            );
        }
        let Some(ink) = self.cache.get(&key) else {
            return;
        };
        for (px, py, color) in ink {
            let px = x + px;
            let py = y + py;
            if px >= clip[0] && py >= clip[1] && px < clip[2] && py < clip[3] {
                out.push((px, py, *color));
            }
        }
    }

    pub(super) fn width(&mut self, text: &str, size: f32) -> i32 {
        pixels::measure(&mut self.fonts, text, size)
    }
}

impl App {
    pub(super) fn reveal(&mut self) {
        let Some(window) = self.window.clone() else {
            return;
        };
        let size = window.inner_size();
        let grid = self.grid(size.width, size.height);
        if self.cursor.column < self.origin.column {
            self.origin.column = self.cursor.column;
        } else if self.cursor.column >= self.origin.column + grid.cols {
            self.origin.column = self.cursor.column + 1 - grid.cols;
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
        let sheet_rows = self.window_rows(self.origin.row, grid.rows);
        self.draw_ribbon(&grid, size.width as i32, &mut glyphs);
        self.draw_tag(&mut glyphs);
        let (cell_width, bar_width) =
            self.draw_grid(&grid, size.width, size.height, &sheet_rows, &mut glyphs);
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
                self.point,
                self.fill_to,
                self.fill_job.as_ref().map(|job| job.open),
                self.filter_on,
                self.embedded,
                &glyphs,
                self.caret_on,
                cell_width,
                bar_width,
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
        let editing = self.editing.clone();
        let preedit = self.preedit.clone();
        let cursor = self.cursor;
        let origin = self.origin;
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
            .map(|cell| show(&cell.value))
            .unwrap_or_default();
        let (head, tail) = if let Some(text) = &editing {
            let at = if self.revising {
                self.caret.min(text.chars().count())
            } else {
                text.chars().count()
            };
            let mut chars = text.chars();
            let head: String = chars.by_ref().take(at).collect();
            (head, chars.collect())
        } else {
            (current.clone(), String::new())
        };
        let cursor_text = if editing.is_none() && !preedit.is_empty() {
            preedit.clone()
        } else {
            format!("{head}{preedit}{tail}")
        };
        let caret_text = if editing.is_none() && !preedit.is_empty() {
            preedit.clone()
        } else {
            format!("{head}{preedit}")
        };
        let names: Vec<String> = (0..self.book.sheet_count())
            .map(|index| self.book.sheet(index).name.clone())
            .collect();
        let mut labels = Vec::new();
        for (row, sheet_row) in sheet_rows.iter().copied().enumerate() {
            let row = row as u32;
            for column in 0..grid.cols {
                let cell_at = CellRef {
                    column: origin.column + column,
                    row: sheet_row,
                };
                let text = if cell_at == cursor {
                    cursor_text.clone()
                } else {
                    self.book
                        .sheet(sheet_index)
                        .cell(cell_at)
                        .map(display_cell)
                        .unwrap_or_default()
                };
                labels.push((column, row, text));
            }
        }
        let bar = if let Some(text) = self.query_bar() {
            text
        } else if editing.is_some() || !preedit.is_empty() {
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
            glyphs,
        );
        for column in 0..grid.cols {
            let at = origin.column + column;
            let mut label = CellRef { column: at, row: 0 }
                .to_a1()
                .trim_end_matches('1')
                .to_string();
            if self.filter_on {
                label.push('▾');
            }
            let x = grid.header_w + column as f32 * grid.cell_w;
            self.painter.stamp(
                &label,
                12.0 * grid.scale,
                (x + 6.0 * grid.scale) as i32,
                (grid.formula + 4.0 * grid.scale) as i32,
                [
                    x as i32,
                    grid.formula as i32,
                    (x + grid.cell_w) as i32,
                    (grid.formula + grid.header_h) as i32,
                ],
                glyphs,
            );
        }
        for (row, sheet_row) in sheet_rows.iter().copied().enumerate() {
            let row = row as u32;
            let at = sheet_row;
            let y = grid.formula + grid.header_h + row as f32 * grid.cell_h;
            self.painter.stamp(
                &(at + 1).to_string(),
                12.0 * grid.scale,
                (6.0 * grid.scale) as i32,
                (y + 3.0 * grid.scale) as i32,
                [0, y as i32, grid.header_w as i32, (y + grid.cell_h) as i32],
                glyphs,
            );
        }
        for (column, row, text) in labels {
            let x = grid.header_w + column as f32 * grid.cell_w;
            let y = grid.formula + grid.header_h + row as f32 * grid.cell_h;
            self.painter.stamp(
                &text,
                13.0 * grid.scale,
                (x + 4.0 * grid.scale) as i32,
                (y + 3.0 * grid.scale) as i32,
                [
                    x as i32 + 1,
                    y as i32 + 1,
                    (x + grid.cell_w) as i32 - 1,
                    (y + grid.cell_h) as i32 - 1,
                ],
                glyphs,
            );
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
                glyphs,
            );
            tab_x += (name.chars().count() as f32 * 8.0 + 24.0) * grid.scale;
        }
        self.painter.stamp(
            "+",
            14.0 * grid.scale,
            tab_x as i32,
            tab_y as i32,
            [
                0,
                (height as f32 - grid.tab) as i32,
                width as i32,
                height as i32,
            ],
            glyphs,
        );
        let bar_width = if self.query.is_some() {
            self.painter.width(&bar, 14.0 * grid.scale)
        } else if editing.is_some() {
            let prefix = format!("{}  {caret_text}", cursor.to_a1());
            self.painter.width(&prefix, 14.0 * grid.scale)
        } else {
            self.painter.width(&bar, 14.0 * grid.scale)
        };
        (
            self.painter.width(&caret_text, 13.0 * grid.scale),
            bar_width,
        )
    }
}

fn display_cell(cell: &excel_model::Cell) -> String {
    if cell.value == Value::Empty && cell.formula.is_some() {
        cell.formula.clone().unwrap_or_default()
    } else {
        show(&cell.value)
    }
}
