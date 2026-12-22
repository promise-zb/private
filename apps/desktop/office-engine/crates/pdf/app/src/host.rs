//! 单独启动，或把已有窗口接进来，供统一应用切换。

use std::path::Path;
use std::sync::Arc;

use winit::event_loop::{ControlFlow, EventLoop};
use winit::window::Window;

use super::paint::Surface;
use super::App;

pub fn run() {
    let event_loop = EventLoop::new().expect("事件循环");
    event_loop.set_control_flow(ControlFlow::Wait);
    let mut app = App::new();
    event_loop.run_app(&mut app).expect("窗口");
}

impl App {
    pub fn adopt(&mut self, window: Arc<Window>) {
        self.surface = None;
        self.embedded = true;
        window.set_title("PDF");
        window.set_ime_allowed(false);
        let context = softbuffer::Context::new(window.clone()).expect("绘图上下文");
        let surface = softbuffer::Surface::new(&context, window.clone()).expect("绘图表面");
        self.window = Some(window);
        self.surface = Some(Surface { context, surface });
        self.refresh_title();
        self.request_redraw();
    }

    pub fn attached(&self) -> bool {
        self.window.is_some()
    }

    pub fn release(&mut self) -> Option<Arc<Window>> {
        self.surface = None;
        self.window.take()
    }

    pub fn take_home(&mut self) -> bool {
        let go = self.home_request;
        self.home_request = false;
        go
    }

    pub fn document_path(&self) -> Option<&Path> {
        self.path.as_deref()
    }

    pub(super) fn refresh_title(&self) {
        let Some(window) = &self.window else {
            return;
        };
        let name = self
            .path
            .as_ref()
            .and_then(|path| path.file_name())
            .and_then(|name| name.to_str())
            .unwrap_or("未命名");
        window.set_title(&format!("PDF - {name}"));
    }

    pub fn open_path(&mut self, path: &Path) {
        match std::fs::read(path) {
            Ok(bytes) => match hayro::hayro_syntax::Pdf::new(bytes) {
                Ok(pdf) => {
                    self.pages = pdf.pages().len();
                    self.pdf = Some(pdf);
                    self.path = Some(path.to_path_buf());
                    self.page = 0;
                    self.scroll = 0.0;
                    self.note.clear();
                    self.cache_key = None;
                }
                Err(_) => self.note = "打开失败：不是有效的 PDF".to_string(),
            },
            Err(error) => self.note = format!("打开失败：{error}"),
        }
        self.refresh_title();
        self.request_redraw();
    }
}
