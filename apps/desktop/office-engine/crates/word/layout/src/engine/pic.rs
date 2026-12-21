//! 把段落里的图片缩放到行盒，并光栅成像素。

use super::ShapedLine;

pub(super) fn shape_picture(picture: &word_model::Picture, scale: f32) -> Vec<ShapedLine> {
    let width = super::shape::twip_to_px(picture.width_twip, scale).max(8.0);
    let height = super::shape::twip_to_px(picture.height_twip, scale).max(8.0);
    vec![ShapedLine {
        byte_start: 0,
        byte_end: 0,
        height,
        baseline: 0.0,
        pad: 0.0,
        glyphs: Vec::new(),
        rules: Vec::new(),
        ink: raster(&picture.bytes, width, height),
    }]
}

fn raster(bytes: &[u8], width: f32, height: f32) -> Vec<(i32, i32, u32)> {
    let Ok(image) = image::load_from_memory(bytes) else {
        return Vec::new();
    };
    let rgba = image.to_rgba8();
    let src_w = rgba.width().max(1);
    let src_h = rgba.height().max(1);
    let dest_w = width.round().max(1.0) as u32;
    let dest_h = height.round().max(1.0) as u32;
    let mut pixels = Vec::new();
    for y in 0..dest_h {
        let sy = y * src_h / dest_h;
        for x in 0..dest_w {
            let sx = x * src_w / dest_w;
            let pixel = rgba.get_pixel(sx, sy).0;
            if pixel[3] == 0 {
                continue;
            }
            let color = ((pixel[3] as u32) << 24)
                | ((pixel[0] as u32) << 16)
                | ((pixel[1] as u32) << 8)
                | pixel[2] as u32;
            pixels.push((x as i32, y as i32, color));
        }
    }
    pixels
}
