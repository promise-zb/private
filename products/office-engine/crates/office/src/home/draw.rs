//! 开始页的底色、按钮和最近文档。

use super::super::ink;
use super::Action;
use super::Home;

impl Home {
    pub(super) fn paint(&mut self) {
        let Some(window) = self.window.clone() else {
            return;
        };
        let size = window.inner_size();
        let scale = self.scale();
        let rows = self.rows();
        let note = self.note.clone();
        let mut glyphs = Vec::new();
        self.ink.collect(
            &mut glyphs,
            "Office",
            22.0 * scale,
            (28.0 * scale) as i32,
            (28.0 * scale) as i32,
            0x001A1A1A,
        );
        self.ink.collect(
            &mut glyphs,
            "最近",
            16.0 * scale,
            (280.0 * scale) as i32,
            (36.0 * scale) as i32,
            0x001A1A1A,
        );
        if !note.is_empty() {
            self.ink.collect(
                &mut glyphs,
                &note,
                13.0 * scale,
                (280.0 * scale) as i32,
                (64.0 * scale) as i32,
                0x00A33B3B,
            );
        }
        let mut listed = false;
        for row in &rows {
            let color = if matches!(row.action, Action::Blank(_)) {
                0x00FFFFFF
            } else {
                0x001A1A1A
            };
            let inset = if row.badge.is_empty() { 12.0 } else { 44.0 };
            self.ink.collect(
                &mut glyphs,
                &row.label,
                14.0 * scale,
                row.x as i32 + (inset * scale) as i32,
                row.y as i32 + (8.0 * scale) as i32,
                color,
            );
            if !row.detail.is_empty() {
                self.ink.collect(
                    &mut glyphs,
                    &row.detail,
                    12.0 * scale,
                    row.x as i32 + (inset * scale) as i32,
                    row.y as i32 + (26.0 * scale) as i32,
                    0x00666666,
                );
            }
            if !row.badge.is_empty() {
                listed = true;
                self.ink.collect(
                    &mut glyphs,
                    row.badge,
                    12.0 * scale,
                    row.x as i32 + (10.0 * scale) as i32,
                    row.y as i32 + (14.0 * scale) as i32,
                    0x00FFFFFF,
                );
            }
        }
        if !listed {
            self.ink.collect(
                &mut glyphs,
                "还没有打开过文档",
                14.0 * scale,
                (280.0 * scale) as i32,
                (100.0 * scale) as i32,
                0x00666666,
            );
        }
        let Some(surface) = self.surface.as_mut() else {
            return;
        };
        let _ = surface.surface.resize(
            size.width.try_into().unwrap_or(std::num::NonZeroU32::MIN),
            size.height.try_into().unwrap_or(std::num::NonZeroU32::MIN),
        );
        let mut buffer = match surface.surface.buffer_mut() {
            Ok(buffer) => buffer,
            Err(_) => return,
        };
        let stride = size.width as i32;
        let height = size.height as i32;
        buffer.fill(0x00F3F3F3);
        ink::fill(
            &mut buffer,
            stride,
            height,
            0,
            0,
            (248.0 * scale) as i32,
            height,
            0x00FFFFFF,
        );
        for (index, row) in rows.iter().enumerate() {
            if !row.badge.is_empty() {
                if self.hot == Some(index) {
                    ink::fill(
                        &mut buffer,
                        stride,
                        height,
                        row.x as i32,
                        row.y as i32,
                        row.w as i32,
                        row.h as i32,
                        0x00E8F0FE,
                    );
                }
                ink::fill(
                    &mut buffer,
                    stride,
                    height,
                    row.x as i32 + (8.0 * scale) as i32,
                    row.y as i32 + (10.0 * scale) as i32,
                    (24.0 * scale) as i32,
                    (24.0 * scale) as i32,
                    row.badge_color,
                );
                continue;
            }
            if row.x >= 200.0 * scale {
                continue;
            }
            let color = if matches!(row.action, Action::Blank(_)) {
                0x001A56DB
            } else {
                0x00E7EEF8
            };
            ink::fill(
                &mut buffer,
                stride,
                height,
                row.x as i32,
                row.y as i32,
                row.w as i32,
                row.h as i32,
                color,
            );
        }
        for (x, y, color) in glyphs {
            ink::blend(&mut buffer, stride, height, x, y, color);
        }
        let _ = buffer.present();
    }
}
