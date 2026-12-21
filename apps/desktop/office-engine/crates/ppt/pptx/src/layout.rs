//! 从幻灯片版式里取出占位符位置和背景，补给页面上没写坐标的形状。

use ppt_model::EmuBox;
use quick_xml::events::{BytesStart, Event};
use quick_xml::name::QName;
use quick_xml::Reader;

pub(super) struct Holder {
    pub kind: String,
    pub idx: String,
    pub place: EmuBox,
}

pub(super) fn parse(xml: &str) -> (u32, Vec<Holder>) {
    let mut reader = Reader::from_str(xml);
    let mut holders = Vec::new();
    let mut background = 0u32;
    let mut in_bg = false;
    let mut depth = 0i32;
    let mut kind = String::new();
    let mut idx = String::new();
    let mut place = empty_box();
    let mut saw = false;
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) | Ok(Event::Empty(event)) => {
                let name = local(event.name());
                match name.as_slice() {
                    b"bg" | b"bgPr" => in_bg = true,
                    b"srgbClr" if in_bg => {
                        if let Some(color) = crate::color::color_of(&event, false) {
                            background = color;
                        }
                    }
                    b"schemeClr" if in_bg => {
                        if let Some(color) = crate::color::color_of(&event, true) {
                            background = color;
                        }
                    }
                    b"sp" => {
                        depth += 1;
                        if depth == 1 {
                            kind.clear();
                            idx.clear();
                            place = empty_box();
                            saw = false;
                        }
                    }
                    b"ph" if depth == 1 => {
                        kind = attr(&event, b"type").unwrap_or_else(|| "body".to_string());
                        idx = attr(&event, b"idx").unwrap_or_default();
                    }
                    b"off" if depth == 1 => {
                        place.x = attr_i64(&event, b"x").unwrap_or(0);
                        place.y = attr_i64(&event, b"y").unwrap_or(0);
                        saw = true;
                    }
                    b"ext" if depth == 1 => {
                        place.width = attr_i64(&event, b"cx").unwrap_or(0);
                        place.height = attr_i64(&event, b"cy").unwrap_or(0);
                    }
                    _ => {}
                }
            }
            Ok(Event::End(event)) => match local(event.name()).as_slice() {
                b"bg" => in_bg = false,
                b"sp" => {
                    if depth == 1 && saw && (!kind.is_empty() || !idx.is_empty()) {
                        holders.push(Holder {
                            kind: kind.clone(),
                            idx: idx.clone(),
                            place,
                        });
                    }
                    depth -= 1;
                }
                _ => {}
            },
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    (background, holders)
}

pub(super) fn find<'a>(holders: &'a [Holder], kind: &str, idx: &str) -> Option<&'a Holder> {
    if !idx.is_empty() {
        if let Some(found) = holders.iter().find(|holder| holder.idx == idx) {
            return Some(found);
        }
    }
    if !kind.is_empty() {
        return holders.iter().find(|holder| holder.kind == kind);
    }
    None
}

pub(super) fn rels_path(slide: &str) -> String {
    match slide.rsplit_once('/') {
        Some((dir, name)) => format!("{dir}/_rels/{name}.rels"),
        None => format!("_rels/{slide}.rels"),
    }
}

pub(super) fn layout_target(rels: &str) -> Option<String> {
    rel_target(rels, "slideLayout", join_ppt)
}

pub(super) fn master_target(rels: &str) -> Option<String> {
    rel_target(rels, "slideMaster", join_master)
}

fn rel_target(rels: &str, kind: &str, join: fn(&str) -> String) -> Option<String> {
    let mut reader = Reader::from_str(rels);
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) | Ok(Event::Empty(event))
                if local(event.name()).as_slice() == b"Relationship" =>
            {
                let ty = attr(&event, b"Type").unwrap_or_default();
                if ty.contains(kind) {
                    if let Some(target) = attr(&event, b"Target") {
                        return Some(join(&target));
                    }
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    None
}

fn join_ppt(target: &str) -> String {
    let target = target.trim_start_matches("../");
    if target.starts_with("ppt/") {
        target.to_string()
    } else if target.starts_with("slideLayouts/") {
        format!("ppt/{target}")
    } else {
        format!("ppt/slideLayouts/{target}")
    }
}

fn join_master(target: &str) -> String {
    let target = target.trim_start_matches("../");
    if target.starts_with("ppt/") {
        target.to_string()
    } else if target.starts_with("slideMasters/") {
        format!("ppt/{target}")
    } else {
        format!("ppt/slideMasters/{target}")
    }
}

fn empty_box() -> EmuBox {
    EmuBox {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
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
