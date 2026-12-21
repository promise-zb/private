//! 光标、选区和撤销。插字、删字、改格式在 edit.rs。标题和格式刷在 style.rs。

mod edit;
mod style;

pub use style::{Look, ParaStyle};

use crate::document::{
    floor_boundary, next_boundary, ordered, prev_boundary, Document, Face, Position,
};

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum Burst {
    Type,
    Delete,
}

struct Snapshot {
    document: Document,
    caret: Position,
    anchor: Position,
    typing: Face,
}

/// 光标、选区和输入格式。文档改动都走这里，方便撤销。
pub struct Session {
    pub document: Document,
    pub caret: Position,
    pub anchor: Position,
    pub typing: Face,
    pub preferred_x: Option<f32>,
    undo: Vec<Snapshot>,
    redo: Vec<Snapshot>,
    burst: Option<Burst>,
}

impl Session {
    pub fn new() -> Self {
        Self {
            document: Document::new(),
            caret: Position::start(),
            anchor: Position::start(),
            typing: Face::body(),
            preferred_x: None,
            undo: Vec::new(),
            redo: Vec::new(),
            burst: None,
        }
    }

    pub fn has_selection(&self) -> bool {
        self.caret != self.anchor
    }

    pub fn replace_document(&mut self, document: Document) {
        self.break_burst();
        self.push_undo();
        self.document = if document.blocks.is_empty() {
            Document::new()
        } else {
            document
        };
        self.caret = Position::start();
        self.anchor = Position::start();
        self.typing = Face::body();
        self.preferred_x = None;
        self.clamp_caret();
    }

    pub fn insert(&mut self, text: &str) {
        let text = text.replace("\r\n", "\n").replace('\r', "\n");
        if text.is_empty() {
            return;
        }
        self.edit_undo(Burst::Type);
        self.delete_selection();
        for (index, part) in text.split('\n').enumerate() {
            if index > 0 {
                self.split_at_caret();
            }
            if !part.is_empty() {
                self.insert_in_paragraph(part);
            }
        }
    }

    pub fn enter(&mut self) {
        self.edit_undo(Burst::Type);
        self.delete_selection();
        self.split_at_caret();
    }

    pub fn move_left(&mut self, select: bool) {
        self.break_burst();
        self.preferred_x = None;
        let paragraph = self.caret.paragraph;
        let offset = self.caret.offset;
        let next = if offset == 0 {
            if paragraph == 0 {
                self.caret
            } else {
                Position {
                    paragraph: paragraph - 1,
                    offset: self.document.paragraph(paragraph - 1).text.len(),
                }
            }
        } else {
            let previous = prev_boundary(&self.document.paragraph(paragraph).text, offset);
            Position {
                paragraph,
                offset: previous,
            }
        };
        self.caret = next;
        if !select {
            self.anchor = self.caret;
        }
        self.sample_typing();
    }

    pub fn move_right(&mut self, select: bool) {
        self.break_burst();
        self.preferred_x = None;
        let paragraph = self.caret.paragraph;
        let offset = self.caret.offset;
        let length = self.document.paragraph(paragraph).text.len();
        let next = if offset >= length {
            if paragraph + 1 >= self.document.paragraph_count() {
                self.caret
            } else {
                Position {
                    paragraph: paragraph + 1,
                    offset: 0,
                }
            }
        } else {
            let boundary = next_boundary(&self.document.paragraph(paragraph).text, offset);
            Position {
                paragraph,
                offset: boundary,
            }
        };
        self.caret = next;
        if !select {
            self.anchor = self.caret;
        }
        self.sample_typing();
    }

    pub fn set_caret(&mut self, position: Position, select: bool) {
        self.break_burst();
        self.preferred_x = None;
        self.caret = self.clamped(position);
        if !select {
            self.anchor = self.caret;
        }
        self.sample_typing();
    }

    pub fn place(&mut self, position: Position, select: bool, keep_x: bool) {
        self.break_burst();
        if !keep_x {
            self.preferred_x = None;
        }
        self.caret = self.clamped(position);
        if !select {
            self.anchor = self.caret;
        }
        self.sample_typing();
    }

    pub fn toggle_bold(&mut self) {
        self.toggle_flag(edit::Mark::Bold);
    }

    pub fn toggle_italic(&mut self) {
        self.toggle_flag(edit::Mark::Italic);
    }

    pub fn toggle_underline(&mut self) {
        self.toggle_flag(edit::Mark::Underline);
    }

    pub fn toggle_strike(&mut self) {
        self.toggle_flag(edit::Mark::Strike);
    }

    pub fn undo(&mut self) {
        self.break_burst();
        let Some(snapshot) = self.undo.pop() else {
            return;
        };
        self.redo.push(self.snapshot());
        self.restore(snapshot);
    }

    pub fn redo(&mut self) {
        self.break_burst();
        let Some(snapshot) = self.redo.pop() else {
            return;
        };
        self.undo.push(self.snapshot());
        self.restore(snapshot);
    }

    fn sample_typing(&mut self) {
        if self.has_selection() {
            let (start, _) = ordered(self.anchor, self.caret);
            self.typing = edit::face_at(&self.document, start);
        } else {
            self.typing = edit::face_before(&self.document, self.caret);
        }
    }

    pub fn selected_text(&self) -> String {
        if !self.has_selection() {
            return String::new();
        }
        let (start, end) = ordered(self.anchor, self.caret);
        let mut parts = Vec::new();
        for index in start.paragraph..=end.paragraph {
            let text = &self.document.paragraph(index).text;
            let from = if index == start.paragraph {
                start.offset
            } else {
                0
            };
            let to = if index == end.paragraph {
                end.offset
            } else {
                text.len()
            };
            let from = from.min(text.len());
            let to = to.min(text.len());
            parts.push(text.get(from..to).unwrap_or("").to_string());
        }
        parts.join("\n")
    }

    pub(super) fn edit_undo(&mut self, burst: Burst) {
        if self.burst == Some(burst) {
            self.redo.clear();
            return;
        }
        self.push_undo();
        self.burst = Some(burst);
    }

    pub(super) fn break_burst(&mut self) {
        self.burst = None;
    }

    pub(super) fn clamp_caret(&mut self) {
        self.caret = self.clamped(self.caret);
        self.anchor = self.clamped(self.anchor);
    }

    pub(super) fn clamped(&self, mut position: Position) -> Position {
        if self.document.blocks.is_empty() {
            return Position::start();
        }
        if position.paragraph >= self.document.paragraph_count() {
            position.paragraph = self.document.paragraph_count() - 1;
        }
        let len = self.document.paragraph(position.paragraph).text.len();
        position.offset = floor_boundary(
            &self.document.paragraph(position.paragraph).text,
            position.offset.min(len),
        );
        position
    }

    pub(super) fn push_undo(&mut self) {
        self.undo.push(self.snapshot());
        if self.undo.len() > 100 {
            self.undo.remove(0);
        }
        self.redo.clear();
    }

    fn snapshot(&self) -> Snapshot {
        Snapshot {
            document: self.document.clone(),
            caret: self.caret,
            anchor: self.anchor,
            typing: self.typing.clone(),
        }
    }

    fn restore(&mut self, snapshot: Snapshot) {
        self.document = snapshot.document;
        self.caret = snapshot.caret;
        self.anchor = snapshot.anchor;
        self.typing = snapshot.typing;
        self.preferred_x = None;
        self.clamp_caret();
    }
}

impl Default for Session {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::Session;
    use crate::{Position, Span};

    #[test]
    fn insert_splits_face_and_undoes() {
        let mut session = Session::new();
        session.insert("你好");
        session.toggle_bold();
        session.insert("世界");
        let paragraph = session.document.paragraph(0);
        assert_eq!(paragraph.text, "你好世界");
        assert!(!paragraph.spans[0].face.bold);
        assert!(paragraph.spans[1].face.bold);
        assert_eq!(paragraph.spans[1].text_range(), 6..12);
        session.undo();
        assert_eq!(session.document.paragraph(0).text, "你好");
        session.redo();
        assert_eq!(session.document.paragraph(0).text, "你好世界");
    }

    #[test]
    fn enter_and_backspace_join_paragraphs() {
        let mut session = Session::new();
        session.insert("甲");
        session.enter();
        session.insert("乙");
        assert_eq!(session.document.paragraph_count(), 2);
        session.move_left(false);
        session.backspace();
        assert_eq!(session.document.paragraph_count(), 1);
        assert_eq!(session.document.paragraph(0).text, "甲乙");
    }

    #[test]
    fn selection_bold_toggles_only_the_range() {
        let mut session = Session::new();
        session.insert("abcdef");
        session.anchor = Position {
            paragraph: 0,
            offset: 2,
        };
        session.caret = Position {
            paragraph: 0,
            offset: 4,
        };
        session.toggle_bold();
        let paragraph = session.document.paragraph(0);
        assert!(!paragraph.spans[0].face.bold);
        assert!(paragraph.spans[1].face.bold);
        assert_eq!(
            &paragraph.text[paragraph.spans[1].start..paragraph.spans[1].end],
            "cd"
        );
        session.toggle_bold();
        assert_eq!(session.document.paragraph(0).spans.len(), 1);
        assert!(!session.document.paragraph(0).spans[0].face.bold);
    }

    #[test]
    fn typing_burst_is_one_undo() {
        let mut session = Session::new();
        session.insert("你");
        session.insert("好");
        session.undo();
        assert_eq!(session.document.paragraph(0).text, "");
        session.insert("甲");
        session.enter();
        session.insert("乙");
        session.move_right(false);
        session.insert("丙");
        session.undo();
        assert_eq!(session.document.paragraph_count(), 2);
        assert_eq!(session.document.paragraph(1).text, "乙");
    }

    trait SpanText {
        fn text_range(&self) -> std::ops::Range<usize>;
    }

    impl SpanText for Span {
        fn text_range(&self) -> std::ops::Range<usize> {
            self.start..self.end
        }
    }
}
