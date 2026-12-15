//! theme1.xml 里的主要字体和次要字体。东亚字体空着时用简体宋体那一档。

use quick_xml::events::Event;
use quick_xml::Reader;

#[derive(Clone, Debug, Default)]
pub(super) struct Theme {
    major_latin: String,
    minor_latin: String,
    major_east: String,
    minor_east: String,
}

impl Theme {
    pub(super) fn parse(xml: &str) -> Self {
        let mut theme = Self::default();
        let mut reader = Reader::from_str(xml);
        reader.config_mut().trim_text(false);
        let mut slot = Slot::None;
        loop {
            match reader.read_event() {
                Ok(Event::Start(event)) | Ok(Event::Empty(event)) => {
                    let name = event.name().local_name().as_ref().to_vec();
                    match name.as_slice() {
                        b"majorFont" => slot = Slot::Major,
                        b"minorFont" => slot = Slot::Minor,
                        b"latin" => theme.set_latin(slot, attr(&event, b"typeface")),
                        b"ea" => theme.set_east(slot, attr(&event, b"typeface"), false),
                        b"font" => {
                            if attr(&event, b"script").as_deref() == Some("Hans") {
                                theme.set_east(slot, attr(&event, b"typeface"), true);
                            }
                        }
                        _ => {}
                    }
                }
                Ok(Event::End(event)) => {
                    let name = event.name().local_name();
                    if name.as_ref() == b"majorFont" || name.as_ref() == b"minorFont" {
                        slot = Slot::None;
                    }
                }
                Ok(Event::Eof) => break,
                Err(_) => break,
                _ => {}
            }
        }
        theme
    }

    pub(super) fn resolve(&self, token: &str) -> Option<&str> {
        let name = match token {
            "majorAscii" | "majorHAnsi" => self.major_latin.as_str(),
            "minorAscii" | "minorHAnsi" => self.minor_latin.as_str(),
            "majorEastAsia" | "majorBidi" => self.major_east.as_str(),
            "minorEastAsia" | "minorBidi" => self.minor_east.as_str(),
            _ => return None,
        };
        if name.is_empty() {
            None
        } else {
            Some(name)
        }
    }

    fn set_latin(&mut self, slot: Slot, name: Option<String>) {
        let Some(name) = name.filter(|item| !item.is_empty()) else {
            return;
        };
        match slot {
            Slot::Major => self.major_latin = name,
            Slot::Minor => self.minor_latin = name,
            Slot::None => {}
        }
    }

    fn set_east(&mut self, slot: Slot, name: Option<String>, only_if_empty: bool) {
        let Some(name) = name.filter(|item| !item.is_empty()) else {
            return;
        };
        let slot = match slot {
            Slot::Major => &mut self.major_east,
            Slot::Minor => &mut self.minor_east,
            Slot::None => return,
        };
        if only_if_empty && !slot.is_empty() {
            return;
        }
        *slot = name;
    }
}

#[derive(Clone, Copy)]
enum Slot {
    None,
    Major,
    Minor,
}

fn attr(event: &quick_xml::events::BytesStart<'_>, name: &[u8]) -> Option<String> {
    event.attributes().flatten().find_map(|attribute| {
        if attribute.key.local_name().as_ref() == name {
            attribute
                .unescape_value()
                .ok()
                .map(|value| value.into_owned())
        } else {
            None
        }
    })
}
