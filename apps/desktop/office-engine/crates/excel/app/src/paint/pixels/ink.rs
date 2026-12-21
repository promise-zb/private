//! 把一行或换行后的文字光栅成像素。

use std::cell::RefCell;

use cosmic_text::{
    Attrs, Buffer, Color, Family, FontSystem, Metrics, Shaping, Style, SwashCache, Weight, Wrap,
};

pub(in super::super) fn measure(fonts: &mut FontSystem, text: &str, size: f32) -> i32 {
    if text.is_empty() {
        return 0;
    }
    let buffer = shape(fonts, text, size, 0, false, false);
    let mut width = 0.0_f32;
    for run in buffer.layout_runs() {
        width = width.max(run.line_w);
    }
    width.round() as i32
}

pub(in super::super) fn raster(
    fonts: &mut FontSystem,
    swash: &RefCell<SwashCache>,
    text: &str,
    size: f32,
    color: u32,
    bold: bool,
    italic: bool,
) -> Vec<(i32, i32, u32)> {
    let buffer = shape(fonts, text, size, color, bold, italic);
    bake(fonts, swash, &buffer)
}

#[allow(clippy::too_many_arguments)]
pub(in super::super) fn raster_wrap(
    fonts: &mut FontSystem,
    swash: &RefCell<SwashCache>,
    text: &str,
    size: f32,
    color: u32,
    bold: bool,
    italic: bool,
    width: f32,
) -> Vec<(i32, i32, u32)> {
    let size = size.max(1.0);
    let metrics = Metrics::new(size, size * 1.3);
    let mut buffer = Buffer::new_empty(metrics);
    buffer.set_size(Some(width.max(8.0)), None);
    buffer.set_wrap(Wrap::WordOrGlyph);
    buffer.set_text(
        text,
        &attrs(size, color, bold, italic, metrics),
        Shaping::Advanced,
        None,
    );
    buffer.shape_until_scroll(fonts, false);
    bake(fonts, swash, &buffer)
}

fn bake(
    fonts: &mut FontSystem,
    swash: &RefCell<SwashCache>,
    buffer: &Buffer,
) -> Vec<(i32, i32, u32)> {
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

fn shape(
    fonts: &mut FontSystem,
    text: &str,
    size: f32,
    color: u32,
    bold: bool,
    italic: bool,
) -> Buffer {
    let size = size.max(1.0);
    let metrics = Metrics::new(size, size * 1.3);
    let mut buffer = Buffer::new_empty(metrics);
    buffer.set_size(None, None);
    buffer.set_wrap(Wrap::None);
    buffer.set_text(
        text,
        &attrs(size, color, bold, italic, metrics),
        Shaping::Advanced,
        None,
    );
    buffer.shape_until_scroll(fonts, false);
    buffer
}

fn attrs(_size: f32, color: u32, bold: bool, italic: bool, metrics: Metrics) -> Attrs<'static> {
    Attrs::new()
        .family(Family::Name("PingFang SC"))
        .weight(if bold { Weight::BOLD } else { Weight::NORMAL })
        .style(if italic { Style::Italic } else { Style::Normal })
        .color(Color::rgb(
            ((color >> 16) & 255) as u8,
            ((color >> 8) & 255) as u8,
            (color & 255) as u8,
        ))
        .metrics(metrics)
}
