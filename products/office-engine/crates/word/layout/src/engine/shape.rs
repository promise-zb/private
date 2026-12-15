//! 把一段文字整形为带下划线的行盒。

use cosmic_text::{
    Align as TextAlign, Attrs, Buffer, Color, Family, FontSystem, Hinting, Metrics, Shaping, Style,
    UnderlineStyle, Weight, Wrap,
};
use word_model::{Align, Face, LineRule};

use super::{Rule, ShapedLine};

pub(super) fn shape_paragraph(
    fonts: &mut FontSystem,
    paragraph: &word_model::Paragraph,
    width: f32,
    scale: f32,
) -> Vec<ShapedLine> {
    let left = twip_to_px(paragraph.format.indent_left, scale);
    let right = twip_to_px(paragraph.format.indent_right, scale);
    let hanging = twip_to_px((-paragraph.format.indent_first).max(0), scale);
    let first_extra = twip_to_px(paragraph.format.indent_first.max(0), scale);
    let first_left = (left - hanging).max(0.0);
    let first_width = (width - first_left - right - first_extra).max(32.0);
    let body_width = (width - left - right).max(32.0);
    let end = paragraph.text.len();
    let mut lines = shape_range(fonts, paragraph, 0, end, first_width, scale);
    if (first_width - body_width).abs() > 0.5 && lines.len() > 1 {
        let split = lines[0].byte_end;
        if split > 0 && split < end {
            let rest = shape_range(fonts, paragraph, split, end, body_width, scale);
            lines.truncate(1);
            lines.extend(rest);
        }
    }
    for (index, line) in lines.iter_mut().enumerate() {
        let shift = if index == 0 {
            first_left + first_extra
        } else {
            left
        };
        line.pad = shift;
        if shift != 0.0 {
            for glyph in &mut line.glyphs {
                glyph.x += shift;
            }
            for rule in &mut line.rules {
                rule.x += shift;
            }
        }
    }
    if let Some(line) = lines.first_mut() {
        let left = twip_to_px(paragraph.format.indent_left, scale);
        super::track::park(paragraph, &mut line.glyphs, left, scale);
    }
    lines
}

fn shape_range(
    fonts: &mut FontSystem,
    paragraph: &word_model::Paragraph,
    start: usize,
    end: usize,
    measure: f32,
    scale: f32,
) -> Vec<ShapedLine> {
    let body_face = paragraph
        .spans
        .first()
        .map(|span| span.face.clone())
        .unwrap_or_else(Face::body);
    let body = px_of(&body_face, scale);
    let metrics = Metrics::new(body, body.max(1.0));
    let mut buffer = Buffer::new_empty(metrics);
    buffer.set_size(Some(measure), None);
    buffer.set_wrap(Wrap::WordOrGlyph);
    buffer.set_hinting(Hinting::Enabled);
    let default_family = super::font::family_name(fonts, &body_face.font);
    let default = attrs_of(fonts, &body_face, &default_family, scale);
    let align = match paragraph.align {
        Align::Start => TextAlign::Left,
        Align::Center => TextAlign::Center,
        Align::End => TextAlign::Right,
        Align::Justify => TextAlign::Justified,
    };
    let spans: Vec<_> = paragraph
        .spans
        .iter()
        .filter_map(|span| {
            let from = span.start.max(start);
            let to = span.end.min(end);
            (to > from).then_some((from, to, &span.face))
        })
        .collect();
    if start >= end || spans.is_empty() {
        buffer.set_text("", &default, Shaping::Advanced, Some(align));
    } else {
        let families: Vec<String> = spans
            .iter()
            .map(|(_, _, face)| super::font::family_name(fonts, &face.font))
            .collect();
        buffer.set_rich_text(
            spans
                .iter()
                .zip(families.iter())
                .map(|((from, to, face), family)| {
                    (
                        &paragraph.text[*from..*to],
                        attrs_of(fonts, face, family, scale),
                    )
                }),
            &default,
            Shaping::Advanced,
            Some(align),
        );
    }
    buffer.shape_until_scroll(fonts, false);
    let _ = buffer.line_layout(fonts, 0);
    let mut lines = Vec::new();
    for run in buffer.layout_runs() {
        let byte_start = start + run.glyphs.first().map(|glyph| glyph.start).unwrap_or(0);
        let byte_end = start
            + run
                .glyphs
                .last()
                .map(|glyph| glyph.end)
                .unwrap_or(byte_start - start);
        let rules = rules_of(&run);
        let mut glyphs = run.glyphs.to_vec();
        super::track::tune(&mut glyphs, paragraph, start);
        lines.push(blank_line(
            byte_start,
            byte_end,
            line_box(run.line_height.max(1.0), &paragraph.format, scale),
            (run.line_y - run.line_top).max(0.0),
            glyphs,
            rules,
        ));
    }
    if lines.is_empty() {
        lines.push(blank_line(
            start,
            start,
            line_box(metrics.line_height, &paragraph.format, scale),
            body,
            Vec::new(),
            Vec::new(),
        ));
    } else {
        let count = lines.len();
        for index in 0..count.saturating_sub(1) {
            lines[index].byte_end = lines[index + 1].byte_start;
        }
        lines[0].byte_start = start;
        lines[count - 1].byte_end = end;
    }
    lines
}

fn blank_line(
    byte_start: usize,
    byte_end: usize,
    height: f32,
    baseline: f32,
    glyphs: Vec<cosmic_text::LayoutGlyph>,
    rules: Vec<Rule>,
) -> ShapedLine {
    ShapedLine {
        byte_start,
        byte_end,
        height,
        baseline,
        pad: 0.0,
        glyphs,
        rules,
        ink: Vec::new(),
    }
}

fn attrs_of<'a>(fonts: &FontSystem, face: &'a Face, family: &'a str, scale: f32) -> Attrs<'a> {
    let size = px_of(face, scale).max(1.0);
    let (red, green, blue) = rgb(face.color);
    let want = if face.bold {
        Weight::BOLD
    } else {
        Weight::NORMAL
    };
    let mut attrs = Attrs::new()
        .family(Family::Name(family))
        .weight(super::font::weight_in_family(fonts, family, want))
        .style(if face.italic {
            Style::Italic
        } else {
            Style::Normal
        })
        .color(Color::rgb(red, green, blue))
        .metrics(Metrics::new(size, size.max(1.0)));
    if face.spacing != 0 && face.half_points > 0 {
        let em = face.spacing as f32 / (f32::from(face.half_points) * 10.0);
        attrs = attrs.letter_spacing(em);
    }
    if face.underline {
        attrs = attrs.underline(UnderlineStyle::Single);
    }
    if face.strike {
        attrs = attrs.strikethrough();
    }
    attrs
}

fn line_box(shaped: f32, format: &word_model::ParagraphFormat, scale: f32) -> f32 {
    match format.line_rule {
        LineRule::Auto => {
            if format.line <= 0 {
                shaped
            } else {
                (shaped * format.line as f32 / 240.0).max(1.0)
            }
        }
        LineRule::Exact => twip_to_px(format.line.max(1), scale).max(1.0),
        LineRule::AtLeast => shaped.max(twip_to_px(format.line, scale)),
    }
}

fn rules_of(run: &cosmic_text::LayoutRun<'_>) -> Vec<Rule> {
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

fn px_of(face: &Face, scale: f32) -> f32 {
    face.half_points as f32 * 0.5 * (96.0 / 72.0) * scale
}

fn rgb(color: u32) -> (u8, u8, u8) {
    (
        ((color >> 16) & 0xFF) as u8,
        ((color >> 8) & 0xFF) as u8,
        (color & 0xFF) as u8,
    )
}

// 1440 twip 是 1 英寸。
// 屏幕按 96 dpi 换成像素，再乘窗口缩放。
pub(super) fn twip_to_px(twip: i32, scale: f32) -> f32 {
    twip as f32 / 1440.0 * 96.0 * scale
}

#[cfg(test)]
mod tests {
    use cosmic_text::FontSystem;
    use word_model::{Face, Paragraph, Span};

    #[test]
    fn bold_pingfang_keeps_latin_with_the_han_glyphs() {
        let mut fonts = FontSystem::new();
        let mut paragraph = Paragraph::empty();
        paragraph.text = "啊d".to_string();
        let mut face = Face::body();
        face.bold = true;
        paragraph.spans.push(Span {
            start: 0,
            end: paragraph.text.len(),
            face,
        });
        let lines = shape_paragraph(&mut fonts, &paragraph, 400.0, 1.0);
        let names: Vec<_> = lines
            .iter()
            .flat_map(|line| line.glyphs.iter())
            .map(|glyph| {
                fonts
                    .db()
                    .face(glyph.font_id)
                    .map(|face| face.post_script_name.clone())
                    .unwrap_or_default()
            })
            .collect();
        assert!(names.len() >= 2, "{names:?}");
        assert!(names.iter().all(|name| name == &names[0]), "{names:?}");
    }

    use super::shape_paragraph;

    #[test]
    fn first_line_indent_wraps_sooner_than_the_body() {
        let mut paragraph = Paragraph::empty();
        paragraph.text = "word ".repeat(40);
        let end = paragraph.text.len();
        paragraph.spans.push(Span {
            start: 0,
            end,
            face: Face::body(),
        });
        paragraph.format.indent_first = 1440 * 3;
        let mut fonts = FontSystem::new();
        let lines = shape_paragraph(&mut fonts, &paragraph, 6.0 * 96.0, 1.0);
        assert!(lines.len() > 1, "lines={}", lines.len());
        let first = lines[0].byte_end - lines[0].byte_start;
        let second = lines[1].byte_end - lines[1].byte_start;
        assert!(first < second, "first {first} second {second}");
        let first_x = lines[0].glyphs.first().map(|glyph| glyph.x).unwrap_or(0.0);
        let second_x = lines[1].glyphs.first().map(|glyph| glyph.x).unwrap_or(0.0);
        assert!(
            first_x > second_x + 40.0,
            "first x {first_x} second x {second_x}"
        );
    }
}
