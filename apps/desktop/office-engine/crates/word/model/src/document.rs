//! 页面、段落和一段里的字符格式。光标和撤销不在这里。

mod text;

pub(crate) use text::{
    apply_pieces, floor_boundary, insert_pieces, next_boundary, ordered, pieces_of, prev_boundary,
    Piece,
};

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
    /// 高亮底色。0 表示没有。
    pub highlight: u32,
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
            highlight: 0,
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

/// 嵌入图片。宽高用 twip。
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Picture {
    pub bytes: Vec<u8>,
    pub width_twip: i32,
    pub height_twip: i32,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Paragraph {
    pub align: Align,
    pub format: ParagraphFormat,
    pub text: String,
    pub spans: Vec<Span>,
    pub generation: u64,
    pub flow: crate::Flow,
    pub picture: Option<Picture>,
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
            picture: None,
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
    pub header: Vec<Block>,
    pub footer: Vec<Block>,
}

impl Document {
    pub fn new() -> Self {
        Self {
            page: PageSetup::a4(),
            blocks: vec![Block::Paragraph(Paragraph::empty())],
            header: Vec::new(),
            footer: Vec::new(),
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
        for block in self.blocks.iter().chain(&self.header).chain(&self.footer) {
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
            if let Some(picture) = &paragraph.picture {
                hash = mix(hash, picture.bytes.len() as u64);
                hash = mix(hash, picture.width_twip as u64);
                hash = mix(hash, picture.height_twip as u64);
            }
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
