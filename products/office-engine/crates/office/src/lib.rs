//! 一个窗口里切换文字、表格和演示。三个产品互不引用，由这里拼在一起。

mod desk;
mod home;
mod ink;
mod recent;

pub use desk::run;
