//! pptx 子集：幻灯片页面和文本框。母版和主题只写出打开文件所需的空壳。

mod color;
mod layout;
mod read;
mod write;

pub use read::load;
pub use write::save;

#[derive(Debug)]
pub enum PptxError {
    Io(std::io::Error),
    Zip(zip::result::ZipError),
    Xml(String),
}

impl std::fmt::Display for PptxError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            PptxError::Io(error) => write!(formatter, "{error}"),
            PptxError::Zip(error) => write!(formatter, "{error}"),
            PptxError::Xml(error) => write!(formatter, "{error}"),
        }
    }
}

impl std::error::Error for PptxError {}

impl From<std::io::Error> for PptxError {
    fn from(error: std::io::Error) -> Self {
        PptxError::Io(error)
    }
}

impl From<zip::result::ZipError> for PptxError {
    fn from(error: zip::result::ZipError) -> Self {
        PptxError::Zip(error)
    }
}
