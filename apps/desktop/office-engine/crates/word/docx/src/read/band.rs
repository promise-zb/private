//! 读页眉和页脚部件，正文解析仍走 document.xml。

use std::fs::File;
use std::io::Read;

use quick_xml::events::Event;
use quick_xml::name::QName;
use quick_xml::Reader;
use word_model::Document;
use zip::ZipArchive;

use crate::styles::StyleSet;
use crate::DocxError;

pub(super) fn attach(
    archive: &mut ZipArchive<File>,
    document_xml: &str,
    styles: &StyleSet,
    numbering: &str,
    theme: &super::theme::Theme,
    document: &mut Document,
) -> Result<(), DocxError> {
    let rels = read_xml(archive, "word/_rels/document.xml.rels").unwrap_or_default();
    let header = part_target(document_xml, "headerReference").and_then(|id| rel_target(&rels, &id));
    let footer = part_target(document_xml, "footerReference").and_then(|id| rel_target(&rels, &id));
    if let Some(path) = header {
        document.header = read_part(archive, &path, styles, numbering, theme)?;
    }
    if let Some(path) = footer {
        document.footer = read_part(archive, &path, styles, numbering, theme)?;
    }
    Ok(())
}

fn read_part(
    archive: &mut ZipArchive<File>,
    path: &str,
    styles: &StyleSet,
    numbering: &str,
    theme: &super::theme::Theme,
) -> Result<Vec<word_model::Block>, DocxError> {
    let xml = read_xml(archive, path)?;
    let rels_path = rels_of(path);
    let rels = read_xml(archive, &rels_path).unwrap_or_default();
    let media = media_of(archive, &rels, path);
    let mut document = super::parse_document(&xml, styles, numbering, theme, &media)?;
    if document.blocks.len() == 1 && document.paragraph(0).text.is_empty() {
        document.blocks.clear();
    }
    Ok(document.blocks)
}

fn part_target(xml: &str, kind: &str) -> Option<String> {
    let mut reader = Reader::from_str(xml);
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) | Ok(Event::Empty(event))
                if local(event.name()) == kind.as_bytes() =>
            {
                if let Some(id) = attr_id(&event) {
                    return Some(id);
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    None
}

fn rel_target(rels: &str, id: &str) -> Option<String> {
    let mut reader = Reader::from_str(rels);
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) | Ok(Event::Empty(event))
                if local(event.name()).as_slice() == b"Relationship" =>
            {
                if attr(&event, b"Id").as_deref() == Some(id) {
                    return attr(&event, b"Target").map(|target| join_word(&target));
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    None
}

fn media_of(
    archive: &mut ZipArchive<File>,
    rels: &str,
    part: &str,
) -> std::collections::HashMap<String, Vec<u8>> {
    let mut media = std::collections::HashMap::new();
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
                let path = join_part(part, &target);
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

fn rels_of(part: &str) -> String {
    match part.rsplit_once('/') {
        Some((dir, name)) => format!("{dir}/_rels/{name}.rels"),
        None => format!("_rels/{part}.rels"),
    }
}

fn join_word(target: &str) -> String {
    let target = target.trim_start_matches('/');
    if target.starts_with("word/") {
        target.to_string()
    } else {
        format!("word/{target}")
    }
}

fn join_part(part: &str, target: &str) -> String {
    if target.starts_with('/') {
        return target.trim_start_matches('/').to_string();
    }
    let dir = part.rsplit_once('/').map(|(dir, _)| dir).unwrap_or("word");
    let mut stack: Vec<&str> = dir.split('/').collect();
    for piece in target.split('/') {
        if piece == ".." {
            stack.pop();
        } else if piece != "." && !piece.is_empty() {
            stack.push(piece);
        }
    }
    stack.join("/")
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

fn attr(event: &quick_xml::events::BytesStart<'_>, name: &[u8]) -> Option<String> {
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

fn attr_id(event: &quick_xml::events::BytesStart<'_>) -> Option<String> {
    attr(event, b"id")
}
