//! 填充结束后的小按钮：在序列和复制之间切换。

use super::blit::fill;
use super::Grid;

struct TagBox {
    x: f32,
    y: f32,
    size: f32,
    row: f32,
    menu: f32,
}

fn tag_box(scale: f32, right: f32, bottom: f32) -> TagBox {
    let size = (18.0 * scale).max(14.0);
    TagBox {
        x: right + 4.0 * scale,
        y: bottom - size,
        size,
        row: (22.0 * scale).max(18.0),
        menu: (108.0 * scale).max(96.0),
    }
}

#[allow(clippy::too_many_arguments)]
pub(super) fn paint_tag(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    grid: &Grid,
    x: i32,
    y: i32,
    cell_w: f32,
    cell_h: f32,
    open: bool,
) {
    let right = x as f32 + cell_w;
    let bottom = y as f32 + cell_h;
    let tag = tag_box(grid.scale, right, bottom);
    let edge = grid.scale.round().max(1.0) as i32;
    fill(
        buffer,
        stride,
        height,
        tag.x as i32,
        tag.y as i32,
        tag.size as i32,
        tag.size as i32,
        0x001A56DB,
    );
    fill(
        buffer,
        stride,
        height,
        tag.x as i32 + edge,
        tag.y as i32 + edge,
        (tag.size as i32 - edge * 2).max(1),
        (tag.size as i32 - edge * 2).max(1),
        0x00FFFFFF,
    );
    if !open {
        return;
    }
    fill(
        buffer,
        stride,
        height,
        tag.x as i32,
        (tag.y + tag.size) as i32,
        tag.menu as i32,
        (tag.row * 2.0) as i32,
        0x00FFFFFF,
    );
}
