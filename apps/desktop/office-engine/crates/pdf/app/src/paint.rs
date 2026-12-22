//! 把当前 PDF 页画到窗口，上方留出翻页栏。

use std::sync::Arc;

use hayro::hayro_interpret::InterpreterSettings;
use hayro::vello_cpu::color::palette::css::WHITE;
use hayro::{render, PixmapSettings, RenderCache, RenderSettings};
use winit::window::Window;

use super::ink;
use super::App;

pub(super) struct Surface {
    #[allow(dead_code)]
    pub(super) context: softbuffer::Context<Arc<Window>>,
    pub(super) surface: softbuffer::Surface<Arc<Window>, Arc<Window>>,
}

#[derive(Clone)]
pub(super) struct PageInk {
    pub width: u32,
    pub height: u32,
    pub pixels: Vec<u32>,
}

impl App {
    pub(super) fn paint(&mut self) {
        let Some(window) = self.window.clone() else {
            return;
        };
        let size = window.inner_size();
        let scale = self.scale();
        self.ensure_page(scale);
        let bar = 36.0 * scale;
        let status = format!(
            "第 {} / {} 页  {}",
            self.page + 1,
            self.pages.max(1),
            self.note
        );
        let mut glyphs = Vec::new();
        let mut x = 12.0 * scale;
        if self.embedded {
            self.glyphs.collect(
                &mut glyphs,
                "开始",
                13.0 * scale,
                (10.0 * scale) as i32,
                (8.0 * scale) as i32,
                0x001A1A1A,
            );
            x = 80.0 * scale;
        }
        for label in ["打开", "上一页", "下一页"] {
            self.glyphs.collect(
                &mut glyphs,
                label,
                12.0 * scale,
                x as i32,
                (10.0 * scale) as i32,
                0x001A1A1A,
            );
            x += 64.0 * scale;
        }
        self.glyphs.collect(
            &mut glyphs,
            &status,
            12.0 * scale,
            x as i32 + (8.0 * scale) as i32,
            (10.0 * scale) as i32,
            0x00555555,
        );
        let ink = self.ink.clone();
        let scroll = self.scroll;
        let Some(surface) = self.surface.as_mut() else {
            return;
        };
        present(
            surface,
            size.width,
            size.height,
            bar,
            scroll,
            ink.as_ref(),
            &glyphs,
        );
    }

    fn ensure_page(&mut self, scale: f32) {
        let Some(pdf) = self.pdf.as_ref() else {
            self.ink = None;
            return;
        };
        let key = (self.page, (scale * 100.0) as u16);
        if self.cache_key == Some(key) && self.ink.is_some() {
            return;
        }
        let Some(page) = pdf.pages().get(self.page) else {
            self.ink = None;
            return;
        };
        let cache = RenderCache::new();
        let pixmap = render(
            page,
            &cache,
            &InterpreterSettings::default(),
            &RenderSettings::default(),
            &PixmapSettings {
                x_scale: scale.max(1.0),
                y_scale: scale.max(1.0),
                bg_color: WHITE,
            },
        );
        self.ink = Some(PageInk {
            width: pixmap.width() as u32,
            height: pixmap.height() as u32,
            pixels: pixmap_pixels(&pixmap),
        });
        self.cache_key = Some(key);
    }
}

fn pixmap_pixels(pixmap: &hayro::vello_cpu::Pixmap) -> Vec<u32> {
    pixmap
        .data()
        .iter()
        .map(|pixel| {
            let red = pixel.r as u32;
            let green = pixel.g as u32;
            let blue = pixel.b as u32;
            (red << 16) | (green << 8) | blue
        })
        .collect()
}

#[allow(clippy::too_many_arguments)]
fn present(
    surface: &mut Surface,
    width: u32,
    height: u32,
    bar: f32,
    scroll: f32,
    ink: Option<&PageInk>,
    glyphs: &[(i32, i32, u32)],
) {
    let _ = surface.surface.resize(
        width.try_into().unwrap_or(std::num::NonZeroU32::MIN),
        height.try_into().unwrap_or(std::num::NonZeroU32::MIN),
    );
    let mut buffer = match surface.surface.buffer_mut() {
        Ok(buffer) => buffer,
        Err(_) => return,
    };
    for pixel in buffer.iter_mut() {
        *pixel = 0x00E6E6E6;
    }
    fill(
        &mut buffer,
        width as i32,
        height as i32,
        0,
        0,
        width as i32,
        bar as i32,
        0x00F7F7F7,
    );
    if let Some(ink) = ink {
        let x0 = ((width as f32 - ink.width as f32) / 2.0).max(0.0) as i32;
        let y0 = bar as i32 + 12 - scroll as i32;
        blit(&mut buffer, width, height, x0, y0, ink);
    }
    for (x, y, color) in glyphs {
        ink::blend(&mut buffer, width as i32, height as i32, *x, *y, *color);
    }
    let _ = buffer.present();
}

fn blit(buffer: &mut [u32], width: u32, height: u32, x0: i32, y0: i32, ink: &PageInk) {
    for y in 0..ink.height as i32 {
        let dest_y = y0 + y;
        if dest_y < 0 || dest_y >= height as i32 {
            continue;
        }
        for x in 0..ink.width as i32 {
            let dest_x = x0 + x;
            if dest_x < 0 || dest_x >= width as i32 {
                continue;
            }
            let src = ink.pixels[(y as u32 * ink.width + x as u32) as usize];
            buffer[(dest_y as u32 * width + dest_x as u32) as usize] = src;
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn fill(buffer: &mut [u32], stride: i32, height: i32, x: i32, y: i32, w: i32, h: i32, color: u32) {
    let x1 = (x + w).min(stride);
    let y1 = (y + h).min(height);
    for row in y.max(0)..y1.max(0) {
        let start = (row * stride + x.max(0)) as usize;
        let end = (row * stride + x1.max(0)) as usize;
        if let Some(span) = buffer.get_mut(start..end) {
            span.fill(color);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sample_pdf_first_page_has_ink() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../../../web/office/demo/public/sample.pdf");
        let bytes = std::fs::read(&path).expect("sample.pdf");
        let pdf = hayro::hayro_syntax::Pdf::new(bytes).expect("解析 sample.pdf");
        assert!(!pdf.pages().is_empty());
        let page = pdf.pages().first().expect("第一页");
        let cache = RenderCache::new();
        let pixmap = render(
            page,
            &cache,
            &InterpreterSettings::default(),
            &RenderSettings::default(),
            &PixmapSettings {
                x_scale: 1.0,
                y_scale: 1.0,
                bg_color: WHITE,
            },
        );
        assert!(pixmap.width() > 0 && pixmap.height() > 0);
        let pixels = pixmap_pixels(&pixmap);
        assert!(pixels.iter().any(|pixel| *pixel != 0x00FFFFFF));
    }
}
