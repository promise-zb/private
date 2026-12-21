//! 文档关系里的图片，以及 drawing 上的尺寸。

use std::collections::HashMap;
use std::fs::File;
use std::io::Read;

use quick_xml::events::{BytesStart, Event};
use quick_xml::name::QName;
use quick_xml::Reader;
use word_model::Picture;
use zip::ZipArchive;

use crate::DocxError;

pub(super) fn load_media(
    archive: &mut ZipArchive<File>,
) -> Result<HashMap<String, Vec<u8>>, DocxError> {
    let rels = match read_xml(archive, "word/_rels/document.xml.rels") {
        Ok(xml) => xml,
        Err(_) => return Ok(HashMap::new()),
    };
    let mut media = HashMap::new();
    let mut reader = Reader::from_str(&rels);
    loop {
        match reader.read_event() {
            Ok(Event::Empty(event)) | Ok(Event::Start(event))
                if local(event.name()).as_slice() == b"Relationship" =>
            {
                let Some(id) = attr(&event, b"Id") else {
                    continue;
                };
                let Some(target) = attr(&event, b"Target") else {
                    continue;
                };
                if !target.contains("media/") && !is_image(&target) {
                    continue;
                }
                let Some(path) = media_zip_path(&target) else {
                    continue;
                };
                if let Ok(bytes) = read_bytes(archive, &path) {
                    media.insert(id, bytes);
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    Ok(media)
}

#[derive(Default)]
pub(super) struct Draw {
    pub embed: String,
    pub cx: i64,
    pub cy: i64,
}

impl Draw {
    pub(super) fn take(&mut self, media: &HashMap<String, Vec<u8>>) -> Option<Picture> {
        let bytes = media.get(&self.embed)?.clone();
        let picture = Picture {
            bytes,
            width_twip: emu_to_twip(self.cx).max(240),
            height_twip: emu_to_twip(self.cy).max(240),
        };
        *self = Self::default();
        Some(picture)
    }

    pub(super) fn note(&mut self, event: &BytesStart<'_>) {
        let name = local(event.name());
        if name.as_slice() == b"blip" {
            if let Some(id) = attr(event, b"embed") {
                self.embed = id;
            }
        }
        if name.as_slice() == b"imagedata" {
            if let Some(id) = attr(event, b"id") {
                self.embed = id;
            }
        }
        if name.as_slice() == b"extent" {
            self.cx = attr(event, b"cx").and_then(|v| v.parse().ok()).unwrap_or(0);
            self.cy = attr(event, b"cy").and_then(|v| v.parse().ok()).unwrap_or(0);
        }
    }
}

fn emu_to_twip(emu: i64) -> i32 {
    ((emu as f64) / 635.0).round() as i32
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

fn media_zip_path(target: &str) -> Option<String> {
    let target = target.trim().trim_start_matches('/');
    if target.is_empty() || target.contains("..") || target.contains('\\') {
        return None;
    }
    let path = if target.starts_with("word/") {
        target.to_string()
    } else {
        format!("word/{target}")
    };
    path.starts_with("word/media/").then_some(path)
}

fn read_xml(archive: &mut ZipArchive<File>, name: &str) -> Result<String, DocxError> {
    let mut entry = archive.by_name(name)?;
    let mut xml = String::new();
    entry.read_to_string(&mut xml)?;
    Ok(xml)
}

fn read_bytes(archive: &mut ZipArchive<File>, name: &str) -> Result<Vec<u8>, DocxError> {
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
