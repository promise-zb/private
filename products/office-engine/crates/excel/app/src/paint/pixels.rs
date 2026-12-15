//! 把一行文字光栅成像素，再画到窗口缓冲上。选中格画边框和闪烁光标。

use std::cell::RefCell;

use cosmic_text::{Attrs, Buffer, Color, Family, FontSystem, Metrics, Shaping, SwashCache, Wrap};
use excel_model::CellRef;

use super::blit::{blend, fill, frame, span_frame};
use super::ribbon::paint_bar;
use super::tag::paint_tag;
use super::{Grid, Surface};

#[derive(Clone, Copy)]
pub(super) struct Caret {
    pub x: i32,
    pub y: i32,
    pub height: i32,
}

pub(super) fn measure(fonts: &mut FontSystem, text: &str, size: f32) -> i32 {
    if text.is_empty() {
        return 0;
    }
    let buffer = shape(fonts, text, size);
    let mut width = 0.0_f32;
    for run in buffer.layout_runs() {
        width = width.max(run.line_w);
    }
    width.round() as i32
}

pub(super) fn raster(
    fonts: &mut FontSystem,
    swash: &RefCell<SwashCache>,
    text: &str,
    size: f32,
) -> Vec<(i32, i32, u32)> {
    let buffer = shape(fonts, text, size);
    let mut pixels = Vec::new();
    for run in buffer.layout_runs() {
        let baseline = run.line_y - run.line_top;
        for glyph in run.glyphs {
            let (red, green, blue) = glyph
                .color_opt
                .map(|color| (color.r(), color.g(), color.b()))
                .unwrap_or((0, 0, 0));
            let physical = glyph.physical((0.0, baseline), 1.0);
            swash.borrow_mut().with_pixels(
                fonts,
                physical.cache_key,
                Color::rgb(red, green, blue),
                |dx, dy, color| {
                    if color.a() == 0 {
                        return;
                    }
                    pixels.push((
                        physical.x + dx,
                        physical.y + dy,
                        ((color.a() as u32) << 24)
                            | ((color.r() as u32) << 16)
                            | ((color.g() as u32) << 8)
                            | color.b() as u32,
                    ));
                },
            );
        }
    }
    pixels
}

fn shape(fonts: &mut FontSystem, text: &str, size: f32) -> Buffer {
    let size = size.max(1.0);
    let metrics = Metrics::new(size, size * 1.3);
    let mut buffer = Buffer::new_empty(metrics);
    buffer.set_size(None, None);
    buffer.set_wrap(Wrap::None);
    let attrs = Attrs::new()
        .family(Family::Name("PingFang SC"))
        .metrics(metrics);
    buffer.set_text(text, &attrs, Shaping::Advanced, None);
    buffer.shape_until_scroll(fonts, false);
    buffer
}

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
    );
    let _ = buffer.present();
    caret
}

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
            let x = (grid.header_w + column as f32 * grid.cell_w) as i32;
            let y = (grid.formula + grid.header_h + row as f32 * grid.cell_h) as i32;
            let at_col = origin.column + column;
            let selected = at_col == cursor.column && sheet_row == cursor.row;
            let in_range = at_col >= c0 && at_col <= c1 && sheet_row >= r0 && sheet_row <= r1;
            let color = if selected {
                0x00D6E6FA
            } else if in_range {
                0x00E3F2E6
            } else {
                0x00FFFFFF
            };
            fill(
                buffer,
                stride,
                limit,
                x,
                y,
                grid.cell_w as i32 - 1,
                grid.cell_h as i32 - 1,
                color,
            );
            if selected {
                selected_cell = Some((x, y));
            }
            if at_col == handle_at.column && sheet_row == handle_at.row {
                handle_cell = Some((x, y));
            }
            let pointed =
                point.is_some_and(|at| at_col == at.column && sheet_row == at.row && !selected);
            if pointed {
                pointed_cell = Some((x, y));
            }
        }
    }
    if let Some(open) = tag_open {
        if let Some((x, y)) = handle_cell {
            paint_tag(buffer, stride, limit, grid, x, y, open);
        }
    }
    for (x, y, color) in glyphs {
        blend(buffer, stride, limit, *x, *y, *color);
    }
    let bar_caret = bar_caret_at(grid, stride, bar_width);
    let cell_caret = selected_cell.map(|(x, y)| cell_caret_at(grid, x, y, cell_width));
    if let Some((x, y)) = selected_cell {
        frame(buffer, stride, limit, grid, x, y, 0x001A56DB);
    }
    if let Some((x, y)) = pointed_cell {
        frame(buffer, stride, limit, grid, x, y, 0x000B7A3A);
    }
    if let Some(to) = fill_to {
        span_frame(
            buffer,
            stride,
            limit,
            grid,
            origin,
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
            x + grid.cell_w as i32 - 1 - knob / 2,
            y + grid.cell_h as i32 - 1 - knob / 2,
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

fn cell_caret_at(grid: &Grid, x: i32, y: i32, text_width: i32) -> Caret {
    let pad = (4.0 * grid.scale) as i32;
    let top = (3.0 * grid.scale) as i32;
    let mut caret_x = x + pad + text_width;
    let limit = x + grid.cell_w as i32 - pad;
    if caret_x > limit {
        caret_x = limit;
    }
    Caret {
        x: caret_x,
        y: y + top,
        height: (grid.cell_h as i32 - top * 2).max(1),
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
mod tests {
    use excel_model::CellRef;

    use super::super::Grid;
    use super::paint_pixels;

    fn grid() -> Grid {
        Grid {
            ribbon: 0.0,
            formula: 36.0,
            header_h: 22.0,
            header_w: 52.0,
            cell_w: 104.0,
            cell_h: 22.0,
            tab: 30.0,
            cols: 3,
            rows: 2,
            scale: 1.0,
        }
    }

    fn pixel(buffer: &[u32], width: u32, x: i32, y: i32) -> u32 {
        buffer[(y as u32 * width + x as u32) as usize]
    }

    #[test]
    fn active_cell_shows_border_and_caret() {
        let grid = grid();
        let width = 400;
        let height = 160;
        let cursor = CellRef { column: 0, row: 0 };
        let mut on = vec![0; width as usize * height as usize];
        let caret = paint_pixels(
            &mut on,
            width,
            height,
            &grid,
            cursor,
            &[],
            cursor,
            cursor,
            None,
            None,
            None,
            false,
            false,
            &[],
            true,
            10,
            24,
        );
        assert_eq!(caret.x, 52 + 4 + 10);
        assert_eq!(caret.y, 36 + 22 + 3);
        assert_eq!(pixel(&on, width, caret.x, caret.y), 0x0011_1111);
        assert_eq!(pixel(&on, width, 52, 58), 0x001A_56DB);
        assert_eq!(pixel(&on, width, 8 + 24, 8), 0x0011_1111);
    }
}
