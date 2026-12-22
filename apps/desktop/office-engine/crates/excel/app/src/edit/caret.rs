//! 预览里点选格子、表头和工作表标签。

use super::super::{paint, App};

impl App {
    pub(in super::super) fn press_at(&mut self, x: f32, y: f32) {
        let hit = self.hit(x, y);
        if let paint::Hit::Cell(at) = hit {
            self.cursor = at;
            if !self.modifiers.shift_key() {
                self.anchor = at;
            }
            self.selecting = true;
            self.reveal();
        } else {
            match hit {
                paint::Hit::Sheet(index) => {
                    self.sheet = index;
                    self.book.set_active(index);
                    self.reset_view();
                }
                paint::Hit::Column(column) => self.begin_column_filter(column),
                _ => {}
            }
        }
        self.wake_caret();
        self.request_redraw();
    }
}
