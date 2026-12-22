//! docx 的一个子集：段落、对齐、字体、字号、字间距、粗体、颜色、缩进、编号、表格行和页面。
//! 读 styles.xml 的 docDefaults、basedOn，以及 theme 里的东亚字体。页眉页脚另读对应部件。

mod read;
mod styles;
mod write;

pub use read::load;
pub use write::save;

#[derive(Debug)]
pub enum DocxError {
    Io(std::io::Error),
    Zip(zip::result::ZipError),
    Xml(String),
}

impl std::fmt::Display for DocxError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            DocxError::Io(error) => write!(formatter, "{error}"),
            DocxError::Zip(error) => write!(formatter, "{error}"),
            DocxError::Xml(error) => write!(formatter, "{error}"),
        }
    }
}

impl std::error::Error for DocxError {}

impl From<std::io::Error> for DocxError {
    fn from(error: std::io::Error) -> Self {
        DocxError::Io(error)
    }
}

impl From<zip::result::ZipError> for DocxError {
    fn from(error: zip::result::ZipError) -> Self {
        DocxError::Zip(error)
    }
}
