//! 开始页上的文字光栅。

use std::cell::RefCell;
use std::collections::HashMap;

use cosmic_text::{Attrs, Buffer, Color, Family, FontSystem, Metrics, Shaping, SwashCache, Wrap};

type GlyphCache = HashMap<(String, u16), Vec<(i32, i32, u32)>>;

pub(super) struct Ink {
    fonts: FontSystem,
    swash: RefCell<SwashCache>,
    cache: GlyphCache,
}

impl Ink {
    pub(super) fn new() -> Self {
        Self {
            fonts: FontSystem::new(),
            swash: RefCell::new(SwashCache::new()),
            cache: HashMap::new(),
        }
    }

    pub(super) fn collect(
        &mut self,
        out: &mut Vec<(i32, i32, u32)>,
        text: &str,
        size: f32,
        x: i32,
        y: i32,
        color: u32,
    ) {
        if text.is_empty() {
            return;
        }
        let key = (format!("{color:06x}:{text}"), size.round().max(1.0) as u16);
        if !self.cache.contains_key(&key) {
            let pixels = self.raster(text, size, color);
            self.cache.insert(key.clone(), pixels);
        }
        let Some(ink) = self.cache.get(&key) else {
            return;
        };
        for (px, py, pixel) in ink {
            out.push((x + px, y + py, *pixel));
        }
    }

    fn raster(&mut self, text: &str, size: f32, color: u32) -> Vec<(i32, i32, u32)> {
        let size = size.max(1.0);
        let metrics = Metrics::new(size, size * 1.3);
        let mut buffer = Buffer::new_empty(metrics);
        buffer.set_size(None, None);
        buffer.set_wrap(Wrap::None);
        let attrs = Attrs::new()
            .family(Family::Name("PingFang SC"))
            .metrics(metrics);
        buffer.set_text(text, &attrs, Shaping::Advanced, None);
        buffer.shape_until_scroll(&mut self.fonts, false);
        let mut pixels = Vec::new();
        for run in buffer.layout_runs() {
            let baseline = run.line_y - run.line_top;
            for glyph in run.glyphs {
                let physical = glyph.physical((0.0, baseline), 1.0);
                self.swash.borrow_mut().with_pixels(
                    &mut self.fonts,
                    physical.cache_key,
                    Color::rgb(
                        ((color >> 16) & 255) as u8,
                        ((color >> 8) & 255) as u8,
                        (color & 255) as u8,
                    ),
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
    if w <= 0 || h <= 0 {
        return;
    }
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
