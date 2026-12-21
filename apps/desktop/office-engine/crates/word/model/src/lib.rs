//! Word 文档模型和编辑操作。排版、绘制、docx 都不在这里。

mod document;
mod flow;
mod session;

pub use document::{
    Align, Block, Document, Face, LineRule, PageSetup, Paragraph, ParagraphFormat, Picture,
    Position, Span,
};
pub use flow::Flow;
pub use session::{Look, ParaStyle, Session};
