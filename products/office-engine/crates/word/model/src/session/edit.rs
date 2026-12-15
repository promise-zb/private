//! 插入、删除、拆段、合并，以及选区上的粗体和斜体。

use crate::document::{
    apply_pieces, floor_boundary, insert_pieces, next_boundary, ordered, pieces_of, prev_boundary,
    Block, Face, Paragraph, Piece, Position,
};

use super::Session;

impl Session {
    pub fn backspace(&mut self) {
        if self.has_selection() {
            self.edit_undo(super::Burst::Delete);
            self.delete_selection();
            return;
        }
        if self.caret.offset == 0 {
            if self.caret.paragraph == 0 {
                return;
            }
            self.edit_undo(super::Burst::Delete);
            self.merge_with_previous();
            return;
        }
        let previous = prev_boundary(
            &self.document.paragraph(self.caret.paragraph).text,
            self.caret.offset,
        );
        self.edit_undo(super::Burst::Delete);
        let end = self.caret;
        self.caret.offset = previous;
        self.anchor = self.caret;
        self.delete_inside(self.caret, end);
    }

    pub fn delete_forward(&mut self) {
        if self.has_selection() {
            self.edit_undo(super::Burst::Delete);
            self.delete_selection();
            return;
        }
        let length = self.document.paragraph(self.caret.paragraph).text.len();
        if self.caret.offset >= length {
            if self.caret.paragraph + 1 >= self.document.paragraph_count() {
                return;
            }
            self.edit_undo(super::Burst::Delete);
            self.caret = Position {
                paragraph: self.caret.paragraph + 1,
                offset: 0,
            };
            self.merge_with_previous();
            return;
        }
        let next = next_boundary(
            &self.document.paragraph(self.caret.paragraph).text,
            self.caret.offset,
        );
        self.edit_undo(super::Burst::Delete);
        self.delete_inside(
            self.caret,
            Position {
                paragraph: self.caret.paragraph,
                offset: next,
            },
        );
    }

    pub(super) fn toggle_flag(&mut self, mark: Mark) {
        if !self.has_selection() {
            self.break_burst();
            let enable = !is_mark(&self.typing, mark);
            put_mark(&mut self.typing, mark, enable);
            return;
        }
        let (start, end) = ordered(self.anchor, self.caret);
        let enable = !range_all_set(&self.document, start, end, mark);
        self.restyle(|face| put_mark(face, mark, enable));
    }

    pub fn set_font(&mut self, font: &str) {
        let font = font.to_string();
        self.restyle(|face| face.font = font.clone());
    }

    pub fn set_half_points(&mut self, half_points: u16) {
        let half_points = half_points.clamp(16, 144);
        self.restyle(|face| face.half_points = half_points);
    }

    fn restyle(&mut self, mut apply: impl FnMut(&mut Face)) {
        self.break_burst();
        if !self.has_selection() {
            apply(&mut self.typing);
            return;
        }
        self.push_undo();
        let (start, end) = ordered(self.anchor, self.caret);
        let mut paragraph = start.paragraph;
        while paragraph <= end.paragraph {
            let from = if paragraph == start.paragraph {
                start.offset
            } else {
                0
            };
            let to = if paragraph == end.paragraph {
                end.offset
            } else {
                self.document.paragraph(paragraph).text.len()
            };
            let current = self.document.paragraph(paragraph).clone();
            let pieces = map_pieces(&pieces_of(&current), from, to, &mut apply);
            apply_pieces(self.document.blocks[paragraph].paragraph_mut(), pieces);
            paragraph += 1;
        }
        apply(&mut self.typing);
    }

    pub(super) fn insert_in_paragraph(&mut self, text: &str) {
        let face = self.typing.clone();
        let paragraph = self.document.blocks[self.caret.paragraph].paragraph_mut();
        let offset = floor_boundary(&paragraph.text, self.caret.offset);
        let pieces = insert_pieces(&pieces_of(paragraph), offset, text, face);
        apply_pieces(paragraph, pieces);
        self.caret.offset = offset + text.len();
        self.anchor = self.caret;
    }

    pub(super) fn split_at_caret(&mut self) {
        let index = self.caret.paragraph;
        let offset = floor_boundary(&self.document.paragraph(index).text, self.caret.offset);
        let current = self.document.paragraph(index).clone();
        let all = pieces_of(&current);
        let left = delete_pieces(&all, offset, current.text.len());
        let right = delete_pieces(&all, 0, offset);
        apply_pieces(self.document.blocks[index].paragraph_mut(), left);
        let mut next = Paragraph::empty();
        next.align = current.align;
        next.format = current.format;
        next.flow = current.flow;
        apply_pieces(&mut next, right);
        self.document
            .blocks
            .insert(index + 1, Block::Paragraph(next));
        self.caret = Position {
            paragraph: index + 1,
            offset: 0,
        };
        self.anchor = self.caret;
    }

    pub(super) fn merge_with_previous(&mut self) {
        let index = self.caret.paragraph;
        let Block::Paragraph(right) = self.document.blocks.remove(index);
        let join_at = self.document.paragraph(index - 1).text.len();
        let right_pieces = pieces_of(&right);
        let left = self.document.blocks[index - 1].paragraph_mut();
        let mut all = pieces_of(left);
        all.extend(right_pieces);
        apply_pieces(left, all);
        self.caret = Position {
            paragraph: index - 1,
            offset: join_at,
        };
        self.anchor = self.caret;
    }

    pub(super) fn delete_selection(&mut self) {
        if !self.has_selection() {
            return;
        }
        let (start, end) = ordered(self.anchor, self.caret);
        if start.paragraph == end.paragraph {
            self.delete_inside(start, end);
        } else {
            let end_paragraph = self.document.paragraph(end.paragraph).clone();
            let right = delete_pieces(&pieces_of(&end_paragraph), 0, end.offset);
            let start_len = self.document.paragraph(start.paragraph).text.len();
            self.delete_inside(
                start,
                Position {
                    paragraph: start.paragraph,
                    offset: start_len,
                },
            );
            self.document
                .blocks
                .drain(start.paragraph + 1..=end.paragraph);
            let left = self.document.blocks[start.paragraph].paragraph_mut();
            let mut all = pieces_of(left);
            all.extend(right);
            apply_pieces(left, all);
        }
        self.caret = start;
        self.anchor = start;
        self.clamp_caret();
    }

    fn delete_inside(&mut self, start: Position, end: Position) {
        let paragraph = self.document.blocks[start.paragraph].paragraph_mut();
        let pieces = delete_pieces(&pieces_of(paragraph), start.offset, end.offset);
        apply_pieces(paragraph, pieces);
    }
}

fn delete_pieces(pieces: &[Piece], start: usize, end: usize) -> Vec<Piece> {
    if start >= end {
        return pieces.to_vec();
    }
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

#[derive(Clone, Copy)]
pub(super) enum Mark {
    Bold,
    Italic,
    Underline,
    Strike,
}

fn is_mark(face: &Face, mark: Mark) -> bool {
    match mark {
        Mark::Bold => face.bold,
        Mark::Italic => face.italic,
        Mark::Underline => face.underline,
        Mark::Strike => face.strike,
    }
}

fn put_mark(face: &mut Face, mark: Mark, enable: bool) {
    match mark {
        Mark::Bold => face.bold = enable,
        Mark::Italic => face.italic = enable,
        Mark::Underline => face.underline = enable,
        Mark::Strike => face.strike = enable,
    }
}

fn map_pieces(
    pieces: &[Piece],
    start: usize,
    end: usize,
    apply: &mut impl FnMut(&mut Face),
) -> Vec<Piece> {
    if start >= end {
        return pieces.to_vec();
    }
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
            let mut face = piece.face.clone();
            apply(&mut face);
            out.push(Piece {
                text: piece.text[from..to].to_string(),
                face,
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

fn range_all_set(document: &crate::Document, start: Position, end: Position, mark: Mark) -> bool {
    let mut paragraph = start.paragraph;
    while paragraph <= end.paragraph {
        let current = document.paragraph(paragraph);
        let from = if paragraph == start.paragraph {
            start.offset
        } else {
            0
        };
        let to = if paragraph == end.paragraph {
            end.offset
        } else {
            current.text.len()
        };
        let mut cursor = 0;
        for piece in pieces_of(current) {
            let next = cursor + piece.text.len();
            if next > from && cursor < to && !is_mark(&piece.face, mark) {
                return false;
            }
            cursor = next;
        }
        paragraph += 1;
    }
    true
}

pub(super) fn face_before(document: &crate::Document, position: Position) -> Face {
    face_near(document, position, position.offset.saturating_sub(1))
}

pub(super) fn face_at(document: &crate::Document, position: Position) -> Face {
    let paragraph = document.paragraph(position.paragraph);
    let probe = position.offset.min(paragraph.text.len().saturating_sub(1));
    face_near(document, position, probe)
}

fn face_near(document: &crate::Document, position: Position, probe: usize) -> Face {
    let paragraph = document.paragraph(position.paragraph);
    if paragraph.text.is_empty() || paragraph.spans.is_empty() {
        return Face::body();
    }
    paragraph
        .spans
        .iter()
        .find(|span| probe >= span.start && probe < span.end)
        .map(|span| span.face.clone())
        .unwrap_or_else(Face::body)
}

#[cfg(test)]
mod tests {
    use super::super::Session;
    use crate::Position;

    #[test]
    fn selection_takes_font_and_size() {
        let mut session = Session::new();
        session.insert("abcd");
        session.anchor = Position {
            paragraph: 0,
            offset: 1,
        };
        session.caret = Position {
            paragraph: 0,
            offset: 3,
        };
        session.set_font("Arial");
        session.set_half_points(32);
        let paragraph = session.document.paragraph(0);
        assert_eq!(paragraph.spans[1].face.font, "Arial");
        assert_eq!(paragraph.spans[1].face.half_points, 32);
        assert_eq!(paragraph.spans[0].face.half_points, 24);
        session.anchor.offset = 3;
        session.caret.offset = 1;
        session.typing.half_points = 24;
        session.set_half_points(36);
        assert_eq!(session.typing.half_points, 36);
        assert_eq!(session.document.paragraph(0).spans[1].face.half_points, 36);
        session.undo();
        session.undo();
        session.undo();
        let restored = session.document.paragraph(0);
        assert_eq!(restored.spans.len(), 1);
        assert_eq!(restored.spans[0].face.font, "PingFang SC");
        assert_eq!(restored.spans[0].face.half_points, 24);
    }
}
