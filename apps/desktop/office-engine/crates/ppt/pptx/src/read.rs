//! 读 presentation.xml 和每页里的文本框。

use std::fs::File;
use std::io::Read;
use std::path::Path;

use ppt_model::{Align, Deck, EmuBox, Slide, TextStyle};
use quick_xml::events::{BytesStart, Event};
use quick_xml::name::QName;
use quick_xml::Reader;
use zip::ZipArchive;

use crate::PptxError;

pub fn load(path: &Path) -> Result<Deck, PptxError> {
    let file = File::open(path)?;
    let mut archive = ZipArchive::new(file)?;
    let presentation = read_xml(&mut archive, "ppt/presentation.xml")?;
    let rels = read_xml(&mut archive, "ppt/_rels/presentation.xml.rels").unwrap_or_default();
    let (width, height, ids) = read_presentation(&presentation);
    let targets = relationships(&rels);
    let mut slides = Vec::new();
    for id in ids {
        let Some(target) = targets
            .iter()
            .find(|(rid, _)| rid == &id)
            .map(|(_, path)| path)
        else {
            continue;
        };
        let xml = read_xml(&mut archive, target)?;
        let mut slide = Slide::empty();
        for (place, text, style) in read_slide(&xml) {
            slide.add_text_box(place, text);
            slide.set_style(slide.shapes().len() - 1, style);
        }
        slides.push(slide);
    }
    let mut deck = Deck::new();
    deck.set_size(width, height);
    if !slides.is_empty() {
        deck.replace_slides(slides);
    }
    Ok(deck)
}

fn read_xml(archive: &mut ZipArchive<File>, name: &str) -> Result<String, PptxError> {
    let mut entry = archive.by_name(name)?;
    let mut xml = String::new();
    entry.read_to_string(&mut xml)?;
    Ok(xml)
}

fn read_presentation(xml: &str) -> (i64, i64, Vec<String>) {
    let mut width = 0;
    let mut height = 0;
    let mut ids = Vec::new();
    let mut reader = Reader::from_str(xml);
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) | Ok(Event::Empty(event)) => {
                let name = local(event.name());
                match name.as_slice() {
                    b"sldSz" => {
                        width = attr_i64(&event, b"cx").unwrap_or(width);
                        height = attr_i64(&event, b"cy").unwrap_or(height);
                    }
                    b"sldId" => {
                        if let Some(id) = rel_id(&event) {
                            ids.push(id);
                        }
                    }
                    _ => {}
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    (width, height, ids)
}

fn relationships(xml: &str) -> Vec<(String, String)> {
    let mut pairs = Vec::new();
    let mut reader = Reader::from_str(xml);
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) | Ok(Event::Empty(event))
                if local(event.name()).as_slice() == b"Relationship" =>
            {
                if let (Some(id), Some(target)) = (attr(&event, b"Id"), attr(&event, b"Target")) {
                    pairs.push((id, join_ppt(&target)));
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    pairs
}

fn read_slide(xml: &str) -> Vec<(EmuBox, String, TextStyle)> {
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
            ),
            Ok(Event::Text(text)) if in_text => {
                current.push_str(&text.unescape().unwrap_or_default());
            }
            Ok(Event::End(event)) => {
                let name = local(event.name());
                match name.as_slice() {
                    b"t" => in_text = false,
                    b"p" if depth > 0 => paragraphs.push(std::mem::take(&mut current)),
                    b"sp" => {
                        depth -= 1;
                        if depth == 0 && saw {
                            if !current.is_empty() {
                                paragraphs.push(std::mem::take(&mut current));
                            }
                            shapes.push((place, paragraphs.join("\n"), style));
                        }
                    }
                    _ => {}
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    shapes
}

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
) {
    let name = local(event.name());
    match name.as_slice() {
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
            }
            *depth += 1;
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
}

fn rel_id(event: &BytesStart<'_>) -> Option<String> {
    for attribute in event.attributes().flatten() {
        if attribute.key.local_name().as_ref() != b"id" {
            continue;
        }
        let Ok(value) = attribute.unescape_value() else {
            continue;
        };
        if value.chars().any(|ch| ch.is_ascii_alphabetic()) {
            return Some(value.to_string());
        }
    }
    None
}

fn join_ppt(target: &str) -> String {
    let target = target.trim_start_matches('/');
    if target.starts_with("ppt/") {
        target.to_string()
    } else {
        format!("ppt/{target}")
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
