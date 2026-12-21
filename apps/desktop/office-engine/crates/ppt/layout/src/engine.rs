//! 文本框按宽屏 EMU 换成像素，并用系统字体换行。字形光栅一次，绘制时只贴像素。

use std::cell::RefCell;

use cosmic_text::{
    Align as TextAlign, Attrs, Buffer, Color, Family, FontSystem, Metrics, Shaping, SwashCache,
    Weight, Wrap,
};
use ppt_model::{Align, Deck, Shape, TextStyle};

pub struct SlideEngine {
    fonts: FontSystem,
    swash: RefCell<SwashCache>,
    cached: Option<(usize, u32, u64, SlideFrame)>,
}

#[derive(Clone)]
pub struct SlideFrame {
    pub width: f32,
    pub height: f32,
    pub shapes: Vec<SlideShape>,
    pub background: u32,
}

#[derive(Clone)]
pub struct SlideShape {
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
    pub ink: Vec<(i32, i32, u32)>,
    pub fill: u32,
    pub line: u32,
    pub lined: bool,
}

impl SlideEngine {
    pub fn new() -> Self {
        Self {
            fonts: FontSystem::new(),
            swash: RefCell::new(SwashCache::new()),
            cached: None,
        }
    }

    pub fn layout(&mut self, deck: &Deck, index: usize, scale: f32) -> SlideFrame {
        let scale = if scale.is_finite() && scale > 0.0 {
            scale
        } else {
            1.0
        };
        let stamp = slide_stamp(deck, index);
        let scale_bits = scale.to_bits();
        if let Some((cached_index, cached_scale, cached_stamp, frame)) = &self.cached {
            if *cached_index == index && *cached_scale == scale_bits && *cached_stamp == stamp {
                return frame.clone();
            }
        }
        let frame = self.layout_slide(deck, index, scale);
        self.cached = Some((index, scale_bits, stamp, frame.clone()));
        frame
    }

    fn layout_slide(&mut self, deck: &Deck, index: usize, scale: f32) -> SlideFrame {
        let mut shapes = Vec::new();
        let mut background = 0x00FFFFFF;
        if let Some(slide) = (index < deck.slide_count()).then(|| deck.slide(index)) {
            if slide.background != 0 {
                background = slide.background;
            }
            for shape in slide.shapes() {
                match shape {
                    Shape::TextBox { place, text, style } => {
                        let x = emu_to_px(place.x, scale);
                        let y = emu_to_px(place.y, scale);
                        let width = emu_to_px(place.width, scale).max(8.0);
                        let height = emu_to_px(place.height, scale).max(8.0);
                        let lines = wrap_text(&mut self.fonts, text, width, height, *style, scale);
                        shapes.push(SlideShape {
                            x,
                            y,
                            width,
                            height,
                            ink: bake(&mut self.fonts, &self.swash, &lines),
                            fill: style.fill,
                            line: style.line,
                            lined: style.lined,
                        });
                    }
                    Shape::Picture { place, bytes } => {
                        let x = emu_to_px(place.x, scale);
                        let y = emu_to_px(place.y, scale);
                        let width = emu_to_px(place.width, scale).max(8.0);
                        let height = emu_to_px(place.height, scale).max(8.0);
                        shapes.push(SlideShape {
                            x,
                            y,
                            width,
                            height,
                            ink: crate::pic::raster(bytes, width, height),
                            fill: 0,
                            line: 0,
                            lined: false,
                        });
                    }
                }
            }
        }
        SlideFrame {
            width: emu_to_px(deck.width_emu, scale),
            height: emu_to_px(deck.height_emu, scale),
            shapes,
            background,
        }
    }

    pub fn label(&mut self, text: &str, size: f32) -> Vec<(i32, i32, u32)> {
        let size = size.max(1.0);
        let metrics = Metrics::new(size, size * 1.3);
        let attrs = Attrs::new()
            .family(Family::Name("PingFang SC"))
            .metrics(metrics);
        let mut buffer = Buffer::new_empty(metrics);
        buffer.set_size(None, None);
        buffer.set_wrap(Wrap::None);
        buffer.set_text(text, &attrs, Shaping::Advanced, None);
        buffer.shape_until_scroll(&mut self.fonts, false);
        let mut lines = Vec::new();
        for run in buffer.layout_runs() {
            lines.push(LineInk {
                baseline: (run.line_y - run.line_top).max(0.0),
                glyphs: run.glyphs.to_vec(),
            });
        }
        bake(&mut self.fonts, &self.swash, &lines)
    }
}

impl Default for SlideEngine {
    fn default() -> Self {
        Self::new()
    }
}

struct LineInk {
    baseline: f32,
    glyphs: Vec<cosmic_text::LayoutGlyph>,
}

fn wrap_text(
    fonts: &mut FontSystem,
    text: &str,
    width: f32,
    height: f32,
    style: TextStyle,
    scale: f32,
) -> Vec<LineInk> {
    let points = f32::from(style.half_points.max(1)) * 0.5;
    let size = (points * (96.0 / 72.0) * scale).max(1.0);
    let metrics = Metrics::new(size, (size * 1.35).max(1.0));
    let attrs = Attrs::new()
        .family(Family::Name("PingFang SC"))
        .weight(if style.bold {
            Weight::BOLD
        } else {
            Weight::NORMAL
        })
        .style(if style.italic {
            cosmic_text::Style::Italic
        } else {
            cosmic_text::Style::Normal
        })
        .color(cosmic_text::Color::rgb(
            ((style.color >> 16) & 255) as u8,
            ((style.color >> 8) & 255) as u8,
            (style.color & 255) as u8,
        ))
        .metrics(metrics);
    let align = Some(match style.align {
        Align::Start => TextAlign::Left,
        Align::Center => TextAlign::Center,
        Align::End => TextAlign::Right,
        Align::Justify => TextAlign::Justified,
    });
    let mut lines = Vec::new();
    let mut top = 0.0;
    for paragraph in text.split('\n') {
        if top >= height {
            break;
        }
        if paragraph.is_empty() {
            top += metrics.line_height;
            continue;
        }
        let mut buffer = Buffer::new_empty(metrics);
        buffer.set_size(Some(width), None);
        buffer.set_wrap(Wrap::WordOrGlyph);
        buffer.set_text(paragraph, &attrs, Shaping::Advanced, align);
        buffer.shape_until_scroll(fonts, false);
        for run in buffer.layout_runs() {
            if top >= height {
                break;
            }
            lines.push(LineInk {
                baseline: top + (run.line_y - run.line_top).max(0.0),
                glyphs: run.glyphs.to_vec(),
            });
            top += run.line_height.max(1.0);
        }
    }
    lines
}

fn bake(
    fonts: &mut FontSystem,
    swash: &RefCell<SwashCache>,
    lines: &[LineInk],
) -> Vec<(i32, i32, u32)> {
    let mut pixels = Vec::new();
    for line in lines {
        for glyph in &line.glyphs {
            blit_glyph(fonts, swash, glyph, line.baseline, &mut |x, y, color| {
                pixels.push((x, y, color));
            });
        }
    }
    pixels
}

fn blit_glyph(
    fonts: &mut FontSystem,
    swash: &RefCell<SwashCache>,
    glyph: &cosmic_text::LayoutGlyph,
    baseline: f32,
    put: &mut impl FnMut(i32, i32, u32),
) {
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
            let alpha = color.a();
            if alpha == 0 {
                return;
            }
            put(
                physical.x + dx,
                physical.y + dy,
                pack(color.r(), color.g(), color.b(), alpha),
            );
        },
    );
}

fn pack(red: u8, green: u8, blue: u8, alpha: u8) -> u32 {
    ((alpha as u32) << 24) | ((red as u32) << 16) | ((green as u32) << 8) | blue as u32
}

fn emu_to_px(emu: i64, scale: f32) -> f32 {
    emu as f32 / 914_400.0 * 96.0 * scale
}

fn slide_stamp(deck: &Deck, index: usize) -> u64 {
    let mut hash = mix(deck.width_emu as u64, deck.height_emu as u64);
    if index >= deck.slide_count() {
        return hash;
    }
    for shape in deck.slide(index).shapes() {
        match shape {
            Shape::TextBox { place, text, style } => {
                hash = mix(hash, place.x as u64);
                hash = mix(hash, place.y as u64);
                hash = mix(hash, place.width as u64);
                hash = mix(hash, place.height as u64);
                hash = mix(hash, u64::from(style.half_points));
                hash = mix(hash, u64::from(style.bold));
                hash = mix(hash, u64::from(style.italic));
                hash = mix(hash, u64::from(style.color));
                hash = mix(hash, u64::from(style.fill));
                hash = mix(hash, u64::from(style.line));
                hash = mix(hash, u64::from(style.lined));
                hash = mix(hash, align_id(style.align));
                for byte in text.bytes() {
                    hash = mix(hash, u64::from(byte));
                }
            }
            Shape::Picture { place, bytes } => {
                hash = mix(hash, place.x as u64);
                hash = mix(hash, place.y as u64);
                hash = mix(hash, place.width as u64);
                hash = mix(hash, place.height as u64);
                hash = mix(hash, bytes.len() as u64);
            }
        }
    }
    hash
}

fn align_id(align: Align) -> u64 {
    match align {
        Align::Start => 1,
        Align::Center => 2,
        Align::End => 3,
        Align::Justify => 4,
    }
}

fn mix(hash: u64, value: u64) -> u64 {
    hash.wrapping_mul(131).wrapping_add(value)
}

#[cfg(test)]
mod tests {
    use super::SlideEngine;
    use ppt_model::{Deck, EmuBox};

    #[test]
    fn text_box_lands_on_the_slide() {
        let mut deck = Deck::new();
        deck.slide_mut(0).add_text_box(
            EmuBox {
                x: 914_400,
                y: 457_200,
                width: 914_400 * 3,
                height: 914_400,
            },
            "你好",
        );
        let frame = SlideEngine::new().layout(&deck, 0, 1.0);
        assert!((frame.width - 13.333 * 96.0).abs() < 2.0);
        let shape = &frame.shapes[0];
        assert!((shape.x - 96.0).abs() < 0.5);
        assert!((shape.y - 48.0).abs() < 0.5);
        assert!(!shape.ink.is_empty());
        let max_x = shape.ink.iter().map(|pixel| pixel.0).max().unwrap_or(0);
        assert!(max_x < shape.width as i32 + 8);
    }

    #[test]
    fn picture_lands_on_the_slide() {
        const PNG: &[u8] = &[
            137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1,
            8, 2, 0, 0, 0, 144, 119, 83, 222, 0, 0, 0, 12, 73, 68, 65, 84, 120, 156, 99, 248, 207,
            192, 0, 0, 3, 1, 1, 0, 201, 254, 146, 239, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96,
            130,
        ];
        let mut deck = Deck::new();
        deck.slide_mut(0).add_picture(
            EmuBox {
                x: 914_400,
                y: 457_200,
                width: 914_400,
                height: 914_400,
            },
            PNG.to_vec(),
        );
        let frame = SlideEngine::new().layout(&deck, 0, 1.0);
        assert!(!frame.shapes[0].ink.is_empty());
    }
}
