//! 光标、命中、选区，以及把已经排好的行画成像素。

use cosmic_text::{Attrs, Buffer, Family, LayoutGlyph, Metrics, Shaping, Wrap};
use word_model::Position;

use super::{Frame, LayoutEngine, PlacedLine};

#[path = "view/bake.rs"]
mod bake_ink;

pub(super) use bake_ink::bake;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Motion {
    Up,
    Down,
    Home,
    End,
}

#[derive(Clone, Copy, Debug)]
pub struct CaretRect {
    pub page: usize,
    pub x: f32,
    pub y: f32,
    pub height: f32,
}

#[derive(Clone, Copy, Debug)]
pub struct Band {
    pub page: usize,
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
}

pub struct UiText {
    baseline: f32,
    glyphs: Vec<LayoutGlyph>,
}

impl UiText {
    pub fn width(&self) -> f32 {
        self.glyphs
            .iter()
            .fold(0.0, |width, glyph| width.max(glyph.x + glyph.w))
    }
}

impl LayoutEngine {
    pub fn blit_line(
        &self,
        page: usize,
        line: usize,
        page_x: f32,
        page_y: f32,
        mut put: impl FnMut(i32, i32, u32),
    ) {
        let Some(placed) = self
            .frame
            .pages
            .get(page)
            .and_then(|page| page.lines.get(line))
        else {
            return;
        };
        let origin_x = (page_x + self.frame.margin_left).round() as i32;
        let origin_y = (page_y + self.frame.margin_top + placed.y + placed.baseline).round() as i32;
        for (x, y, color) in &placed.ink {
            put(x + origin_x, y + origin_y, *color);
        }
    }

    pub fn shape_ui(&mut self, text: &str, size_px: f32) -> UiText {
        let size_px = size_px.max(1.0);
        let metrics = Metrics::new(size_px, size_px * 1.35);
        let mut buffer = Buffer::new_empty(metrics);
        buffer.set_size(None, None);
        buffer.set_wrap(Wrap::None);
        let family = super::font::family_name(&self.fonts, "PingFang SC");
        let attrs = Attrs::new()
            .family(Family::Name(family.as_str()))
            .metrics(metrics);
        buffer.set_text(text, &attrs, Shaping::Advanced, None);
        buffer.shape_until_scroll(&mut self.fonts, false);
        let _ = buffer.line_layout(&mut self.fonts, 0);
        let mut glyphs = Vec::new();
        let mut baseline = size_px;
        for run in buffer.layout_runs() {
            baseline = run.line_y - run.line_top;
            glyphs.extend(run.glyphs.iter().cloned());
        }
        UiText { baseline, glyphs }
    }

    pub fn paint_ui(&mut self, text: &UiText, x: f32, y: f32, mut put: impl FnMut(i32, i32, u32)) {
        let baseline = y + text.baseline;
        for glyph in &text.glyphs {
            bake_ink::blit_glyph(&mut self.fonts, &self.swash, glyph, x, baseline, &mut put);
        }
    }
}

pub fn caret_rect(frame: &Frame, position: Position) -> CaretRect {
    let lines = placed(frame);
    if lines.is_empty() {
        return CaretRect {
            page: 0,
            x: frame.margin_left,
            y: frame.margin_top,
            height: 16.0 * frame.scale,
        };
    }
    let index = line_index(&lines, position);
    let (page, line) = lines[index];
    CaretRect {
        page,
        x: frame.margin_left + content_x(line, position.offset),
        y: frame.margin_top + line.y,
        height: line.height,
    }
}

pub fn hit(frame: &Frame, page: usize, x_in_page: f32, y_in_page: f32) -> Position {
    let content_y = y_in_page - frame.margin_top;
    let content_x = x_in_page - frame.margin_left;
    let Some(page_lines) = frame.pages.get(page) else {
        return Position::start();
    };
    if page_lines.lines.is_empty() {
        return Position::start();
    }
    let mut chosen = 0;
    for (index, line) in page_lines.lines.iter().enumerate() {
        chosen = index;
        if content_y < line.y + line.height {
            break;
        }
    }
    let line = &page_lines.lines[chosen];
    Position {
        paragraph: line.paragraph,
        offset: offset_at_x(line, content_x),
    }
}

pub fn move_in_frame(
    frame: &Frame,
    caret: Position,
    motion: Motion,
    preferred_x: &mut Option<f32>,
) -> Position {
    let lines = placed(frame);
    if lines.is_empty() {
        return caret;
    }
    let index = line_index(&lines, caret);
    let (_, line) = lines[index];
    match motion {
        Motion::Home => Position {
            paragraph: line.paragraph,
            offset: line.byte_start,
        },
        Motion::End => Position {
            paragraph: line.paragraph,
            offset: line.byte_end,
        },
        Motion::Up | Motion::Down => {
            if preferred_x.is_none() {
                *preferred_x = Some(content_x(line, caret.offset));
            }
            let next = if motion == Motion::Up {
                if index == 0 {
                    return caret;
                }
                index - 1
            } else if index + 1 >= lines.len() {
                return caret;
            } else {
                index + 1
            };
            let (_, target) = lines[next];
            Position {
                paragraph: target.paragraph,
                offset: offset_at_x(target, preferred_x.unwrap_or(0.0)),
            }
        }
    }
}

pub fn selection_bands(frame: &Frame, anchor: Position, caret: Position) -> Vec<Band> {
    let (start, end) = if (anchor.paragraph, anchor.offset) <= (caret.paragraph, caret.offset) {
        (anchor, caret)
    } else {
        (caret, anchor)
    };
    if start == end {
        return Vec::new();
    }
    let mut bands = Vec::new();
    for (page, page_lines) in frame.pages.iter().enumerate() {
        for line in &page_lines.lines {
            if line.paragraph < start.paragraph || line.paragraph > end.paragraph {
                continue;
            }
            let from = if line.paragraph == start.paragraph {
                start.offset.max(line.byte_start)
            } else {
                line.byte_start
            };
            let to = if line.paragraph == end.paragraph {
                end.offset.min(line.byte_end)
            } else {
                line.byte_end
            };
            if from >= to {
                continue;
            }
            let left = content_x(line, from);
            let right = content_x(line, to);
            bands.push(Band {
                page,
                x: frame.margin_left + left.min(right),
                y: frame.margin_top + line.y,
                width: (right - left).abs().max(1.0),
                height: line.height,
            });
        }
    }
    bands
}

fn placed(frame: &Frame) -> Vec<(usize, &PlacedLine)> {
    let mut lines = Vec::new();
    for (page, page_lines) in frame.pages.iter().enumerate() {
        for line in &page_lines.lines {
            lines.push((page, line));
        }
    }
    lines
}

fn line_index(lines: &[(usize, &PlacedLine)], position: Position) -> usize {
    let mut matched = 0;
    for (index, (_, line)) in lines.iter().enumerate() {
        if line.paragraph != position.paragraph {
            continue;
        }
        if position.offset >= line.byte_start && position.offset <= line.byte_end {
            matched = index;
            if position.offset < line.byte_end || line.byte_start == line.byte_end {
                return index;
            }
        }
    }
    matched
}

fn content_x(line: &PlacedLine, offset: usize) -> f32 {
    if line.glyphs.is_empty() {
        return line.pad;
    }
    for glyph in &line.glyphs {
        if offset <= glyph.start {
            return glyph.x;
        }
        if offset < glyph.end {
            let width = (glyph.end - glyph.start).max(1) as f32;
            let into = (offset - glyph.start) as f32;
            return glyph.x + glyph.w * (into / width);
        }
    }
    let last = line.glyphs.last().unwrap();
    last.x + last.w
}

fn offset_at_x(line: &PlacedLine, x: f32) -> usize {
    if line.glyphs.is_empty() {
        return line.byte_start;
    }
    let mut best = line.byte_start;
    let mut best_distance = f32::MAX;
    for glyph in &line.glyphs {
        let start_distance = (x - glyph.x).abs();
        if start_distance < best_distance {
            best_distance = start_distance;
            best = glyph.start;
        }
        let end_distance = (x - (glyph.x + glyph.w)).abs();
        if end_distance < best_distance {
            best_distance = end_distance;
            best = glyph.end;
        }
    }
    best.clamp(line.byte_start, line.byte_end)
}

#[cfg(test)]
mod tests {
    use super::super::LayoutEngine;
    use super::caret_rect;
    use word_model::Session;

    #[test]
    fn long_paragraph_wraps_and_paginates() {
        let mut session = Session::new();
        let line = "layout ".repeat(80);
        for _ in 0..40 {
            session.insert(&line);
            session.enter();
        }
        let mut engine = LayoutEngine::new();
        engine.sync(&session.document, 1.0);
        let frame = engine.frame();
        assert!(frame.pages.len() > 1, "pages={}", frame.pages.len());
        let first = &frame.pages[0].lines;
        assert!(first.len() > 1);
        let caret = caret_rect(frame, session.caret);
        assert!(caret.page + 1 >= frame.pages.len() - 1 || caret.page > 0);
    }

    #[test]
    fn glyphs_share_the_top_margin_with_the_caret() {
        let mut session = Session::new();
        session.insert("正文");
        let mut engine = LayoutEngine::new();
        engine.sync(&session.document, 1.0);
        let frame = engine.frame();
        let caret = caret_rect(frame, session.caret);
        let mut top = i32::MAX;
        engine.blit_line(0, 0, 0.0, 0.0, |_x, y, _color| {
            top = top.min(y);
        });
        assert!(top < i32::MAX, "first line has no ink");
        let caret_top = caret.y.round() as i32;
        assert!(
            (top - caret_top).abs() < (caret.height.round() as i32).max(1),
            "ink top {top} caret top {caret_top}"
        );
    }

    #[test]
    fn picture_paragraph_paints_pixels() {
        const PNG: &[u8] = &[
            137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1,
            8, 2, 0, 0, 0, 144, 119, 83, 222, 0, 0, 0, 12, 73, 68, 65, 84, 120, 156, 99, 248, 207,
            192, 0, 0, 3, 1, 1, 0, 201, 254, 146, 239, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96,
            130,
        ];
        let mut session = word_model::Session::new();
        session.document.blocks[0] = word_model::Block::Paragraph({
            let mut paragraph = word_model::Paragraph::empty();
            paragraph.picture = Some(word_model::Picture {
                bytes: PNG.to_vec(),
                width_twip: 1440,
                height_twip: 1440,
            });
            paragraph
        });
        let mut engine = LayoutEngine::new();
        engine.sync(&session.document, 1.0);
        let mut painted = 0;
        engine.blit_line(0, 0, 0.0, 0.0, |_x, _y, _color| {
            painted += 1;
        });
        assert!(painted > 0);
    }
}
