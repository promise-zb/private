//! 段落排版和分页。每个段落单独整形，改一个段落不会重排整篇。

mod engine;

pub use engine::{
    caret_rect, hit, move_in_frame, selection_bands, Band, CaretRect, Frame, LayoutEngine, Motion,
    Page, PlacedLine, UiText,
};
