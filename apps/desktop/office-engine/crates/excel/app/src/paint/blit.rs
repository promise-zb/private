//! 把纯色块、边框和带透明度的字形像素写进窗口缓冲。

use excel_model::CellRef;

use super::Grid;

#[allow(clippy::too_many_arguments)]
pub(super) fn span_frame(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    grid: &Grid,
    origin: CellRef,
    rows: &[u32],
    from: CellRef,
    to: CellRef,
    color: u32,
) {
    let column0 = from.column.min(to.column);
    let column1 = from.column.max(to.column);
    let row0 = from.row.min(to.row);
    let row1 = from.row.max(to.row);
    let slot0 = grid
        .columns
        .iter()
        .position(|column| *column == column0)
        .unwrap_or(column0.saturating_sub(origin.column) as usize) as u32;
    let slot1 = grid
        .columns
        .iter()
        .position(|column| *column == column1)
        .unwrap_or(column1.saturating_sub(origin.column) as usize) as u32;
    let x = grid.col_x(slot0) as i32;
    let mut w = 0.0;
    for slot in slot0..=slot1.min(grid.cols.saturating_sub(1)) {
        w += grid.col_w(slot);
    }
    let start = rows.iter().position(|row| *row == row0).unwrap_or(0) as u32;
    let end = rows
        .iter()
        .position(|row| *row == row1)
        .unwrap_or(start as usize) as u32;
    let y = grid.row_y(start) as i32;
    let mut h = 0.0;
    for slot in start..=end.min(grid.rows.saturating_sub(1)) {
        h += grid.row_h(slot);
    }
    stroke(
        buffer,
        stride,
        height,
        x,
        y,
        w as i32,
        h as i32,
        grid.scale.round().max(1.0) as i32,
        color,
    );
}

#[allow(clippy::too_many_arguments)]
pub(super) fn frame(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    grid: &Grid,
    x: i32,
    y: i32,
    w: i32,
    h: i32,
    color: u32,
) {
    let thickness = (2.0 * grid.scale).round().max(1.0) as i32;
    stroke(buffer, stride, height, x, y, w, h, thickness, color);
}

#[allow(clippy::too_many_arguments)]
pub(super) fn cell_edges(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    x: i32,
    y: i32,
    w: i32,
    h: i32,
    border: [Option<u32>; 4],
) {
    if let Some(color) = border[0] {
        fill(buffer, stride, height, x, y, 1, h, color);
    }
    if let Some(color) = border[1] {
        fill(buffer, stride, height, x + w - 1, y, 1, h, color);
    }
    if let Some(color) = border[2] {
        fill(buffer, stride, height, x, y, w, 1, color);
    }
    if let Some(color) = border[3] {
        fill(buffer, stride, height, x, y + h - 1, w, 1, color);
    }
}

#[allow(clippy::too_many_arguments)]
fn stroke(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    x: i32,
    y: i32,
    w: i32,
    h: i32,
    thickness: i32,
    color: u32,
) {
    fill(buffer, stride, height, x, y, w, thickness, color);
    fill(
        buffer,
        stride,
        height,
        x,
        y + h - thickness,
        w,
        thickness,
        color,
    );
    fill(buffer, stride, height, x, y, thickness, h, color);
    fill(
        buffer,
        stride,
        height,
        x + w - thickness,
        y,
        thickness,
        h,
        color,
    );
}

#[allow(clippy::too_many_arguments)]
pub(super) fn fill(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    x: i32,
    y: i32,
    w: i32,
    h: i32,
    color: u32,
) {
    let x1 = (x + w).min(stride);
    let y1 = (y + h).min(height);
    for row in y.max(0)..y1.max(0) {
        let start = (row * stride + x.max(0)) as usize;
        let end = (row * stride + x1.max(0)) as usize;
        if let Some(span) = buffer.get_mut(start..end) {
            span.fill(color);
        }
    }
}

pub(super) fn blend(buffer: &mut [u32], stride: i32, height: i32, x: i32, y: i32, color: u32) {
    if x < 0 || y < 0 || x >= stride || y >= height {
        return;
    }
    let Some(pixel) = buffer.get_mut((y * stride + x) as usize) else {
        return;
    };
    let alpha = (color >> 24) & 255;
    if alpha == 0 {
        return;
    }
    if alpha == 255 {
        *pixel = color & 0x00FF_FFFF;
        return;
    }
    let mix = |source: u32, dest: u32| (source * alpha + dest * (255 - alpha)) / 255;
    let red = mix((color >> 16) & 255, (*pixel >> 16) & 255);
    let green = mix((color >> 8) & 255, (*pixel >> 8) & 255);
    let blue = mix(color & 255, *pixel & 255);
    *pixel = (red << 16) | (green << 8) | blue;
}
