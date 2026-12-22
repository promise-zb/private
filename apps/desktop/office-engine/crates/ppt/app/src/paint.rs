//! 把当前页居中画出来，选中的文本框描边。

use std::sync::Arc;

use ppt_layout::SlideFrame;
use winit::window::Window;

use super::App;

pub(super) struct Surface {
    #[allow(dead_code)]
    pub(super) context: softbuffer::Context<Arc<Window>>,
    pub(super) surface: softbuffer::Surface<Arc<Window>, Arc<Window>>,
}

struct Placement {
    x: f32,
    y: f32,
    scale: f32,
}

impl App {
    pub(super) fn paint(&mut self) {
        let Some(window) = self.window.clone() else {
            return;
        };
        let size = window.inner_size();
        let place = self.placement(size.width, size.height);
        let key = (
            self.slide,
            text_stamp(&self.deck, self.slide),
            (place.scale * 100.0) as u16,
        );
        if self.view_key != Some(key) {
            self.view_key = Some(key);
        }
        let frame = self.engine.layout(&self.deck, self.slide, place.scale);
        let status = format!(
            "第 {} / {} 页  {}",
            self.slide + 1,
            self.deck.slide_count(),
            self.note
        );
        let bar = super::bar::collect(self);
        let label = self.engine.label(&status, 14.0 * self.scale());
        let selected = self.selected;
        let scale = self.scale();
        let Some(surface) = self.surface.as_mut() else {
            return;
        };
        present(
            surface,
            size.width,
            size.height,
            &place,
            &frame,
            selected,
            &label,
            &bar,
            scale,
        );
    }

    pub(super) fn hit(&mut self, x: f32, y: f32) -> Option<usize> {
        let window = self.window.clone()?;
        let size = window.inner_size();
        let place = self.placement(size.width, size.height);
        let frame = self.engine.layout(&self.deck, self.slide, place.scale);
        let local_x = x - place.x;
        let local_y = y - place.y;
        frame
            .shapes
            .iter()
            .enumerate()
            .rev()
            .find_map(|(index, shape)| {
                let inside = local_x >= shape.x
                    && local_y >= shape.y
                    && local_x <= shape.x + shape.width
                    && local_y <= shape.y + shape.height;
                inside.then_some(index)
            })
    }

    fn placement(&self, width: u32, height: u32) -> Placement {
        let scale = self.scale();
        let bar = super::bar::height(scale);
        let status = 28.0 * scale;
        let margin = 28.0 * scale;
        let native_w = self.deck.width_emu as f32 / 914_400.0 * 96.0;
        let native_h = self.deck.height_emu as f32 / 914_400.0 * 96.0;
        let fit = ((width as f32 - margin * 2.0) / native_w)
            .min((height as f32 - bar - status - margin) / native_h)
            .clamp(0.15, 4.0);
        let slide_w = native_w * fit;
        let slide_h = native_h * fit;
        Placement {
            x: (width as f32 - slide_w) / 2.0,
            y: bar + ((height as f32 - bar - status - slide_h) / 2.0).max(0.0),
            scale: fit,
        }
    }
}

fn text_stamp(deck: &ppt_model::Deck, slide: usize) -> u64 {
    let mut hash = 0u64;
    for shape in deck.slide(slide).shapes() {
        match shape {
            ppt_model::Shape::TextBox { place, text, style } => {
                hash = hash
                    .wrapping_mul(131)
                    .wrapping_add(u64::from(style.half_points));
                hash = hash.wrapping_mul(131).wrapping_add(u64::from(style.bold));
                hash = hash.wrapping_mul(131).wrapping_add(place.x as u64);
                hash = hash.wrapping_mul(131).wrapping_add(text.len() as u64);
                for byte in text.bytes() {
                    hash = hash.wrapping_mul(131).wrapping_add(u64::from(byte));
                }
            }
            ppt_model::Shape::Picture { place, bytes } => {
                hash = hash.wrapping_mul(131).wrapping_add(place.x as u64);
                hash = hash.wrapping_mul(131).wrapping_add(bytes.len() as u64);
            }
        }
    }
    hash
}

#[allow(clippy::too_many_arguments)]
fn present(
    surface: &mut Surface,
    width: u32,
    height: u32,
    place: &Placement,
    frame: &SlideFrame,
    selected: Option<usize>,
    label: &[(i32, i32, u32)],
    bar: &super::bar::BarPaint,
    scale: f32,
) {
    let _ = surface.surface.resize(
        width.try_into().unwrap_or(std::num::NonZeroU32::MIN),
        height.try_into().unwrap_or(std::num::NonZeroU32::MIN),
    );
    let mut buffer = match surface.surface.buffer_mut() {
        Ok(buffer) => buffer,
        Err(_) => return,
    };
    let stride = width as i32;
    for pixel in buffer.iter_mut() {
        *pixel = 0x00E6E6E6;
    }
    fill(
        &mut buffer,
        stride,
        height as i32,
        place.x,
        place.y,
        frame.width,
        frame.height,
        if frame.background == 0 {
            0x00FFFFFF
        } else {
            frame.background
        },
    );
    for (index, shape) in frame.shapes.iter().enumerate() {
        if Some(index) == selected || shape.fill != 0 {
            let color = if Some(index) == selected {
                0x00D6E6FA
            } else {
                shape.fill
            };
            fill(
                &mut buffer,
                stride,
                height as i32,
                place.x + shape.x,
                place.y + shape.y,
                shape.width,
                shape.height,
                color,
            );
        }
        for (x, y, pixel) in &shape.ink {
            blend(
                &mut buffer,
                stride,
                height as i32,
                place.x as i32 + shape.x as i32 + x,
                place.y as i32 + shape.y as i32 + y,
                *pixel,
            );
        }
        if shape.lined {
            stroke(
                &mut buffer,
                stride,
                height as i32,
                place.x + shape.x,
                place.y + shape.y,
                shape.width,
                shape.height,
                shape.line,
            );
        }
    }
    for (x, y, pixel) in label {
        blend(
            &mut buffer,
            stride,
            height as i32,
            16 + x,
            height as i32 - 24 + y,
            *pixel,
        );
    }
    super::bar::draw(&mut buffer, stride, height as i32, scale, bar);
    let _ = buffer.present();
}

#[allow(clippy::too_many_arguments)]
fn stroke(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    color: u32,
) {
    fill(buffer, stride, height, x, y, w, 1.0, color);
    fill(buffer, stride, height, x, y + h - 1.0, w, 1.0, color);
    fill(buffer, stride, height, x, y, 1.0, h, color);
    fill(buffer, stride, height, x + w - 1.0, y, 1.0, h, color);
}

#[allow(clippy::too_many_arguments)]
pub(super) fn fill(
    buffer: &mut [u32],
    stride: i32,
    height: i32,
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    color: u32,
) {
    let x0 = x.floor().max(0.0) as i32;
    let y0 = y.floor().max(0.0) as i32;
    let x1 = (x + w).ceil().min(stride as f32) as i32;
    let y1 = (y + h).ceil().min(height as f32) as i32;
    for row in y0..y1 {
        let start = (row * stride + x0) as usize;
        let end = (row * stride + x1) as usize;
        if let Some(span) = buffer.get_mut(start..end) {
            span.fill(color);
        }
    }
}

pub(super) fn blend(buffer: &mut [u32], stride: i32, height: i32, x: i32, y: i32, color: u32) {
    if x < 0 || y < 0 || x >= stride || y >= height {
        return;
    }
    let Some(pixel) = buffer.get_mut((y * stride + x) as usize) else {
        return;
    };
    let alpha = (color >> 24) & 255;
    if alpha == 0 {
        return;
    }
    if alpha == 255 {
        *pixel = color & 0x00FF_FFFF;
        return;
    }
    let mix = |source: u32, dest: u32| (source * alpha + dest * (255 - alpha)) / 255;
    let red = mix((color >> 16) & 255, (*pixel >> 16) & 255);
    let green = mix((color >> 8) & 255, (*pixel >> 8) & 255);
    let blue = mix(color & 255, *pixel & 255);
    *pixel = (red << 16) | (green << 8) | blue;
}
