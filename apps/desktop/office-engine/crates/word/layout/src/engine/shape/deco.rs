//! 高亮底色、下划线和删除线。

use cosmic_text::UnderlineStyle;

use super::super::Rule;

pub(super) fn highlights_of(
    paragraph: &word_model::Paragraph,
    glyphs: &[cosmic_text::LayoutGlyph],
    start: usize,
) -> Vec<Rule> {
    let mut rules = Vec::new();
    for glyph in glyphs {
        let at = start + glyph.start;
        let Some(face) = paragraph
            .spans
            .iter()
            .find(|span| at >= span.start && at < span.end)
            .map(|span| &span.face)
        else {
            continue;
        };
        if face.highlight == 0 {
            continue;
        }
        rules.push(Rule {
            x: glyph.x,
            y: -glyph.font_size,
            w: glyph.w.max(1.0),
            h: glyph.font_size * 1.2,
            color: 0xFF00_0000 | face.highlight,
        });
    }
    rules
}

pub(super) fn rules_of(run: &cosmic_text::LayoutRun<'_>) -> Vec<Rule> {
    let mut rules = Vec::new();
    for span in run.decorations {
        let glyphs = &run.glyphs[span.glyph_range.clone()];
        if glyphs.is_empty() {
            continue;
        }
        let mut x0 = f32::MAX;
        let mut x1 = f32::MIN;
        for glyph in glyphs {
            x0 = x0.min(glyph.x);
            x1 = x1.max(glyph.x + glyph.w);
        }
        if x1 <= x0 {
            continue;
        }
        let decoration = &span.data.text_decoration;
        let color = decoration
            .underline_color_opt
            .or(decoration.strikethrough_color_opt)
            .or(span.color_opt);
        let (red, green, blue) = color
            .map(|color| (color.r(), color.g(), color.b()))
            .unwrap_or((0, 0, 0));
        let packed = ((red as u32) << 16) | ((green as u32) << 8) | blue as u32 | 0xFF00_0000;
        if decoration.underline != UnderlineStyle::None {
            let thickness = (span.data.underline_metrics.thickness * span.font_size).max(1.0);
            let y = -span.data.underline_metrics.offset * span.font_size;
            rules.push(Rule {
                x: x0,
                y,
                w: x1 - x0,
                h: thickness,
                color: packed,
            });
            if decoration.underline == UnderlineStyle::Double {
                rules.push(Rule {
                    x: x0,
                    y: y + thickness * 2.0,
                    w: x1 - x0,
                    h: thickness,
                    color: packed,
                });
            }
        }
        if decoration.strikethrough {
            let thickness = (span.data.strikethrough_metrics.thickness * span.font_size).max(1.0);
            rules.push(Rule {
                x: x0,
                y: -span.data.strikethrough_metrics.offset * span.font_size,
                w: x1 - x0,
                h: thickness,
                color: packed,
            });
        }
    }
    rules
}
