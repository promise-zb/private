//! 段落拆成带格式的片段，以及插入、边界移动。

use unicode_segmentation::UnicodeSegmentation;

use super::{Face, Paragraph, Position, Span};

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
                && span.face.highlight == piece.face.highlight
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
