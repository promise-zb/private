//! 单独启动，或把已有窗口接进来，供统一应用切换。

use std::path::Path;
use std::sync::Arc;

use winit::event_loop::{ControlFlow, EventLoop};
use winit::window::Window;

use super::App;

pub fn run() {
    let event_loop = EventLoop::new().expect("事件循环");
    event_loop.set_control_flow(ControlFlow::Wait);
    let mut app = App::new();
    event_loop.run_app(&mut app).expect("窗口");
}

impl App {
    pub fn adopt(&mut self, window: Arc<Window>) {
        self.mount(window, "文字");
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

    pub fn blank(&mut self) {
        self.shortcut("n");
        self.refresh_title();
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
        window.set_title(&format!("文字 - {name}"));
    }

    pub fn open_path(&mut self, path: &Path) {
        match word_docx::load(path) {
            Ok(document) => {
                self.session.replace_document(document);
                self.path = Some(path.to_path_buf());
                self.note.clear();
                self.scroll = 0.0;
            }
            Err(error) => self.note = format!("打开失败：{error}"),
        }
        self.refresh_title();
        self.sync();
        self.request_redraw();
    }

    fn mount(&mut self, window: Arc<Window>, title: &str) {
        self.embedded = true;
        self.surface = None;
        window.set_title(title);
        window.set_ime_allowed(false);
        let context = softbuffer::Context::new(window.clone()).expect("绘图上下文");
        let surface = softbuffer::Surface::new(&context, window.clone()).expect("绘图表面");
        self.window = Some(window);
        self.refresh_title();
        self.surface = Some(super::Surface { context, surface });
        self.request_redraw();
    }
}
