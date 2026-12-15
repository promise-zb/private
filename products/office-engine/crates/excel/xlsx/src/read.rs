//! 读 xl/workbook.xml、sharedStrings 和 worksheet。

use std::fs::File;
use std::io::Read;
use std::path::Path;

use excel_model::{CellRef, Sheet, Value, Workbook};
use quick_xml::events::{BytesStart, Event};
use quick_xml::name::QName;
use quick_xml::Reader;
use zip::ZipArchive;

use crate::XlsxError;

pub fn load(path: &Path) -> Result<Workbook, XlsxError> {
    let file = File::open(path)?;
    let mut archive = ZipArchive::new(file)?;
    let workbook_xml = read_xml(&mut archive, "xl/workbook.xml")?;
    let rels = read_xml(&mut archive, "xl/_rels/workbook.xml.rels").unwrap_or_default();
    let strings = match read_xml(&mut archive, "xl/sharedStrings.xml") {
        Ok(xml) => shared_strings(&xml),
        Err(_) => Vec::new(),
    };
    let mut book = Workbook::new();
    let listed = sheets_of(&workbook_xml, &rels);
    if listed.is_empty() {
        return Err(XlsxError::Xml("workbook 里没有工作表".to_string()));
    }
    let mut sheets = Vec::new();
    for (name, target) in listed {
        let xml = read_xml(&mut archive, &target)?;
        sheets.push(sheet_from_xml(&name, &xml, &strings)?);
    }
    book.sheet_mut(0).name = sheets[0].name.clone();
    book.sheet_mut(0).copy_cells_from(sheets[0].cells());
    for sheet in sheets.into_iter().skip(1) {
        let index = book.add_sheet(&sheet.name);
        book.sheet_mut(index).copy_cells_from(sheet.cells());
    }
    Ok(book)
}

fn read_xml(archive: &mut ZipArchive<File>, name: &str) -> Result<String, XlsxError> {
    let mut entry = archive.by_name(name)?;
    let mut xml = String::new();
    entry.read_to_string(&mut xml)?;
    Ok(xml)
}

fn sheets_of(workbook: &str, rels: &str) -> Vec<(String, String)> {
    let mut targets = Vec::new();
    let mut reader = Reader::from_str(rels);
    loop {
        match reader.read_event() {
            Ok(Event::Empty(event)) | Ok(Event::Start(event))
                if local(event.name()).as_slice() == b"Relationship" =>
            {
                if let (Some(id), Some(target)) = (attr(&event, b"Id"), attr(&event, b"Target")) {
                    targets.push((id, join_xl(&target)));
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    let mut sheets = Vec::new();
    let mut reader = Reader::from_str(workbook);
    loop {
        match reader.read_event() {
            Ok(Event::Empty(event)) | Ok(Event::Start(event))
                if local(event.name()).as_slice() == b"sheet" =>
            {
                let name = attr(&event, b"name").unwrap_or_else(|| "Sheet".to_string());
                let id = attr(&event, b"id").unwrap_or_default();
                if let Some((_, target)) = targets.iter().find(|(rid, _)| rid == &id) {
                    sheets.push((name, target.clone()));
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    sheets
}

fn shared_strings(xml: &str) -> Vec<String> {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(false);
    let mut items = Vec::new();
    let mut current = String::new();
    let mut in_item = false;
    let mut in_text = false;
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) if local(event.name()).as_slice() == b"si" => {
                in_item = true;
                current.clear();
            }
            Ok(Event::End(event)) if local(event.name()).as_slice() == b"si" => {
                items.push(std::mem::take(&mut current));
                in_item = false;
            }
            Ok(Event::Start(event)) if in_item && local(event.name()).as_slice() == b"t" => {
                in_text = true
            }
            Ok(Event::Empty(event)) if in_item && local(event.name()).as_slice() == b"t" => {}
            Ok(Event::Text(text)) if in_text => {
                current.push_str(&text.unescape().unwrap_or_default());
            }
            Ok(Event::End(event)) if local(event.name()).as_slice() == b"t" => in_text = false,
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    items
}

struct RawCell {
    at: CellRef,
    kind: String,
    formula: Option<String>,
    text: String,
}

fn sheet_from_xml(name: &str, xml: &str, strings: &[String]) -> Result<Sheet, XlsxError> {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(false);
    let mut sheet = Sheet::new(name);
    let mut raw: Option<RawCell> = None;
    let mut slot = String::new();
    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) if local(event.name()).as_slice() == b"c" => {
                raw = Some(begin_cell(&event));
                slot.clear();
            }
            Ok(Event::Empty(event)) if local(event.name()).as_slice() == b"c" => {
                let cell = begin_cell(&event);
                store_cell(&mut sheet, cell, strings);
            }
            Ok(Event::Start(event)) | Ok(Event::Empty(event)) => {
                let name = local(event.name()).to_vec();
                if matches!(name.as_slice(), b"f" | b"v" | b"t") {
                    slot.clear();
                }
            }
            Ok(Event::Text(text)) => {
                slot.push_str(&text.unescape().unwrap_or_default());
            }
            Ok(Event::End(event)) => {
                let name = local(event.name());
                match name.as_slice() {
                    b"f" => {
                        if let Some(cell) = raw.as_mut() {
                            let formula = std::mem::take(&mut slot).trim().to_string();
                            cell.formula = Some(if formula.starts_with('=') {
                                formula
                            } else {
                                format!("={formula}")
                            });
                        }
                    }
                    b"v" | b"t" => {
                        if let Some(cell) = raw.as_mut() {
                            cell.text = std::mem::take(&mut slot);
                        }
                    }
                    b"c" => {
                        if let Some(cell) = raw.take() {
                            store_cell(&mut sheet, cell, strings);
                        }
                    }
                    _ => {}
                }
            }
            Ok(Event::Eof) => break,
            Err(error) => return Err(XlsxError::Xml(error.to_string())),
            _ => {}
        }
    }
    Ok(sheet)
}

fn begin_cell(event: &BytesStart<'_>) -> RawCell {
    RawCell {
        at: attr(event, b"r")
            .as_deref()
            .and_then(CellRef::from_a1)
            .unwrap_or(CellRef { column: 0, row: 0 }),
        kind: attr(event, b"t").unwrap_or_default(),
        formula: None,
        text: String::new(),
    }
}

fn store_cell(sheet: &mut Sheet, cell: RawCell, strings: &[String]) {
    let value = match cell.kind.as_str() {
        "s" => {
            let index = cell.text.parse::<usize>().unwrap_or(usize::MAX);
            Value::Text(strings.get(index).cloned().unwrap_or_default())
        }
        "b" => Value::Bool(cell.text == "1" || cell.text.eq_ignore_ascii_case("true")),
        "e" => Value::Error(if cell.text.is_empty() {
            "#VALUE!".to_string()
        } else {
            cell.text
        }),
        "str" | "inlineStr" => Value::Text(cell.text),
        _ if cell.text.is_empty() => Value::Empty,
        _ => cell
            .text
            .parse()
            .map(Value::Number)
            .unwrap_or(Value::Text(cell.text)),
    };
    if value == Value::Empty && cell.formula.is_none() {
        return;
    }
    sheet.set_cell(cell.at, value, cell.formula);
}

fn join_xl(target: &str) -> String {
    let target = target.trim_start_matches('/');
    if target.starts_with("xl/") {
        target.to_string()
    } else {
        format!("xl/{target}")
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
