//! 页面、段落和一段里的字符格式。光标和撤销不在这里。

use unicode_segmentation::UnicodeSegmentation;

/// A4，页边距 1 英寸。单位是 twip（1/1440 英寸），和 docx 一致。
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PageSetup {
    pub width_twip: i32,
    pub height_twip: i32,
    pub margin_top: i32,
    pub margin_right: i32,
    pub margin_bottom: i32,
    pub margin_left: i32,
}

impl PageSetup {
    pub fn a4() -> Self {
        Self {
            width_twip: 11906,
            height_twip: 16838,
            margin_top: 1440,
            margin_right: 1440,
            margin_bottom: 1440,
            margin_left: 1440,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Align {
    Start,
    Center,
    End,
    Justify,
}

/// 半磅字号：24 = 12pt。颜色是 0xRRGGBB。
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Face {
    pub font: String,
    pub half_points: u16,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub strike: bool,
    pub color: u32,
    /// 字间距，twip。正数拉开。
    pub spacing: i32,
    /// 字符宽度百分比，100 为原宽。
    pub width: u16,
    /// 相对基线的偏移，半磅。正数上移。
    pub rise: i16,
}

impl Face {
    pub fn body() -> Self {
        Self {
            font: "PingFang SC".to_string(),
            half_points: 24,
            bold: false,
            italic: false,
            underline: false,
            strike: false,
            color: 0,
            spacing: 0,
            width: 100,
            rise: 0,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Span {
    pub start: usize,
    pub end: usize,
    pub face: Face,
}

/// 间距和缩进用 twip。line 为 0 表示沿用整形出来的行高。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ParagraphFormat {
    pub space_before: i32,
    pub space_after: i32,
    pub line: i32,
    pub line_rule: LineRule,
    pub indent_left: i32,
    pub indent_right: i32,
    pub indent_first: i32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LineRule {
    Auto,
    Exact,
    AtLeast,
}

impl ParagraphFormat {
    pub fn body() -> Self {
        Self {
            space_before: 0,
            space_after: 160,
            line: 0,
            line_rule: LineRule::Auto,
            indent_left: 0,
            indent_right: 0,
            indent_first: 0,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Paragraph {
    pub align: Align,
    pub format: ParagraphFormat,
    pub text: String,
    pub spans: Vec<Span>,
    pub generation: u64,
    pub flow: crate::Flow,
}

impl Paragraph {
    pub fn empty() -> Self {
        Self {
            align: Align::Start,
            format: ParagraphFormat::body(),
            text: String::new(),
            spans: Vec::new(),
            generation: 1,
            flow: crate::Flow::plain(),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Block {
    Paragraph(Paragraph),
}

impl Block {
    pub fn generation(&self) -> u64 {
        match self {
            Block::Paragraph(paragraph) => paragraph.generation,
        }
    }

    pub(crate) fn paragraph_mut(&mut self) -> &mut Paragraph {
        match self {
            Block::Paragraph(paragraph) => paragraph,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Document {
    pub page: PageSetup,
    pub blocks: Vec<Block>,
}

impl Document {
    pub fn new() -> Self {
        Self {
            page: PageSetup::a4(),
            blocks: vec![Block::Paragraph(Paragraph::empty())],
        }
    }

    pub fn paragraph_count(&self) -> usize {
        self.blocks.len()
    }

    pub fn paragraph(&self, index: usize) -> &Paragraph {
        match &self.blocks[index] {
            Block::Paragraph(paragraph) => paragraph,
        }
    }

    pub fn stamp(&self) -> u64 {
        let mut hash = mix(self.blocks.len() as u64, self.page.width_twip as u64);
        hash = mix(hash, self.page.height_twip as u64);
        hash = mix(hash, self.page.margin_top as u64);
        hash = mix(hash, self.page.margin_right as u64);
        hash = mix(hash, self.page.margin_bottom as u64);
        hash = mix(hash, self.page.margin_left as u64);
        for block in &self.blocks {
            let Block::Paragraph(paragraph) = block;
            hash = mix(hash, paragraph.generation);
            hash = mix(hash, align_id(paragraph.align));
            hash = mix(hash, paragraph.format.space_before as u64);
            hash = mix(hash, paragraph.format.space_after as u64);
            hash = mix(hash, paragraph.format.line as u64);
            hash = mix(hash, line_rule_id(paragraph.format.line_rule));
            hash = mix(hash, paragraph.format.indent_left as u64);
            hash = mix(hash, paragraph.format.indent_right as u64);
            hash = mix(hash, paragraph.format.indent_first as u64);
            hash = mix(hash, paragraph.flow.stamp());
            hash = mix(hash, paragraph.spans.len() as u64);
            for byte in paragraph.text.as_bytes() {
                hash = mix(hash, *byte as u64);
            }
        }
        hash
    }
}

fn mix(hash: u64, value: u64) -> u64 {
    hash.wrapping_mul(31).wrapping_add(value)
}

fn align_id(align: Align) -> u64 {
    match align {
        Align::Start => 1,
        Align::Center => 2,
        Align::End => 3,
        Align::Justify => 4,
    }
}

fn line_rule_id(rule: LineRule) -> u64 {
    match rule {
        LineRule::Auto => 1,
        LineRule::Exact => 2,
        LineRule::AtLeast => 3,
    }
}

impl Default for Document {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Position {
    pub paragraph: usize,
    pub offset: usize,
}

impl Position {
    pub fn start() -> Self {
        Self {
            paragraph: 0,
            offset: 0,
        }
    }
}

#[derive(Clone)]
pub(crate) struct Piece {
    pub(crate) text: String,
    pub(crate) face: Face,
}

pub(crate) fn pieces_of(paragraph: &Paragraph) -> Vec<Piece> {
    if paragraph.text.is_empty() {
        return Vec::new();
    }
    if paragraph.spans.is_empty() {
        return vec![Piece {
            text: paragraph.text.clone(),
            face: Face::body(),
        }];
    }
    paragraph
        .spans
        .iter()
        .filter(|span| span.end > span.start && span.end <= paragraph.text.len())
        .map(|span| Piece {
            text: paragraph.text[span.start..span.end].to_string(),
            face: span.face.clone(),
        })
        .collect()
}

pub(crate) fn apply_pieces(paragraph: &mut Paragraph, pieces: Vec<Piece>) {
    let mut text = String::new();
    let mut spans: Vec<Span> = Vec::new();
    for piece in pieces {
        if piece.text.is_empty() {
            continue;
        }
        if let Some(span) = spans.last_mut() {
            let same = span.end == text.len()
                && span.face.bold == piece.face.bold
                && span.face.italic == piece.face.italic
                && span.face.underline == piece.face.underline
                && span.face.strike == piece.face.strike
                && span.face.half_points == piece.face.half_points
                && span.face.color == piece.face.color
                && span.face.font == piece.face.font
                && span.face.spacing == piece.face.spacing
                && span.face.width == piece.face.width
                && span.face.rise == piece.face.rise;
            if same {
                text.push_str(&piece.text);
                span.end = text.len();
                continue;
            }
        }
        let start = text.len();
        text.push_str(&piece.text);
        spans.push(Span {
            start,
            end: text.len(),
            face: piece.face,
        });
    }
    paragraph.text = text;
    paragraph.spans = spans;
    paragraph.generation = paragraph.generation.wrapping_add(1);
}

pub(crate) fn insert_pieces(pieces: &[Piece], offset: usize, text: &str, face: Face) -> Vec<Piece> {
    let mut out = Vec::new();
    let mut cursor = 0;
    let mut inserted = false;
    for piece in pieces {
        let next = cursor + piece.text.len();
        if !inserted && offset <= next {
            let local = offset - cursor;
            let (left, right) = piece.text.split_at(local);
            if !left.is_empty() {
                out.push(Piece {
                    text: left.to_string(),
                    face: piece.face.clone(),
                });
            }
            out.push(Piece {
                text: text.to_string(),
                face: face.clone(),
            });
            if !right.is_empty() {
                out.push(Piece {
                    text: right.to_string(),
                    face: piece.face.clone(),
                });
            }
            inserted = true;
        } else {
            out.push(piece.clone());
        }
        cursor = next;
    }
    if !inserted {
        out.push(Piece {
            text: text.to_string(),
            face,
        });
    }
    out
}

pub(crate) fn ordered(a: Position, b: Position) -> (Position, Position) {
    if (a.paragraph, a.offset) <= (b.paragraph, b.offset) {
        (a, b)
    } else {
        (b, a)
    }
}

pub(crate) fn floor_boundary(text: &str, mut offset: usize) -> usize {
    if offset > text.len() {
        offset = text.len();
    }
    while offset > 0 && !text.is_char_boundary(offset) {
        offset -= 1;
    }
    offset
}

pub(crate) fn prev_boundary(text: &str, offset: usize) -> usize {
    let offset = floor_boundary(text, offset);
    let mut last = 0;
    for (index, _) in text.grapheme_indices(true) {
        if index >= offset {
            break;
        }
        last = index;
    }
    if offset == 0 {
        0
    } else {
        last
    }
}

pub(crate) fn next_boundary(text: &str, offset: usize) -> usize {
    let offset = floor_boundary(text, offset);
    for (index, grapheme) in text.grapheme_indices(true) {
        if index >= offset {
            return index + grapheme.len();
        }
    }
    text.len()
}
