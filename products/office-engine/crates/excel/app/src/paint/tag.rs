//! 填充结束后的小按钮：在序列和复制之间切换。

use super::super::App;
use super::blit::fill;
use super::Grid;

pub(crate) struct TagBox {
    pub x: f32,
    pub y: f32,
    pub size: f32,
    pub row: f32,
    pub menu: f32,
}

pub(crate) fn tag_box(scale: f32, right: f32, bottom: f32) -> TagBox {
    let size = (18.0 * scale).max(14.0);
    TagBox {
        x: right + 4.0 * scale,
        y: bottom - size,
        size,
        row: (22.0 * scale).max(18.0),
        menu: (108.0 * scale).max(96.0),
    }
}

pub(super) fn paint_tag(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    grid: &Grid,
    x: i32,
    y: i32,
    open: bool,
) {
    let right = x as f32 + grid.cell_w;
    let bottom = y as f32 + grid.cell_h;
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

impl App {
    pub(super) fn draw_tag(&mut self, glyphs: &mut Vec<(i32, i32, u32)>) {
        let Some(job) = self.fill_job.clone() else {
            return;
        };
        let Some(tag) = self.tag_at() else {
            return;
        };
        let scale = self.scale().max(1.0);
        self.painter.stamp(
            "序",
            12.0 * scale,
            tag.x as i32 + (3.0 * scale) as i32,
            tag.y as i32 + (1.0 * scale) as i32,
            [
                tag.x as i32,
                tag.y as i32,
                (tag.x + tag.size) as i32,
                (tag.y + tag.size) as i32,
            ],
            glyphs,
        );
        if !job.open {
            return;
        }
        for (index, label) in ["填充序列", "复制单元格"].into_iter().enumerate() {
            let y = tag.y + tag.size + index as f32 * tag.row;
            self.painter.stamp(
                label,
                12.0 * scale,
                tag.x as i32 + (6.0 * scale) as i32,
                y as i32 + (3.0 * scale) as i32,
                [
                    tag.x as i32,
                    y as i32,
                    (tag.x + tag.menu) as i32,
                    (y + tag.row) as i32,
                ],
                glyphs,
            );
        }
    }
}
