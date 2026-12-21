//! 把整形好的行放进页面。分栏左右并排，表格同一行并排，其余向下排。

use word_model::{Block, Document, Paragraph};

use super::{Page, PlacedLine, Shaped, ShapedLine};

pub(super) fn measure(paragraph: &Paragraph, content_width: f32, scale: f32) -> f32 {
    let pad = super::shape::twip_to_px(paragraph.flow.pad_left + paragraph.flow.pad_right, scale);
    (span_width(paragraph, content_width, scale) - pad).max(32.0)
}

pub(super) fn span_width(paragraph: &Paragraph, content_width: f32, scale: f32) -> f32 {
    let flow = paragraph.flow;
    if flow.cells > 1 {
        let width = if flow.width > 0 {
            super::shape::twip_to_px(flow.width, scale)
        } else {
            content_width / f32::from(flow.cells)
        };
        return width.max(32.0);
    }
    if flow.columns > 1 {
        let gap = super::shape::twip_to_px(flow.gap.max(0), scale);
        let gaps = gap * f32::from(flow.columns - 1);
        return ((content_width - gaps) / f32::from(flow.columns)).max(32.0);
    }
    content_width
}

pub(super) fn pages(
    shaped: &[Option<Shaped>],
    document: &Document,
    scale: f32,
    content_width: f32,
    content_height: f32,
) -> Vec<Page> {
    let mut pages = vec![Page { lines: Vec::new() }];
    let mut y = 0.0;
    let mut index = 0;
    while index < document.blocks.len() {
        let Block::Paragraph(paragraph) = &document.blocks[index];
        if paragraph.flow.outer != 0 {
            let outer = paragraph.flow.outer;
            let end = (index + 1..document.blocks.len())
                .find(|next| block(document, *next).flow.outer != outer)
                .unwrap_or(document.blocks.len());
            super::band::stretch(
                shaped,
                document,
                index,
                end,
                scale,
                content_width,
                content_height,
                &mut pages,
                &mut y,
            );
            index = end;
            continue;
        }
        let end = (index + 1..document.blocks.len())
            .find(|next| block(document, *next).flow.outer != 0)
            .unwrap_or(document.blocks.len());
        lay(
            shaped,
            document,
            index,
            end,
            scale,
            content_width,
            content_height,
            &mut pages,
            &mut y,
        );
        index = end;
    }
    pages
}

#[allow(clippy::too_many_arguments)]
pub(super) fn lay(
    shaped: &[Option<Shaped>],
    document: &Document,
    start: usize,
    end: usize,
    scale: f32,
    content_width: f32,
    content_height: f32,
    pages: &mut Vec<Page>,
    y: &mut f32,
) {
    let mut index = start;
    while index < end {
        let Block::Paragraph(paragraph) = &document.blocks[index];
        if paragraph.flow.cells > 1 && paragraph.flow.row != 0 {
            let row_end = (index + 1..end)
                .find(|next| !same_row(paragraph, block(document, *next)))
                .unwrap_or(end);
            place_row(
                shaped,
                document,
                index,
                row_end,
                scale,
                content_width,
                content_height,
                pages,
                y,
            );
            index = row_end;
            continue;
        }
        if paragraph.flow.columns > 1 && paragraph.flow.section != 0 {
            let section_end = (index + 1..end)
                .find(|next| !same_section(paragraph, block(document, *next)))
                .unwrap_or(end);
            place_columns(
                shaped,
                document,
                index,
                section_end,
                scale,
                content_width,
                content_height,
                pages,
                y,
            );
            index = section_end;
            continue;
        }
        place_paragraph(shaped, document, index, scale, content_height, pages, y);
        index += 1;
    }
}

fn place_paragraph(
    shaped: &[Option<Shaped>],
    document: &Document,
    index: usize,
    scale: f32,
    content_height: f32,
    pages: &mut Vec<Page>,
    y: &mut f32,
) {
    let Some(shaped) = shaped.get(index).and_then(|item| item.as_ref()) else {
        return;
    };
    let Block::Paragraph(paragraph) = &document.blocks[index];
    let before = super::shape::twip_to_px(paragraph.format.space_before, scale);
    let after = super::shape::twip_to_px(paragraph.format.space_after, scale);
    if *y > 0.0 && before > 0.0 {
        if *y + before > content_height {
            new_page(pages, y);
        } else {
            *y += before;
        }
    }
    for line in &shaped.lines {
        if *y > 0.0 && *y + line.height > content_height {
            new_page(pages, y);
        }
        push_line(pages, placed(line, index, *y, 0.0));
        *y += line.height;
    }
    *y += after;
    if *y > content_height {
        *y = content_height;
    }
}

#[allow(clippy::too_many_arguments)]
fn place_columns(
    shaped: &[Option<Shaped>],
    document: &Document,
    start: usize,
    end: usize,
    scale: f32,
    content_width: f32,
    content_height: f32,
    pages: &mut Vec<Page>,
    y: &mut f32,
) {
    let Block::Paragraph(first) = &document.blocks[start];
    let columns = first.flow.columns.max(1);
    let gap = super::shape::twip_to_px(first.flow.gap.max(0), scale);
    let column_width = span_width(first, content_width, scale);
    let heights: Vec<f32> = (start..end)
        .map(|index| stack_height(shaped, document, index, scale))
        .collect();
    let total: f32 = heights.iter().sum();
    let target = total / f32::from(columns);
    let mut groups = vec![Vec::new(); columns as usize];
    let mut column = 0usize;
    let mut used = 0.0;
    for (offset, height) in heights.into_iter().enumerate() {
        if column + 1 < columns as usize && used > 0.0 && used + height > target {
            column += 1;
            used = 0.0;
        }
        groups[column].push(start + offset);
        used += height;
    }
    let mut band = 0.0_f32;
    let mut placed = Vec::new();
    for (column, group) in groups.into_iter().enumerate() {
        let shift = column as f32 * (column_width + gap);
        let mut local = 0.0;
        for index in group {
            local = stack_into(shaped, document, index, scale, local, shift, &mut placed);
        }
        band = band.max(local);
    }
    if *y > 0.0 && *y + band > content_height {
        new_page(pages, y);
    }
    for mut line in placed {
        line.y += *y;
        push_line(pages, line);
    }
    *y += band;
}

#[allow(clippy::too_many_arguments)]
fn place_row(
    shaped: &[Option<Shaped>],
    document: &Document,
    start: usize,
    end: usize,
    scale: f32,
    content_width: f32,
    content_height: f32,
    pages: &mut Vec<Page>,
    y: &mut f32,
) {
    let mut placed = Vec::new();
    let mut x = 0.0_f32;
    let mut band = 0.0_f32;
    let mut index = start;
    while index < end {
        let Block::Paragraph(paragraph) = &document.blocks[index];
        let cell = paragraph.flow.cell;
        let width = span_width(paragraph, content_width, scale);
        let pad = super::shape::twip_to_px(paragraph.flow.pad_left, scale);
        let mut local = 0.0;
        while index < end && block(document, index).flow.cell == cell {
            local = stack_into(shaped, document, index, scale, local, x + pad, &mut placed);
            index += 1;
        }
        band = band.max(local);
        x += width;
    }
    let min_twip = (start..end).fold(0, |tallest, index| {
        tallest.max(block(document, index).flow.row_height)
    });
    band = band.max(super::shape::twip_to_px(min_twip, scale));
    if *y > 0.0 && *y + band > content_height {
        new_page(pages, y);
    }
    for mut line in placed {
        line.y += *y;
        push_line(pages, line);
    }
    *y += band;
}

fn stack_height(shaped: &[Option<Shaped>], document: &Document, index: usize, scale: f32) -> f32 {
    let Block::Paragraph(paragraph) = &document.blocks[index];
    let mut height = super::shape::twip_to_px(paragraph.format.space_before, scale)
        + super::shape::twip_to_px(paragraph.format.space_after, scale);
    if let Some(shaped) = shaped.get(index).and_then(|item| item.as_ref()) {
        height += shaped.lines.iter().map(|line| line.height).sum::<f32>();
    }
    height
}

fn stack_into(
    shaped: &[Option<Shaped>],
    document: &Document,
    index: usize,
    scale: f32,
    mut local: f32,
    shift: f32,
    out: &mut Vec<PlacedLine>,
) -> f32 {
    let Some(shaped) = shaped.get(index).and_then(|item| item.as_ref()) else {
        return local;
    };
    let Block::Paragraph(paragraph) = &document.blocks[index];
    local += super::shape::twip_to_px(paragraph.format.space_before, scale);
    for line in &shaped.lines {
        out.push(placed(line, index, local, shift));
        local += line.height;
    }
    local + super::shape::twip_to_px(paragraph.format.space_after, scale)
}

pub(super) fn placed(line: &ShapedLine, paragraph: usize, y: f32, shift: f32) -> PlacedLine {
    let mut glyphs = line.glyphs.clone();
    for glyph in &mut glyphs {
        glyph.x += shift;
    }
    let dx = shift.round() as i32;
    PlacedLine {
        paragraph,
        byte_start: line.byte_start,
        byte_end: line.byte_end,
        y,
        height: line.height,
        baseline: line.baseline.min(line.height),
        pad: line.pad,
        glyphs,
        ink: line
            .ink
            .iter()
            .map(|(x, y, color)| (x + dx, *y, *color))
            .collect(),
    }
}

fn block(document: &Document, index: usize) -> &Paragraph {
    let Block::Paragraph(paragraph) = &document.blocks[index];
    paragraph
}

fn same_row(current: &Paragraph, next: &Paragraph) -> bool {
    current.flow.row != 0 && current.flow.row == next.flow.row && next.flow.cells > 1
}

fn same_section(current: &Paragraph, next: &Paragraph) -> bool {
    current.flow.section != 0
        && current.flow.section == next.flow.section
        && next.flow.columns > 1
        && next.flow.cells <= 1
}

fn new_page(pages: &mut Vec<Page>, y: &mut f32) {
    pages.push(Page { lines: Vec::new() });
    *y = 0.0;
}

fn push_line(pages: &mut [Page], line: PlacedLine) {
    pages.last_mut().unwrap().lines.push(line);
}
