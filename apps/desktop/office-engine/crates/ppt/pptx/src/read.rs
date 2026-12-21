//! 读 presentation.xml 和每页里的文本框、图片。

#[path = "read/pic.rs"]
mod pic;
#[path = "read/slide.rs"]
mod slide;

use slide::read_slide;

use std::fs::File;
use std::io::Read;
use std::path::Path;

use ppt_model::{Deck, Slide};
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
        let rels = read_xml(&mut archive, &crate::layout::rels_path(target)).unwrap_or_default();
        let layout_path = crate::layout::layout_target(&rels);
        let layout_xml = layout_path
            .as_ref()
            .and_then(|path| read_xml(&mut archive, path).ok())
            .unwrap_or_default();
        let layout_rels = layout_path
            .as_ref()
            .and_then(|path| read_xml(&mut archive, &crate::layout::rels_path(path)).ok())
            .unwrap_or_default();
        let master_path = crate::layout::master_target(&layout_rels);
        let master_xml = master_path
            .as_ref()
            .and_then(|path| read_xml(&mut archive, path).ok())
            .unwrap_or_default();
        let master_rels = master_path
            .as_ref()
            .and_then(|path| read_xml(&mut archive, &crate::layout::rels_path(path)).ok())
            .unwrap_or_default();
        let (layout_bg, holders) = crate::layout::parse(&layout_xml);
        let (master_bg, _) = crate::layout::parse(&master_xml);
        let media = pic::media_of(&mut archive, &rels, target);
        let layout_media = layout_path
            .as_ref()
            .map(|path| pic::media_of(&mut archive, &layout_rels, path))
            .unwrap_or_default();
        let master_media = master_path
            .as_ref()
            .map(|path| pic::media_of(&mut archive, &master_rels, path))
            .unwrap_or_default();
        let mut slide = Slide::empty();
        let (background, shapes) = read_slide(&xml, &holders, false);
        slide.background = if background != 0 {
            background
        } else if layout_bg != 0 {
            layout_bg
        } else {
            master_bg
        };
        for xml_part in [master_xml.as_str(), layout_xml.as_str()] {
            let (_, decor) = read_slide(xml_part, &[], true);
            for (place, text, style) in decor {
                slide.add_text_box(place, text);
                slide.set_style(slide.shapes().len() - 1, style);
            }
        }
        for (place, bytes) in pic::pictures(&master_xml, &master_media) {
            slide.add_picture(place, bytes);
        }
        for (place, bytes) in pic::pictures(&layout_xml, &layout_media) {
            slide.add_picture(place, bytes);
        }
        for (place, text, style) in shapes {
            slide.add_text_box(place, text);
            slide.set_style(slide.shapes().len() - 1, style);
        }
        for (place, bytes) in pic::pictures(&xml, &media) {
            slide.add_picture(place, bytes);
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
