//! 把纯色块、边框和带透明度的字形像素写进窗口缓冲。

use excel_model::CellRef;

use super::Grid;

pub(super) fn span_frame(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    grid: &Grid,
    origin: CellRef,
    from: CellRef,
    to: CellRef,
    color: u32,
) {
    let column0 = from.column.min(to.column);
    let column1 = from.column.max(to.column);
    let row0 = from.row.min(to.row);
    let row1 = from.row.max(to.row);
    let x = (grid.header_w + (column0 as i32 - origin.column as i32) as f32 * grid.cell_w) as i32;
    let y = (grid.formula + grid.header_h + (row0 as i32 - origin.row as i32) as f32 * grid.cell_h)
        as i32;
    let w = ((column1 - column0 + 1) as f32 * grid.cell_w) as i32;
    let h = ((row1 - row0 + 1) as f32 * grid.cell_h) as i32;
    stroke(
        buffer,
        stride,
        height,
        x,
        y,
        w,
        h,
        grid.scale.round().max(1.0) as i32,
        color,
    );
}

pub(super) fn frame(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    grid: &Grid,
    x: i32,
    y: i32,
    color: u32,
) {
    let thickness = (2.0 * grid.scale).round().max(1.0) as i32;
    stroke(
        buffer,
        stride,
        height,
        x,
        y,
        grid.cell_w as i32,
        grid.cell_h as i32,
        thickness,
        color,
    );
}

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
