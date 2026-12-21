//! xlsx 子集：工作表、共享字符串、数字、文本、布尔、错误和公式。

mod read;
mod styles;
mod write;

pub use read::load;
pub use write::save;

#[derive(Debug)]
pub enum XlsxError {
    Io(std::io::Error),
    Zip(zip::result::ZipError),
    Xml(String),
}

impl std::fmt::Display for XlsxError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            XlsxError::Io(error) => write!(formatter, "{error}"),
            XlsxError::Zip(error) => write!(formatter, "{error}"),
            XlsxError::Xml(error) => write!(formatter, "{error}"),
        }
    }
}

impl std::error::Error for XlsxError {}

impl From<std::io::Error> for XlsxError {
    fn from(error: std::io::Error) -> Self {
        XlsxError::Io(error)
    }
}

impl From<zip::result::ZipError> for XlsxError {
    fn from(error: zip::result::ZipError) -> Self {
        XlsxError::Zip(error)
    }
}
