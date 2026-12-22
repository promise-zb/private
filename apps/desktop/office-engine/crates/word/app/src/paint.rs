//! 灰底、白页、选区、光标。工具栏在 bar.rs，输入事件在 main.rs。

use winit::dpi::{PhysicalPosition, PhysicalSize};
use word_layout::{caret_rect, hit, selection_bands, Band, CaretRect};
use word_model::Position;

use super::bar::BarView;
use crate::{App, Surface};

struct PageGeom {
    scale: f32,
    page_x: f32,
    top: f32,
    stacked: f32,
}

impl App {
    pub(super) fn reveal_caret(&mut self) {
        let geom = self.page_geom();
        let frame = self.engine.frame();
        let caret = caret_rect(frame, self.session.caret);
        let y = page_top(self.scroll, &geom, caret.page) + caret.y;
        let height = self
            .window
            .as_ref()
            .map(|window| window.inner_size().height as f32)
            .unwrap_or(800.0);
        if y < geom.top {
            self.scroll -= geom.top - y;
        } else if y + caret.height > height - 12.0 * geom.scale {
            self.scroll += y + caret.height - (height - 12.0 * geom.scale);
        }
        if self.scroll < 0.0 {
            self.scroll = 0.0;
        }
    }

    pub(super) fn hit_at(&mut self, position: PhysicalPosition<f64>) -> Position {
        self.engine.sync(&self.session.document, self.scale());
        let frame = self.engine.frame();
        let geom = self.page_geom();
        let y = position.y as f32 + self.scroll - geom.top;
        let last = frame.pages.len().saturating_sub(1);
        let page = if geom.stacked <= 1.0 {
            0
        } else {
            (y / geom.stacked).floor().clamp(0.0, last as f32) as usize
        };
        let y_in = (y - page as f32 * geom.stacked).clamp(0.0, frame.page_height);
        let x_in = position.x as f32 - geom.page_x;
        hit(frame, page, x_in, y_in)
    }

    pub(super) fn paint(&mut self) {
        let Some(window) = self.window.clone() else {
            return;
        };
        if self.surface.is_none() {
            return;
        }
        let size = window.inner_size();
        if size.width == 0 || size.height == 0 {
            return;
        }
        self.engine.sync(&self.session.document, self.scale());
        let geom = self.page_geom();
        let width = size.width;
        let height = size.height;
        let bar = self.draw_bar(width);
        let scene = self.scene(height, &geom);
        let Some(surface) = self.surface.as_mut() else {
            return;
        };
        let drew = present(
            surface,
            &scene,
            &geom,
            &bar,
            self.scroll,
            width,
            height,
            self.caret_on,
        );
        drop(window);
        if drew {
            self.place_ime(&geom);
        }
    }

    fn page_geom(&self) -> PageGeom {
        let frame = self.engine.frame();
        let scale = self.scale();
        let width = self
            .window
            .as_ref()
            .map(|window| window.inner_size().width as f32)
            .unwrap_or(frame.page_width);
        let gap = 16.0 * scale;
        PageGeom {
            scale,
            page_x: ((width - frame.page_width) / 2.0).max(16.0 * scale),
            top: super::bar::height(scale) + 16.0 * scale,
            stacked: frame.page_height + gap,
        }
    }

    fn place_ime(&self, geom: &PageGeom) {
        let Some(window) = &self.window else {
            return;
        };
        let caret = caret_rect(self.engine.frame(), self.session.caret);
        let page_y = page_top(self.scroll, geom, caret.page);
        window.set_ime_cursor_area(
            PhysicalPosition::new(geom.page_x + caret.x, page_y + caret.y),
            PhysicalSize::new(2.0, caret.height as f64),
        );
    }
}

fn page_top(scroll: f32, geom: &PageGeom, page: usize) -> f32 {
    geom.top + page as f32 * geom.stacked - scroll
}

struct Scene {
    page_width: f32,
    page_height: f32,
    scale: f32,
    page_count: usize,
    bands: Vec<Band>,
    caret: CaretRect,
    glyphs: Vec<(i32, i32, u32)>,
}

impl App {
    fn scene(&self, height: u32, geom: &PageGeom) -> Scene {
        let page_count = self.engine.frame().pages.len();
        let page_width = self.engine.frame().page_width;
        let page_height = self.engine.frame().page_height;
        let scale = self.engine.frame().scale;
        let mut glyphs = Vec::new();
        for index in 0..page_count {
            let page_y = page_top(self.scroll, geom, index);
            if page_y > height as f32 || page_y + page_height < 0.0 {
                continue;
            }
            let lines = self.engine.frame().pages[index].lines.len();
            for line in 0..lines {
                self.engine
                    .blit_line(index, line, geom.page_x, page_y, |x, y, color| {
                        glyphs.push((x, y, color));
                    });
            }
        }
        let anchor = self.session.anchor;
        let caret_at = self.session.caret;
        Scene {
            page_width,
            page_height,
            scale,
            page_count,
            bands: selection_bands(self.engine.frame(), anchor, caret_at),
            caret: caret_rect(self.engine.frame(), caret_at),
            glyphs,
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn present(
    surface: &mut Surface,
    scene: &Scene,
    geom: &PageGeom,
    bar: &BarView,
    scroll: f32,
    width: u32,
    height: u32,
    caret_on: bool,
) -> bool {
    surface
        .surface
        .resize(
            width.try_into().unwrap_or(std::num::NonZeroU32::MIN),
            height.try_into().unwrap_or(std::num::NonZeroU32::MIN),
        )
        .ok();
    let mut buffer = match surface.surface.buffer_mut() {
        Ok(buffer) => buffer,
        Err(_) => return false,
    };
    let stride = width as i32;
    let clip_top = bar.height.ceil() as i32;
    for pixel in buffer.iter_mut() {
        *pixel = 0x00E4E4E4;
    }
    for index in 0..scene.page_count {
        let page_y = page_top(scroll, geom, index);
        if page_y > height as f32 || page_y + scene.page_height < 0.0 {
            continue;
        }
        fill_rect(
            &mut buffer,
            stride,
            height as i32,
            clip_top,
            geom.page_x + 3.0 * geom.scale,
            page_y + 3.0 * geom.scale,
            scene.page_width,
            scene.page_height,
            0x00CFCFCF,
        );
        fill_rect(
            &mut buffer,
            stride,
            height as i32,
            clip_top,
            geom.page_x,
            page_y,
            scene.page_width,
            scene.page_height,
            0x00FFFFFF,
        );
    }
    for band in &scene.bands {
        let page_y = page_top(scroll, geom, band.page);
        fill_rect(
            &mut buffer,
            stride,
            height as i32,
            clip_top,
            geom.page_x + band.x,
            page_y + band.y,
            band.width,
            band.height,
            0x00C5DCF8,
        );
    }
    for (x, y, color) in &scene.glyphs {
        blend_at(&mut buffer, stride, clip_top, *x, *y, *color);
    }
    if caret_on {
        let page_y = page_top(scroll, geom, scene.caret.page);
        fill_rect(
            &mut buffer,
            stride,
            height as i32,
            clip_top,
            geom.page_x + scene.caret.x,
            page_y + scene.caret.y,
            scene.scale.max(1.0),
            scene.caret.height,
            0x00111111,
        );
    }
    for (x, y, w, h, color) in &bar.fills {
        fill_rect(
            &mut buffer,
            stride,
            height as i32,
            0,
            *x,
            *y,
            *w,
            *h,
            *color,
        );
    }
    for (x, y, color) in &bar.pixels {
        blend_at(&mut buffer, stride, 0, *x, *y, *color);
    }
    buffer.present().ok();
    true
}

#[allow(clippy::too_many_arguments)]
fn fill_rect(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    clip_top: i32,
    x: f32,
    y: f32,
    width: f32,
    rect_height: f32,
    color: u32,
) {
    let x0 = x.floor().max(0.0) as i32;
    let y0 = y.floor().max(clip_top as f32).max(0.0) as i32;
    let x1 = (x + width).ceil().min(stride as f32) as i32;
    let y1 = (y + rect_height).ceil().min(height as f32) as i32;
    if x0 >= x1 || y0 >= y1 {
        return;
    }
    for row in y0..y1 {
        let start = (row * stride + x0) as usize;
        let end = (row * stride + x1) as usize;
        if let Some(row) = buffer.get_mut(start..end) {
            row.fill(color);
        }
    }
}

fn blend_at(buffer: &mut [u32], stride: i32, clip_top: i32, x: i32, y: i32, color: u32) {
    if x < 0 || y < clip_top || x >= stride {
        return;
    }
    let index = (y * stride + x) as usize;
    let Some(pixel) = buffer.get_mut(index) else {
        return;
    };
    *pixel = blend(*pixel, color);
}

fn blend(dst: u32, src: u32) -> u32 {
    let alpha = (src >> 24) & 255;
    if alpha == 0 {
        return dst;
    }
    if alpha == 255 {
        return src & 0x00FF_FFFF;
    }
    let mix = |source: u32, dest: u32| (source * alpha + dest * (255 - alpha)) / 255;
    let red = mix((src >> 16) & 255, (dst >> 16) & 255);
    let green = mix((src >> 8) & 255, (dst >> 8) & 255);
    let blue = mix(src & 255, dst & 255);
    (red << 16) | (green << 8) | blue
}
