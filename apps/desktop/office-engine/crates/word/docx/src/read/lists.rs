//! numbering.xml 里的抽象编号。项目符号保留原字符和字体。

use std::collections::HashMap;

use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;

use super::attr;

pub(super) struct Level {
    pub bullet: bool,
    pub start: u32,
    pub left: i32,
    pub hanging: i32,
    pub text: String,
    pub font: String,
}

pub(super) struct Lists {
    bind: HashMap<u32, u32>,
    levels: HashMap<(u32, u32), Level>,
    next: HashMap<(u32, u32), u32>,
}

impl Lists {
    pub(super) fn parse(xml: &str) -> Self {
        let mut lists = Self {
            bind: HashMap::new(),
            levels: HashMap::new(),
            next: HashMap::new(),
        };
        let mut reader = Reader::from_str(xml);
        reader.config_mut().trim_text(false);
        let mut abstract_id = 0u32;
        let mut num_id = 0u32;
        let mut ilvl = 0u32;
        let mut in_abstract = false;
        loop {
            match reader.read_event() {
                Ok(Event::Start(event)) | Ok(Event::Empty(event)) => {
                    let name = event.name().local_name().as_ref().to_vec();
                    match name.as_slice() {
                        b"abstractNum" => {
                            in_abstract = true;
                            abstract_id = attr_i32(&event, b"abstractNumId").max(0) as u32;
                        }
                        b"num" => num_id = attr_i32(&event, b"numId").max(0) as u32,
                        b"abstractNumId" => {
                            lists
                                .bind
                                .insert(num_id, attr_i32(&event, b"val").max(0) as u32);
                        }
                        b"lvl" if in_abstract => {
                            ilvl = attr_i32(&event, b"ilvl").max(0) as u32;
                            lists.levels.insert((abstract_id, ilvl), Level::blank());
                        }
                        b"start" if in_abstract => {
                            if let Some(level) = lists.levels.get_mut(&(abstract_id, ilvl)) {
                                level.start = attr_i32(&event, b"val").max(1) as u32;
                            }
                        }
                        b"numFmt" if in_abstract => {
                            if let Some(level) = lists.levels.get_mut(&(abstract_id, ilvl)) {
                                level.bullet = attr(&event, b"val").as_deref() == Some("bullet");
                            }
                        }
                        b"lvlText" if in_abstract => {
                            if let Some(level) = lists.levels.get_mut(&(abstract_id, ilvl)) {
                                if let Some(text) = attr(&event, b"val") {
                                    level.text = text;
                                }
                            }
                        }
                        b"rFonts" if in_abstract => {
                            if let Some(level) = lists.levels.get_mut(&(abstract_id, ilvl)) {
                                if let Some(font) = named_font(&event) {
                                    level.font = font;
                                }
                            }
                        }
                        b"ind" if in_abstract => {
                            if let Some(level) = lists.levels.get_mut(&(abstract_id, ilvl)) {
                                level.left = attr_i32(&event, b"left");
                                level.hanging = attr_i32(&event, b"hanging");
                            }
                        }
                        _ => {}
                    }
                }
                Ok(Event::End(event)) => {
                    if event.name().local_name().as_ref() == b"abstractNum" {
                        in_abstract = false;
                    }
                }
                Ok(Event::Eof) => break,
                Err(_) => break,
                _ => {}
            }
        }
        lists
    }

    pub(super) fn level(&self, num_id: u32) -> Option<&Level> {
        let abstract_id = self.bind.get(&num_id)?;
        self.levels.get(&(*abstract_id, 0))
    }

    /// 项目符号返回原字符和字体。数字编号返回 `1. `，字体空着表示沿用正文。
    pub(super) fn marker(&mut self, num_id: u32) -> Option<(String, String)> {
        let (bullet, start, text, font) = {
            let level = self.level(num_id)?;
            (
                level.bullet,
                level.start,
                level.text.clone(),
                level.font.clone(),
            )
        };
        if bullet {
            let text = if text.is_empty() {
                "•".to_string()
            } else {
                text
            };
            return Some((text, font));
        }
        let next = self.next.entry((num_id, 0)).or_insert(start);
        let current = *next;
        *next += 1;
        Some((format!("{current}. "), String::new()))
    }
}

impl Level {
    fn blank() -> Self {
        Self {
            bullet: false,
            start: 1,
            left: 0,
            hanging: 0,
            text: String::new(),
            font: String::new(),
        }
    }
}

fn named_font(event: &BytesStart<'_>) -> Option<String> {
    attr(event, b"ascii")
        .filter(|name| !name.is_empty())
        .or_else(|| attr(event, b"hAnsi").filter(|name| !name.is_empty()))
        .or_else(|| attr(event, b"eastAsia").filter(|name| !name.is_empty()))
}

fn attr_i32(event: &BytesStart<'_>, name: &[u8]) -> i32 {
    attr(event, name)
        .and_then(|value| value.parse().ok())
        .unwrap_or(0)
}
