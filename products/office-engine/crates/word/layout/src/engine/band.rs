//! 最外层表格的单元格边线。行高最小值不把后面的内容顶开。

use word_model::{Block, Document};

use super::{place, Page, PlacedLine};

pub(super) fn stretch(
    shaped: &[Option<super::Shaped>],
    document: &Document,
    start: usize,
    end: usize,
    scale: f32,
    content_width: f32,
    content_height: f32,
    pages: &mut Vec<Page>,
    y: &mut f32,
) {
    let bits = rule_bits(document, start, end);
    let pages_before = pages.len();
    let y0 = *y;
    let line_at = pages.last().map(|page| page.lines.len()).unwrap_or(0);
    place::lay(
        shaped,
        document,
        start,
        end,
        scale,
        content_width,
        content_height,
        pages,
        y,
    );
    if pages.len() != pages_before {
        return;
    }
    let Some(page) = pages.last_mut() else {
        return;
    };
    if line_at >= page.lines.len() || bits == 0 {
        return;
    }
    let width = content_width.round().max(1.0) as i32;
    let last = page.lines.len() - 1;
    if bits & 1 != 0 {
        hairline(&mut page.lines[line_at], 0, width, y0);
    }
    if bits & 2 != 0 {
        hairline(&mut page.lines[last], 0, width, *y);
    }
    if bits & 4 != 0 {
        vline(&mut page.lines[line_at], 0, y0, *y);
    }
    if bits & 8 != 0 {
        vline(&mut page.lines[line_at], width.saturating_sub(1), y0, *y);
    }
}

fn rule_bits(document: &Document, start: usize, end: usize) -> u8 {
    let mut outer = 0u8;
    let mut cell = 0u8;
    for block in &document.blocks[start..end] {
        let Block::Paragraph(paragraph) = block;
        outer |= paragraph.flow.outer_rules;
        cell |= paragraph.flow.rules;
    }
    if outer != 0 {
        outer
    } else {
        cell
    }
}

fn hairline(line: &mut PlacedLine, x0: i32, x1: i32, target_y: f32) {
    let ink_y = (target_y - line.y - line.baseline).round() as i32;
    for x in x0.min(x1)..x0.max(x1) {
        line.ink.push((x, ink_y, 0xFF00_0000));
    }
}

fn vline(line: &mut PlacedLine, x: i32, y0: f32, y1: f32) {
    let top = (y0 - line.y - line.baseline).round() as i32;
    let bottom = (y1 - line.y - line.baseline).round() as i32;
    for y in top.min(bottom)..top.max(bottom) {
        line.ink.push((x, y, 0xFF00_0000));
    }
}
