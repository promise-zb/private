//! 把格子文字光栅后贴到字形列表上。单行结果按字符串缓存。

use std::cell::RefCell;
use std::collections::HashMap;

use cosmic_text::{FontSystem, SwashCache};

use super::pixels;
use super::Painter;

impl Painter {
    pub(crate) fn new() -> Self {
        Self {
            fonts: FontSystem::new(),
            swash: RefCell::new(SwashCache::new()),
            cache: HashMap::new(),
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub(crate) fn stamp(
        &mut self,
        text: &str,
        size: f32,
        x: i32,
        y: i32,
        clip: [i32; 4],
        color: u32,
        bold: bool,
        italic: bool,
        out: &mut Vec<(i32, i32, u32)>,
    ) {
        if text.is_empty() {
            return;
        }
        let key = (
            text.to_string(),
            size.round().max(1.0) as u16,
            color,
            bold,
            italic,
        );
        if !self.cache.contains_key(&key) {
            self.cache.insert(
                key.clone(),
                pixels::raster(
                    &mut self.fonts,
                    &self.swash,
                    text,
                    size,
                    color,
                    bold,
                    italic,
                ),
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

    pub(crate) fn width(&mut self, text: &str, size: f32) -> i32 {
        pixels::measure(&mut self.fonts, text, size)
    }

    #[allow(clippy::too_many_arguments)]
    pub(crate) fn stamp_wrap(
        &mut self,
        text: &str,
        size: f32,
        x: i32,
        y: i32,
        clip: [i32; 4],
        color: u32,
        bold: bool,
        italic: bool,
        width: f32,
        out: &mut Vec<(i32, i32, u32)>,
    ) {
        if text.is_empty() {
            return;
        }
        let ink = pixels::raster_wrap(
            &mut self.fonts,
            &self.swash,
            text,
            size,
            color,
            bold,
            italic,
            width,
        );
        for (px, py, color) in ink {
            let px = x + px;
            let py = y + py;
            if px >= clip[0] && py >= clip[1] && px < clip[2] && py < clip[3] {
                out.push((px, py, color));
            }
        }
    }
}
