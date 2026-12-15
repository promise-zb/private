//! 字宽、基线偏移，以及把符号字体的项目符号放进悬挂缩进。

use cosmic_text::LayoutGlyph;
use word_model::{Face, Paragraph};

pub(super) fn tune(glyphs: &mut [LayoutGlyph], paragraph: &Paragraph, origin: usize) {
    let mut extra = 0.0;
    for glyph in glyphs.iter_mut() {
        glyph.x += extra;
        let Some(face) = face_at(paragraph, origin + glyph.start) else {
            continue;
        };
        if face.rise != 0 && face.half_points > 0 {
            glyph.y_offset += f32::from(face.rise) / f32::from(face.half_points);
        }
        if face.width > 0 && face.width != 100 {
            let grow = glyph.w * (f32::from(face.width) / 100.0 - 1.0);
            glyph.w += grow;
            extra += grow;
        }
    }
}

/// 符号字体的项目符号留在悬挂区，正文从左缩进处起排。
pub(super) fn park(paragraph: &Paragraph, glyphs: &mut [LayoutGlyph], left: f32, scale: f32) {
    if paragraph.format.indent_first >= 0 {
        return;
    }
    let Some(span) = paragraph.spans.first() else {
        return;
    };
    if !symbol(&span.face.font) {
        return;
    }
    let end = span.end;
    let mark_left = glyphs
        .iter()
        .filter(|glyph| glyph.start < end)
        .map(|glyph| glyph.x)
        .fold(f32::MAX, f32::min);
    let mark_right = glyphs
        .iter()
        .filter(|glyph| glyph.start < end)
        .map(|glyph| glyph.x + glyph.w)
        .fold(0.0_f32, f32::max);
    let Some(text_x) = glyphs
        .iter()
        .find(|glyph| glyph.start >= end)
        .map(|glyph| glyph.x)
    else {
        return;
    };
    if !mark_left.is_finite() || mark_right <= mark_left {
        return;
    }
    let delta = left - text_x;
    for glyph in glyphs.iter_mut() {
        if glyph.start >= end {
            glyph.x += delta;
        }
    }
    let gap = 2.0 * scale;
    let shift = left - gap - (mark_right - mark_left) - mark_left;
    for glyph in glyphs.iter_mut() {
        if glyph.start < end {
            glyph.x += shift;
        }
    }
}

fn face_at(paragraph: &Paragraph, index: usize) -> Option<&Face> {
    paragraph
        .spans
        .iter()
        .find(|span| index >= span.start && index < span.end)
        .map(|span| &span.face)
}

fn symbol(font: &str) -> bool {
    let name = font.to_ascii_lowercase();
    name.starts_with("wingdings") || name == "symbol" || name == "webdings"
}
