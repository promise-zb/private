//! 同一个窗口里的开始页、文字、表格、演示和 PDF。

use std::path::{Path, PathBuf};
use std::sync::Arc;

use winit::application::ApplicationHandler;
use winit::dpi::LogicalSize;
use winit::event::WindowEvent;
use winit::event_loop::{ActiveEventLoop, ControlFlow, EventLoop};
use winit::window::{Window, WindowId};

use super::home::{Action, Home, Kind};

#[derive(Clone, Copy)]
enum Face {
    Home,
    Word,
    Excel,
    Ppt,
    Pdf,
}

pub fn run() {
    let event_loop = EventLoop::new().expect("事件循环");
    event_loop.set_control_flow(ControlFlow::Wait);
    let mut desk = Desk::new();
    event_loop.run_app(&mut desk).expect("窗口");
}

struct Desk {
    face: Face,
    home: Home,
    word: word_app::App,
    excel: excel_app::App,
    ppt: ppt_app::App,
    pdf: pdf_app::App,
    word_open: bool,
    excel_open: bool,
    ppt_open: bool,
    pdf_open: bool,
    noted: Option<PathBuf>,
}

impl Desk {
    fn new() -> Self {
        Self {
            face: Face::Home,
            home: Home::new(),
            word: word_app::App::new(),
            excel: excel_app::App::new(),
            ppt: ppt_app::App::new(),
            pdf: pdf_app::App::new(),
            word_open: false,
            excel_open: false,
            ppt_open: false,
            pdf_open: false,
            noted: None,
        }
    }

    fn show(&mut self, face: Face) {
        let window = match self.face {
            Face::Home => self.home.release(),
            Face::Word => self.word.release(),
            Face::Excel => self.excel.release(),
            Face::Ppt => self.ppt.release(),
            Face::Pdf => self.pdf.release(),
        };
        self.face = face;
        let Some(window) = window else {
            return;
        };
        match face {
            Face::Home => {
                self.home.set_back(
                    self.word_open,
                    self.excel_open,
                    self.ppt_open,
                    self.pdf_open,
                );
                self.home.adopt(window);
            }
            Face::Word => {
                self.word_open = true;
                self.word.adopt(window);
            }
            Face::Excel => {
                self.excel_open = true;
                self.excel.adopt(window);
            }
            Face::Ppt => {
                self.ppt_open = true;
                self.ppt.adopt(window);
            }
            Face::Pdf => {
                self.pdf_open = true;
                self.pdf.adopt(window);
            }
        }
    }

    fn follow(&mut self) {
        self.note_path();
        let back = match self.face {
            Face::Word => self.word.take_home(),
            Face::Excel => self.excel.take_home(),
            Face::Ppt => self.ppt.take_home(),
            Face::Pdf => self.pdf.take_home(),
            Face::Home => false,
        };
        if back {
            self.show(Face::Home);
            return;
        }
        if let Some(action) = self.home.take_action() {
            match action {
                Action::Back(kind) => self.show(face_of(kind)),
                Action::Open(path) => self.open_doc(&path),
                Action::Dialog => {}
            }
        }
        self.note_path();
    }

    fn open_doc(&mut self, path: &Path) {
        let Some(face) = face_of_path(path) else {
            self.home.fail("只能打开 docx、xlsx、pptx、pdf");
            return;
        };
        self.show(face);
        match face {
            Face::Word => self.word.open_path(path),
            Face::Excel => self.excel.open_path(path),
            Face::Ppt => self.ppt.open_path(path),
            Face::Pdf => self.pdf.open_path(path),
            Face::Home => {}
        }
        self.note_path();
    }

    fn note_path(&mut self) {
        let path = match self.face {
            Face::Word => self.word.document_path().map(Path::to_path_buf),
            Face::Excel => self.excel.document_path().map(Path::to_path_buf),
            Face::Ppt => self.ppt.document_path().map(Path::to_path_buf),
            Face::Pdf => self.pdf.document_path().map(Path::to_path_buf),
            Face::Home => None,
        };
        if path.is_some() && path != self.noted {
            if let Some(path) = path.clone() {
                self.home.remember(&path);
            }
            self.noted = path;
        }
    }

    fn attached(&self) -> bool {
        self.home.attached()
            || self.word.attached()
            || self.excel.attached()
            || self.ppt.attached()
            || self.pdf.attached()
    }
}

fn face_of(kind: Kind) -> Face {
    match kind {
        Kind::Word => Face::Word,
        Kind::Excel => Face::Excel,
        Kind::Ppt => Face::Ppt,
        Kind::Pdf => Face::Pdf,
    }
}

fn face_of_path(path: &Path) -> Option<Face> {
    match path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.to_ascii_lowercase())
        .as_deref()
    {
        Some("docx") => Some(Face::Word),
        Some("xlsx") => Some(Face::Excel),
        Some("pptx") => Some(Face::Ppt),
        Some("pdf") => Some(Face::Pdf),
        _ => None,
    }
}

impl ApplicationHandler for Desk {
    fn resumed(&mut self, event_loop: &ActiveEventLoop) {
        if self.attached() {
            return;
        }
        let attributes = Window::default_attributes()
            .with_title("Office")
            .with_inner_size(LogicalSize::new(1100.0, 720.0));
        let window = Arc::new(event_loop.create_window(attributes).expect("创建窗口"));
        window.set_ime_allowed(false);
        self.home.adopt(window);
        self.face = Face::Home;
    }

    fn window_event(&mut self, event_loop: &ActiveEventLoop, id: WindowId, event: WindowEvent) {
        if matches!(event, WindowEvent::CloseRequested) {
            event_loop.exit();
            return;
        }
        match self.face {
            Face::Home => self.home.on_event(&event),
            Face::Word => ApplicationHandler::window_event(&mut self.word, event_loop, id, event),
            Face::Excel => ApplicationHandler::window_event(&mut self.excel, event_loop, id, event),
            Face::Ppt => ApplicationHandler::window_event(&mut self.ppt, event_loop, id, event),
            Face::Pdf => ApplicationHandler::window_event(&mut self.pdf, event_loop, id, event),
        }
        self.follow();
    }

    fn about_to_wait(&mut self, event_loop: &ActiveEventLoop) {
        match self.face {
            Face::Word => ApplicationHandler::about_to_wait(&mut self.word, event_loop),
            Face::Excel => ApplicationHandler::about_to_wait(&mut self.excel, event_loop),
            Face::Home | Face::Ppt | Face::Pdf => event_loop.set_control_flow(ControlFlow::Wait),
        }
    }
}
