//! 标题、正文，以及格式刷要套用的字符和段落外观。

use crate::document::{apply_pieces, pieces_of, Align, Block, Face, ParagraphFormat, Piece};

use super::Session;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ParaStyle {
    Body,
    Heading1,
    Heading2,
    Heading3,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Look {
    pub face: Face,
    pub format: ParagraphFormat,
    pub align: Align,
}

impl Session {
    pub fn apply_para_style(&mut self, style: ParaStyle) {
        let look = style.look(&self.typing.font);
        self.paint_look(&look, true);
    }

    pub fn capture_look(&self) -> Look {
        let paragraph = self.document.paragraph(self.caret.paragraph);
        Look {
            face: self.typing.clone(),
            format: paragraph.format,
            align: paragraph.align,
        }
    }

    /// `whole` 为真时改整段文字，否则只改选区里的字。段落间距两种都会改。
    pub fn apply_look(&mut self, look: &Look) {
        self.paint_look(look, !self.has_selection());
    }

    pub fn set_align(&mut self, align: Align) {
        let (first, last) = self.touched_paragraphs();
        let changed = (first..=last).any(|index| self.document.paragraph(index).align != align);
        if !changed {
            return;
        }
        self.break_burst();
        self.push_undo();
        for index in first..=last {
            let mut paragraph = self.document.paragraph(index).clone();
            paragraph.align = align;
            paragraph.generation = paragraph.generation.wrapping_add(1);
            self.document.blocks[index] = Block::Paragraph(paragraph);
        }
    }

    fn paint_look(&mut self, look: &Look, whole: bool) {
        self.break_burst();
        self.push_undo();
        let (first, last) = self.touched_paragraphs();
        for index in first..=last {
            let len = self.document.paragraph(index).text.len();
            let (from, to) = self.char_span(index, len, whole);
            let mut paragraph = self.document.paragraph(index).clone();
            paragraph.format = look.format;
            paragraph.align = look.align;
            if !paragraph.text.is_empty() && from < to {
                let pieces = paint_pieces(&pieces_of(&paragraph), from, to, &look.face);
                apply_pieces(&mut paragraph, pieces);
            } else {
                paragraph.generation = paragraph.generation.wrapping_add(1);
            }
            self.document.blocks[index] = Block::Paragraph(paragraph);
        }
        self.typing = look.face.clone();
    }

    fn touched_paragraphs(&self) -> (usize, usize) {
        if !self.has_selection() {
            return (self.caret.paragraph, self.caret.paragraph);
        }
        let (start, end) = crate::document::ordered(self.anchor, self.caret);
        (start.paragraph, end.paragraph)
    }

    fn char_span(&self, index: usize, len: usize, whole: bool) -> (usize, usize) {
        if whole || !self.has_selection() {
            return (0, len);
        }
        let (start, end) = crate::document::ordered(self.anchor, self.caret);
        let from = if index == start.paragraph {
            start.offset.min(len)
        } else {
            0
        };
        let to = if index == end.paragraph {
            end.offset.min(len)
        } else {
            len
        };
        (from, to)
    }
}

impl ParaStyle {
    fn look(self, font: &str) -> Look {
        let (half_points, bold, before, after) = match self {
            ParaStyle::Body => (24, false, 0, 160),
            ParaStyle::Heading1 => (44, true, 360, 160),
            ParaStyle::Heading2 => (32, true, 280, 120),
            ParaStyle::Heading3 => (28, true, 200, 80),
        };
        let mut face = Face::body();
        face.font = font.to_string();
        face.half_points = half_points;
        face.bold = bold;
        let mut format = ParagraphFormat::body();
        format.space_before = before;
        format.space_after = after;
        Look {
            face,
            format,
            align: Align::Start,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            ParaStyle::Body => "正文",
            ParaStyle::Heading1 => "标题 1",
            ParaStyle::Heading2 => "标题 2",
            ParaStyle::Heading3 => "标题 3",
        }
    }
}

fn paint_pieces(pieces: &[Piece], start: usize, end: usize, face: &Face) -> Vec<Piece> {
    let mut out = Vec::new();
    let mut cursor = 0;
    for piece in pieces {
        let next = cursor + piece.text.len();
        if next <= start || cursor >= end {
            out.push(piece.clone());
        } else {
            if cursor < start {
                out.push(Piece {
                    text: piece.text[..start - cursor].to_string(),
                    face: piece.face.clone(),
                });
            }
            let from = start.max(cursor) - cursor;
            let to = end.min(next) - cursor;
            out.push(Piece {
                text: piece.text[from..to].to_string(),
                face: face.clone(),
            });
            if end < next {
                out.push(Piece {
                    text: piece.text[end - cursor..].to_string(),
                    face: piece.face.clone(),
                });
            }
        }
        cursor = next;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::super::Session;
    use super::ParaStyle;
    use crate::Align;

    #[test]
    fn heading_styles_the_whole_paragraph() {
        let mut session = Session::new();
        session.insert("标题");
        session.apply_para_style(ParaStyle::Heading1);
        let paragraph = session.document.paragraph(0);
        assert!(paragraph.spans[0].face.bold);
        assert_eq!(paragraph.spans[0].face.half_points, 44);
        assert_eq!(paragraph.format.space_before, 360);
        session.apply_para_style(ParaStyle::Body);
        let paragraph = session.document.paragraph(0);
        assert!(!paragraph.spans[0].face.bold);
        assert_eq!(paragraph.spans[0].face.half_points, 24);
    }

    #[test]
    fn align_changes_only_the_current_paragraph() {
        let mut session = Session::new();
        session.insert("甲");
        session.enter();
        session.insert("乙");
        session.set_align(Align::Center);
        assert_eq!(session.document.paragraph(0).align, Align::Start);
        assert_eq!(session.document.paragraph(1).align, Align::Center);
        session.undo();
        assert_eq!(session.document.paragraph(1).align, Align::Start);
    }
}
