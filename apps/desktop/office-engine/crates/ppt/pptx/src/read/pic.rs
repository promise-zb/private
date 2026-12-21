//! 幻灯片里的图片：关系、坐标和媒体字节。

use std::collections::HashMap;
use std::fs::File;
use std::io::Read;

use ppt_model::EmuBox;
use quick_xml::events::{BytesStart, Event};
use quick_xml::name::QName;
use quick_xml::Reader;
use zip::ZipArchive;

use crate::PptxError;

pub(super) fn media_of(
    archive: &mut ZipArchive<File>,
    rels: &str,
    slide: &str,
) -> HashMap<String, Vec<u8>> {
    let mut media = HashMap::new();
    let mut reader = Reader::from_str(rels);
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) | Ok(Event::Empty(event))
                if local(event.name()).as_slice() == b"Relationship" =>
            {
                let Some(id) = attr(&event, b"Id") else {
                    continue;
                };
                let Some(target) = attr(&event, b"Target") else {
                    continue;
                };
                if !is_image(&target) {
                    continue;
                }
                let path = join_slide(slide, &target);
                if let Ok(bytes) = read_bytes(archive, &path) {
                    media.insert(id, bytes);
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    media
}

pub(super) fn pictures(xml: &str, media: &HashMap<String, Vec<u8>>) -> Vec<(EmuBox, Vec<u8>)> {
    let mut reader = Reader::from_str(xml);
    let mut out = Vec::new();
    let mut depth = 0i32;
    let mut place = EmuBox {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
    };
    let mut embed = String::new();
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) | Ok(Event::Empty(event)) => {
                let name = local(event.name());
                match name.as_slice() {
                    b"pic" => {
                        depth += 1;
                        if depth == 1 {
                            place = EmuBox {
                                x: 0,
                                y: 0,
                                width: 0,
                                height: 0,
                            };
                            embed.clear();
                        }
                    }
                    b"blip" if depth > 0 => {
                        if let Some(id) = attr(&event, b"embed") {
                            embed = id;
                        }
                    }
                    b"off" if depth > 0 => {
                        place.x = attr_i64(&event, b"x").unwrap_or(0);
                        place.y = attr_i64(&event, b"y").unwrap_or(0);
                    }
                    b"ext" if depth > 0 => {
                        place.width = attr_i64(&event, b"cx").unwrap_or(0);
                        place.height = attr_i64(&event, b"cy").unwrap_or(0);
                    }
                    _ => {}
                }
            }
            Ok(Event::End(event)) if local(event.name()).as_slice() == b"pic" => {
                depth -= 1;
                if depth == 0 {
                    if let Some(bytes) = media.get(&embed) {
                        if place.width > 0 && place.height > 0 {
                            out.push((place, bytes.clone()));
                        }
                    }
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    out
}

fn is_image(target: &str) -> bool {
    let lower = target.to_ascii_lowercase();
    lower.ends_with(".png")
        || lower.ends_with(".jpg")
        || lower.ends_with(".jpeg")
        || lower.ends_with(".gif")
        || lower.ends_with(".webp")
        || lower.ends_with(".bmp")
}

fn join_slide(slide: &str, target: &str) -> String {
    let target = target.trim_start_matches('/');
    if target.starts_with("ppt/") {
        return target.to_string();
    }
    let folder = slide
        .rsplit_once('/')
        .map(|(head, _)| head)
        .unwrap_or("ppt");
    let mut parts: Vec<&str> = folder.split('/').collect();
    for piece in target.split('/') {
        if piece == ".." {
            parts.pop();
        } else if piece != "." && !piece.is_empty() {
            parts.push(piece);
        }
    }
    parts.join("/")
}

fn read_bytes(archive: &mut ZipArchive<File>, name: &str) -> Result<Vec<u8>, PptxError> {
    let mut entry = archive.by_name(name)?;
    let mut bytes = Vec::new();
    entry.read_to_end(&mut bytes)?;
    Ok(bytes)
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
