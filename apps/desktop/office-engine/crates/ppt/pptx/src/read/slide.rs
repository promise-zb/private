//! 读一页里的文本框、占位符和背景色。

use ppt_model::{Align, EmuBox, TextStyle};
use quick_xml::events::{BytesStart, Event};
use quick_xml::name::QName;
use quick_xml::Reader;

pub(super) fn read_slide(
    xml: &str,
    holders: &[crate::layout::Holder],
    skip_ph: bool,
) -> (u32, Vec<(EmuBox, String, TextStyle)>) {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(false);
    let mut shapes = Vec::new();
    let mut depth = 0i32;
    let mut place = EmuBox {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
    };
    let mut saw = false;
    let mut paragraphs = Vec::new();
    let mut current = String::new();
    let mut in_text = false;
    let mut style = TextStyle::body();
    let mut sized = false;
    let mut background = 0u32;
    let mut paint = Paint::None;
    let mut kind = String::new();
    let mut idx = String::new();
    let mut in_line = false;
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) => on_slide_tag(
                &event,
                false,
                &mut depth,
                &mut place,
                &mut saw,
                &mut paragraphs,
                &mut current,
                &mut in_text,
                &mut style,
                &mut sized,
                &mut background,
                &mut paint,
                &mut kind,
                &mut idx,
                &mut in_line,
            ),
            Ok(Event::Empty(event)) => on_slide_tag(
                &event,
                true,
                &mut depth,
                &mut place,
                &mut saw,
                &mut paragraphs,
                &mut current,
                &mut in_text,
                &mut style,
                &mut sized,
                &mut background,
                &mut paint,
                &mut kind,
                &mut idx,
                &mut in_line,
            ),
            Ok(Event::Text(text)) if in_text => {
                current.push_str(&text.unescape().unwrap_or_default());
            }
            Ok(Event::End(event)) => {
                let name = local(event.name());
                match name.as_slice() {
                    b"t" => in_text = false,
                    b"p" if depth > 0 => paragraphs.push(std::mem::take(&mut current)),
                    b"ln" => in_line = false,
                    b"sp" => {
                        depth -= 1;
                        if depth == 0 {
                            if !saw {
                                if let Some(holder) = crate::layout::find(holders, &kind, &idx) {
                                    place = holder.place;
                                    saw = place.width > 0 && place.height > 0;
                                }
                            }
                            if saw && !(skip_ph && (!kind.is_empty() || !idx.is_empty())) {
                                if !current.is_empty() {
                                    paragraphs.push(std::mem::take(&mut current));
                                }
                                shapes.push((place, paragraphs.join("\n"), style));
                            }
                        }
                    }
                    _ => {}
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    (background, shapes)
}

#[derive(Clone, Copy)]
enum Paint {
    None,
    Fill,
    Text,
    Back,
    Line,
}

#[allow(clippy::too_many_arguments)]
fn on_slide_tag(
    event: &BytesStart<'_>,
    empty: bool,
    depth: &mut i32,
    place: &mut EmuBox,
    saw: &mut bool,
    paragraphs: &mut Vec<String>,
    current: &mut String,
    in_text: &mut bool,
    style: &mut TextStyle,
    sized: &mut bool,
    background: &mut u32,
    paint: &mut Paint,
    kind: &mut String,
    idx: &mut String,
    in_line: &mut bool,
) {
    let name = local(event.name());
    match name.as_slice() {
        b"bg" | b"bgPr" => *paint = Paint::Back,
        b"spPr" if *depth > 0 => *paint = Paint::Fill,
        b"ln" if *depth > 0 => {
            *in_line = true;
            *paint = Paint::Line;
        }
        b"solidFill" if *depth > 0 && *in_line => *paint = Paint::Line,
        b"solidFill" if *depth > 0 && matches!(*paint, Paint::None) => *paint = Paint::Text,
        b"srgbClr" => apply_color(event, false, style, background, paint),
        b"schemeClr" => apply_color(event, true, style, background, paint),
        b"sp" if !empty => {
            if *depth == 0 {
                *place = EmuBox {
                    x: 0,
                    y: 0,
                    width: 0,
                    height: 0,
                };
                *saw = false;
                paragraphs.clear();
                current.clear();
                *style = TextStyle::body();
                *sized = false;
                *paint = Paint::None;
                kind.clear();
                idx.clear();
                *in_line = false;
            }
            *depth += 1;
        }
        b"ph" if *depth == 1 => {
            *kind = attr(event, b"type").unwrap_or_else(|| "body".to_string());
            *idx = attr(event, b"idx").unwrap_or_default();
        }
        b"off" if *depth == 1 => {
            place.x = attr_i64(event, b"x").unwrap_or(0);
            place.y = attr_i64(event, b"y").unwrap_or(0);
            *saw = true;
        }
        b"ext" if *depth == 1 => {
            place.width = attr_i64(event, b"cx").unwrap_or(0);
            place.height = attr_i64(event, b"cy").unwrap_or(0);
        }
        b"defRPr" | b"rPr" | b"endParaRPr" if *depth > 0 => {
            *paint = Paint::Text;
            read_run_style(event, style, sized, name.as_slice() == b"rPr");
        }
        b"p" | b"pPr" if *depth > 0 => {
            if let Some(align) = attr(event, b"algn") {
                style.align = match align.as_str() {
                    "ctr" => Align::Center,
                    "r" => Align::End,
                    "just" => Align::Justify,
                    _ => Align::Start,
                };
            }
            if name.as_slice() == b"p" && empty {
                paragraphs.push(String::new());
            }
        }
        b"t" if !empty => *in_text = true,
        b"br" if *depth > 0 => current.push('\n'),
        _ => {}
    }
}

fn read_run_style(event: &BytesStart<'_>, style: &mut TextStyle, sized: &mut bool, run: bool) {
    if let Some(sz) = attr_i64(event, b"sz") {
        if sz > 0 && (run || !*sized) {
            style.half_points = (sz / 50).clamp(1, 400) as u16;
            if run {
                *sized = true;
            }
        }
    }
    if let Some(flag) = attr(event, b"b") {
        style.bold = !matches!(flag.as_str(), "0" | "false" | "off");
    }
    if let Some(flag) = attr(event, b"i") {
        style.italic = !matches!(flag.as_str(), "0" | "false" | "off");
    }
}

fn apply_color(
    event: &BytesStart<'_>,
    scheme: bool,
    style: &mut TextStyle,
    background: &mut u32,
    paint: &mut Paint,
) {
    let Some(color) = crate::color::color_of(event, scheme) else {
        return;
    };
    match *paint {
        Paint::Fill => style.fill = color,
        Paint::Text => style.color = color,
        Paint::Back => *background = color,
        Paint::Line => {
            style.line = color;
            style.lined = true;
        }
        Paint::None => {}
    }
    if !matches!(*paint, Paint::Back) {
        *paint = Paint::None;
    }
}

fn local(name: QName<'_>) -> Vec<u8> {
    name.local_name().as_ref().to_vec()
}

fn attr(event: &BytesStart<'_>, name: &[u8]) -> Option<String> {
    event.attributes().flatten().find_map(|attribute| {
        if attribute.key.local_name().as_ref() == name {
            attribute
                .unescape_value()
                .ok()
                .map(|value| value.to_string())
        } else {
            None
        }
    })
}

fn attr_i64(event: &BytesStart<'_>, name: &[u8]) -> Option<i64> {
    attr(event, name).and_then(|value| value.parse().ok())
}
