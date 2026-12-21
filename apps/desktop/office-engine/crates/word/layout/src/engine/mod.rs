//! 段落整形和分页。命中测试和光栅在 view.rs。

mod band;
mod folio;
mod font;
mod pic;
mod place;
#[cfg(test)]
mod sample;
mod shape;
mod track;
mod view;

use std::cell::RefCell;

use cosmic_text::{FontSystem, SwashCache};
use word_model::{Block, Document};

pub use view::{caret_rect, hit, move_in_frame, selection_bands, Band, CaretRect, Motion, UiText};

pub struct LayoutEngine {
    fonts: FontSystem,
    swash: RefCell<SwashCache>,
    shaped: Vec<Option<Shaped>>,
    frame: Frame,
    key: Option<(u64, u32)>,
}

struct Shaped {
    generation: u64,
    width: i32,
    lines: Vec<ShapedLine>,
}

struct ShapedLine {
    byte_start: usize,
    byte_end: usize,
    height: f32,
    baseline: f32,
    pad: f32,
    glyphs: Vec<cosmic_text::LayoutGlyph>,
    rules: Vec<Rule>,
    ink: Vec<(i32, i32, u32)>,
}

#[derive(Clone, Copy, Debug)]
struct Rule {
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    color: u32,
}

#[derive(Clone, Debug)]
pub struct Frame {
    pub scale: f32,
    pub page_width: f32,
    pub page_height: f32,
    pub margin_left: f32,
    pub margin_top: f32,
    pub margin_right: f32,
    pub margin_bottom: f32,
    pub pages: Vec<Page>,
}

#[derive(Clone, Debug)]
pub struct Page {
    pub lines: Vec<PlacedLine>,
}

#[derive(Clone, Debug)]
pub struct PlacedLine {
    pub paragraph: usize,
    byte_start: usize,
    byte_end: usize,
    y: f32,
    height: f32,
    baseline: f32,
    pad: f32,
    glyphs: Vec<cosmic_text::LayoutGlyph>,
    ink: Vec<(i32, i32, u32)>,
}

impl LayoutEngine {
    pub fn new() -> Self {
        Self {
            fonts: FontSystem::new(),
            swash: RefCell::new(SwashCache::new()),
            shaped: Vec::new(),
            frame: Frame::blank(1.0),
            key: None,
        }
    }

    /// 文档和缩放都没变就直接返回。
    /// 变了的段落按 generation 单独整形，其它段落沿用上次的行。
    pub fn sync(&mut self, document: &Document, scale: f32) {
        let scale = if scale.is_finite() && scale > 0.0 {
            scale
        } else {
            1.0
        };
        let key = (document.stamp(), scale.to_bits());
        if self.key == Some(key) {
            return;
        }
        let page_width = shape::twip_to_px(document.page.width_twip, scale);
        let page_height = shape::twip_to_px(document.page.height_twip, scale);
        let margin_left = shape::twip_to_px(document.page.margin_left, scale);
        let margin_right = shape::twip_to_px(document.page.margin_right, scale);
        let margin_top = shape::twip_to_px(document.page.margin_top, scale);
        let margin_bottom = shape::twip_to_px(document.page.margin_bottom, scale);
        let content_width = (page_width - margin_left - margin_right).max(32.0);
        let content_height = (page_height - margin_top - margin_bottom).max(32.0);

        if self.shaped.len() != document.blocks.len() {
            self.shaped.clear();
            self.shaped.resize_with(document.blocks.len(), || None);
        }

        for (index, block) in document.blocks.iter().enumerate() {
            let Block::Paragraph(paragraph) = block;
            let measure = place::measure(paragraph, content_width, scale);
            let width_key = measure.round() as i32;
            let fresh = self.shaped[index].as_ref().is_some_and(|shaped| {
                shaped.generation == paragraph.generation && shaped.width == width_key
            });
            if fresh {
                continue;
            }
            let mut lines = if paragraph.picture.is_some() {
                pic::shape_picture(paragraph.picture.as_ref().unwrap(), scale)
            } else {
                shape::shape_paragraph(&mut self.fonts, paragraph, measure, scale)
            };
            for line in &mut lines {
                if line.ink.is_empty() {
                    line.ink = view::bake(&mut self.fonts, &self.swash, &line.glyphs, &line.rules);
                }
                line.rules.clear();
            }
            self.shaped[index] = Some(Shaped {
                generation: paragraph.generation,
                width: width_key,
                lines,
            });
        }

        let mut pages = place::pages(&self.shaped, document, scale, content_width, content_height);
        let header = shape_blocks(
            &mut self.fonts,
            &self.swash,
            &document.header,
            content_width,
            scale,
        );
        let footer = shape_blocks(
            &mut self.fonts,
            &self.swash,
            &document.footer,
            content_width,
            scale,
        );
        folio::attach(
            &mut pages,
            &header,
            &footer,
            margin_top,
            content_height,
            margin_bottom,
        );

        self.frame = Frame {
            scale,
            page_width,
            page_height,
            margin_left,
            margin_top,
            margin_right,
            margin_bottom,
            pages,
        };
        self.key = Some(key);
    }

    pub fn frame(&self) -> &Frame {
        &self.frame
    }
}

fn shape_blocks(
    fonts: &mut FontSystem,
    swash: &RefCell<SwashCache>,
    blocks: &[Block],
    content_width: f32,
    scale: f32,
) -> Vec<PlacedLine> {
    let mut lines = Vec::new();
    for (index, block) in blocks.iter().enumerate() {
        let Block::Paragraph(paragraph) = block;
        let measure = place::measure(paragraph, content_width, scale);
        let mut shaped = if paragraph.picture.is_some() {
            pic::shape_picture(paragraph.picture.as_ref().unwrap(), scale)
        } else {
            shape::shape_paragraph(fonts, paragraph, measure, scale)
        };
        for line in &mut shaped {
            if line.ink.is_empty() {
                line.ink = view::bake(fonts, swash, &line.glyphs, &line.rules);
            }
            line.rules.clear();
            lines.push(place::placed(line, index, 0.0, 0.0));
        }
    }
    lines
}

impl Default for LayoutEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl Frame {
    fn blank(scale: f32) -> Self {
        let document = Document::new();
        Self {
            scale,
            page_width: shape::twip_to_px(document.page.width_twip, scale),
            page_height: shape::twip_to_px(document.page.height_twip, scale),
            margin_left: shape::twip_to_px(document.page.margin_left, scale),
            margin_top: shape::twip_to_px(document.page.margin_top, scale),
            margin_right: shape::twip_to_px(document.page.margin_right, scale),
            margin_bottom: shape::twip_to_px(document.page.margin_bottom, scale),
            pages: vec![Page { lines: Vec::new() }],
        }
    }
}
