//! 把格子画到窗口缓冲上。选中格画边框和闪烁光标。文字光栅在 ink.rs。

use excel_model::CellRef;

use super::blit::{blend, cell_edges, fill, frame, span_frame};
use super::look::CellPaint;
use super::ribbon::paint_bar;
use super::tag::paint_tag;
use super::{Grid, Surface};

#[path = "pixels/ink.rs"]
mod ink;

pub(super) use ink::{measure, raster, raster_wrap};

#[derive(Clone, Copy)]
pub(super) struct Caret {
    pub x: i32,
    pub y: i32,
    pub height: i32,
}

#[allow(clippy::too_many_arguments)]
pub(super) fn present(
    surface: &mut Surface,
    width: u32,
    height: u32,
    grid: &Grid,
    origin: CellRef,
    rows: &[u32],
    cursor: CellRef,
    anchor: CellRef,
    point: Option<CellRef>,
    fill_to: Option<CellRef>,
    tag_open: Option<bool>,
    filter_on: bool,
    home: bool,
    glyphs: &[(i32, i32, u32)],
    caret_on: bool,
    cell_width: i32,
    bar_width: i32,
    paints: &[CellPaint],
) -> Caret {
    let _ = surface.surface.resize(
        width.try_into().unwrap_or(std::num::NonZeroU32::MIN),
        height.try_into().unwrap_or(std::num::NonZeroU32::MIN),
    );
    let mut buffer = match surface.surface.buffer_mut() {
        Ok(buffer) => buffer,
        Err(_) => {
            return Caret {
                x: 0,
                y: 0,
                height: 1,
            }
        }
    };
    let caret = paint_pixels(
        &mut buffer,
        width,
        height,
        grid,
        origin,
        rows,
        cursor,
        anchor,
        point,
        fill_to,
        tag_open,
        filter_on,
        home,
        glyphs,
        caret_on,
        cell_width,
        bar_width,
        paints,
    );
    let _ = buffer.present();
    caret
}

#[allow(clippy::too_many_arguments)]
fn paint_pixels(
    buffer: &mut [u32],
    width: u32,
    height: u32,
    grid: &Grid,
    origin: CellRef,
    rows: &[u32],
    cursor: CellRef,
    anchor: CellRef,
    point: Option<CellRef>,
    fill_to: Option<CellRef>,
    tag_open: Option<bool>,
    filter_on: bool,
    home: bool,
    glyphs: &[(i32, i32, u32)],
    caret_on: bool,
    cell_width: i32,
    bar_width: i32,
    paints: &[CellPaint],
) -> Caret {
    let stride = width as i32;
    let limit = height as i32;
    for pixel in buffer.iter_mut() {
        *pixel = 0x00F3F3F3;
    }
    paint_bar(buffer, stride, limit, grid, filter_on, home);
    let c0 = anchor.column.min(cursor.column);
    let c1 = anchor.column.max(cursor.column);
    let r0 = anchor.row.min(cursor.row);
    let r1 = anchor.row.max(cursor.row);
    let mut selected_cell = None;
    let mut pointed_cell = None;
    let mut handle_cell = None;
    let mut handle_size = (grid.cell_w, grid.cell_h);
    let handle_at = fill_to.unwrap_or(CellRef {
        column: c1,
        row: r1,
    });
    let row_count = if rows.is_empty() {
        grid.rows
    } else {
        rows.len().min(grid.rows as usize) as u32
    };
    for row in 0..row_count {
        let sheet_row = rows.get(row as usize).copied().unwrap_or(origin.row + row);
        for column in 0..grid.cols {
            let x = grid.col_x(column) as i32;
            let y = grid.row_y(row) as i32;
            let cell_w = grid.col_w(column);
            let cell_h = grid.row_h(row);
            if cell_w <= 0.0 || cell_h <= 0.0 {
                continue;
            }
            let at_col = grid.sheet_col(column);
            let selected = at_col == cursor.column && sheet_row == cursor.row;
            let in_range = at_col >= c0 && at_col <= c1 && sheet_row >= r0 && sheet_row <= r1;
            let paint = paints.get((row * grid.cols + column) as usize).copied();
            let fill_color = paint.map(|item| item.fill).unwrap_or(0);
            let color = if selected {
                0x00D6E6FA
            } else if in_range {
                0x00E3F2E6
            } else if fill_color != 0 {
                fill_color
            } else {
                0x00FFFFFF
            };
            fill(
                buffer,
                stride,
                limit,
                x,
                y,
                cell_w as i32 - 1,
                cell_h as i32 - 1,
                color,
            );
            if let Some(paint) = paint {
                cell_edges(
                    buffer,
                    stride,
                    limit,
                    x,
                    y,
                    cell_w as i32,
                    cell_h as i32,
                    paint.border,
                );
            }
            if selected {
                selected_cell = Some((x, y, cell_w as i32, cell_h as i32));
            }
            if at_col == handle_at.column && sheet_row == handle_at.row {
                handle_cell = Some((x, y));
                handle_size = (cell_w, cell_h);
            }
            let pointed =
                point.is_some_and(|at| at_col == at.column && sheet_row == at.row && !selected);
            if pointed {
                pointed_cell = Some((x, y, cell_w as i32, cell_h as i32));
            }
        }
    }
    if let Some(open) = tag_open {
        if let Some((x, y)) = handle_cell {
            paint_tag(
                buffer,
                stride,
                limit,
                grid,
                x,
                y,
                handle_size.0,
                handle_size.1,
                open,
            );
        }
    }
    for (x, y, color) in glyphs {
        blend(buffer, stride, limit, *x, *y, *color);
    }
    let bar_caret = bar_caret_at(grid, stride, bar_width);
    let cell_caret = selected_cell.map(|(x, y, w, h)| cell_caret_at(grid, x, y, w, h, cell_width));
    if let Some((x, y, w, h)) = selected_cell {
        frame(buffer, stride, limit, grid, x, y, w, h, 0x001A56DB);
    }
    if let Some((x, y, w, h)) = pointed_cell {
        frame(buffer, stride, limit, grid, x, y, w, h, 0x000B7A3A);
    }
    if let Some(to) = fill_to {
        span_frame(
            buffer,
            stride,
            limit,
            grid,
            origin,
            rows,
            CellRef {
                column: c0.min(to.column),
                row: r0.min(to.row),
            },
            CellRef {
                column: c1.max(to.column),
                row: r1.max(to.row),
            },
            0x006080C0,
        );
    } else if c0 != c1 || r0 != r1 {
        span_frame(
            buffer,
            stride,
            limit,
            grid,
            origin,
            rows,
            CellRef {
                column: c0,
                row: r0,
            },
            CellRef {
                column: c1,
                row: r1,
            },
            0x00107C41,
        );
    }
    if let Some((x, y)) = handle_cell {
        let knob = (6.0 * grid.scale).round().max(5.0) as i32;
        fill(
            buffer,
            stride,
            limit,
            x + handle_size.0 as i32 - 1 - knob / 2,
            y + handle_size.1 as i32 - 1 - knob / 2,
            knob,
            knob,
            0x001A56DB,
        );
    }
    if caret_on {
        let mark = grid.scale.max(1.0).round() as i32;
        fill(
            buffer,
            stride,
            limit,
            bar_caret.x,
            bar_caret.y,
            mark,
            bar_caret.height,
            0x00111111,
        );
        if let Some(caret) = cell_caret {
            fill(
                buffer,
                stride,
                limit,
                caret.x,
                caret.y,
                mark,
                caret.height,
                0x00111111,
            );
        }
    }
    cell_caret.unwrap_or(bar_caret)
}

fn cell_caret_at(grid: &Grid, x: i32, y: i32, w: i32, h: i32, text_width: i32) -> Caret {
    let pad = (4.0 * grid.scale) as i32;
    let top = (3.0 * grid.scale) as i32;
    let mut caret_x = x + pad + text_width;
    let limit = x + w - pad;
    if caret_x > limit {
        caret_x = limit;
    }
    Caret {
        x: caret_x,
        y: y + top,
        height: (h - top * 2).max(1),
    }
}

fn bar_caret_at(grid: &Grid, width: i32, text_width: i32) -> Caret {
    let pad = (8.0 * grid.scale) as i32;
    let mut caret_x = pad + text_width;
    let limit = width - pad;
    if caret_x > limit {
        caret_x = limit.max(0);
    }
    Caret {
        x: caret_x,
        y: grid.ribbon as i32 + pad,
        height: (18.0 * grid.scale).round().max(1.0) as i32,
    }
}

#[cfg(test)]
#[path = "pixels/check.rs"]
mod check;
