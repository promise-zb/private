//! 把字形、高亮和装饰线光栅成像素。高亮先画，字盖在上面。

use std::cell::RefCell;

use cosmic_text::{Color, FontSystem, LayoutGlyph, SwashCache};

pub(in super::super) fn bake(
    fonts: &mut FontSystem,
    swash: &RefCell<SwashCache>,
    glyphs: &[LayoutGlyph],
    rules: &[super::super::Rule],
) -> Vec<(i32, i32, u32)> {
    let mut pixels = Vec::new();
    paint_rules(&mut pixels, rules.iter().filter(|rule| rule.h > 3.0));
    for glyph in glyphs {
        blit_glyph(fonts, swash, glyph, 0.0, 0.0, &mut |x, y, color| {
            pixels.push((x, y, color));
        });
    }
    paint_rules(&mut pixels, rules.iter().filter(|rule| rule.h <= 3.0));
    pixels
}

fn paint_rules<'a>(
    pixels: &mut Vec<(i32, i32, u32)>,
    rules: impl Iterator<Item = &'a super::super::Rule>,
) {
    for rule in rules {
        let x0 = rule.x.floor() as i32;
        let y0 = rule.y.floor() as i32;
        let x1 = (rule.x + rule.w).ceil() as i32;
        let y1 = (rule.y + rule.h).ceil() as i32;
        for y in y0..y1 {
            for x in x0..x1 {
                pixels.push((x, y, rule.color));
            }
        }
    }
}

pub(in super::super) fn blit_glyph(
    fonts: &mut FontSystem,
    swash: &RefCell<SwashCache>,
    glyph: &LayoutGlyph,
    origin_x: f32,
    baseline: f32,
    put: &mut impl FnMut(i32, i32, u32),
) {
    let (red, green, blue) = glyph
        .color_opt
        .map(|color| (color.r(), color.g(), color.b()))
        .unwrap_or((0, 0, 0));
    let base = Color::rgb(red, green, blue);
    let physical = glyph.physical((origin_x, baseline), 1.0);
    swash
        .borrow_mut()
        .with_pixels(fonts, physical.cache_key, base, |dx, dy, color| {
            let alpha = color.a();
            if alpha == 0 {
                return;
            }
            put(
                physical.x + dx,
                physical.y + dy,
                pack(color.r(), color.g(), color.b(), alpha),
            );
        });
}

fn pack(red: u8, green: u8, blue: u8, alpha: u8) -> u32 {
    ((alpha as u32) << 24) | ((red as u32) << 16) | ((green as u32) << 8) | blue as u32
}
