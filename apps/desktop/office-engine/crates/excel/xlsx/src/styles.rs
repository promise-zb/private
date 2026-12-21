//! 读 xl/styles.xml，把字体、填充、对齐和数字格式收成格子外观。

use excel_model::{CellAlign, CellLook};
use quick_xml::events::{BytesStart, Event};
use quick_xml::name::QName;
use quick_xml::Reader;

pub(super) struct StyleBook {
    xfs: Vec<CellLook>,
}

impl StyleBook {
    pub(super) fn parse(xml: &str) -> Self {
        if xml.is_empty() {
            return Self {
                xfs: vec![CellLook::plain()],
            };
        }
        let mut fonts = Vec::new();
        let mut fills = Vec::new();
        let mut borders = Vec::new();
        let mut formats = Vec::new();
        let mut xfs = Vec::new();
        let mut reader = Reader::from_str(xml);
        let mut font: Option<Font> = None;
        let mut fill: Option<u32> = None;
        let mut border: Option<[Option<u32>; 4]> = None;
        let mut side: Option<usize> = None;
        let mut in_fonts = false;
        let mut in_fills = false;
        let mut in_borders = false;
        let mut in_xfs = false;
        loop {
            match reader.read_event() {
                Ok(Event::Start(event)) | Ok(Event::Empty(event)) => {
                    let name = local(event.name());
                    match name.as_slice() {
                        b"numFmt" => {
                            if let (Some(id), Some(code)) =
                                (attr_u16(&event, b"numFmtId"), attr(&event, b"formatCode"))
                            {
                                formats.push((id, code));
                            }
                        }
                        b"fonts" => in_fonts = true,
                        b"fills" => in_fills = true,
                        b"borders" => in_borders = true,
                        b"cellXfs" => in_xfs = true,
                        b"font" if in_fonts => font = Some(Font::plain()),
                        b"fill" if in_fills => fill = Some(0),
                        b"border" if in_borders => border = Some([None, None, None, None]),
                        b"left" if border.is_some() => side = mark_edge(border.as_mut(), &event, 0),
                        b"right" if border.is_some() => {
                            side = mark_edge(border.as_mut(), &event, 1)
                        }
                        b"top" if border.is_some() => side = mark_edge(border.as_mut(), &event, 2),
                        b"bottom" if border.is_some() => {
                            side = mark_edge(border.as_mut(), &event, 3)
                        }
                        b"color" if side.is_some() => {
                            if let (Some(border), Some(index)) = (border.as_mut(), side) {
                                border[index] = Some(color_of(&event));
                            }
                        }
                        b"b" if font.is_some() => {
                            if let Some(font) = font.as_mut() {
                                font.bold = flag(&event);
                            }
                        }
                        b"i" if font.is_some() => {
                            if let Some(font) = font.as_mut() {
                                font.italic = flag(&event);
                            }
                        }
                        b"sz" if font.is_some() => {
                            if let (Some(font), Some(size)) = (
                                font.as_mut(),
                                attr(&event, b"val").and_then(|v| v.parse().ok()),
                            ) {
                                font.size = size;
                            }
                        }
                        b"color" if font.is_some() => {
                            if let Some(font) = font.as_mut() {
                                font.color = color_of(&event);
                            }
                        }
                        b"fgColor" if fill.is_some() => fill = Some(color_of(&event)),
                        b"xf" if in_xfs => {
                            xfs.push(look_of(&event, &fonts, &fills, &borders, &formats))
                        }
                        b"alignment" if in_xfs => {
                            if let Some(look) = xfs.last_mut() {
                                look.align = align_of(&event);
                                look.wrap = matches!(
                                    attr(&event, b"wrapText").as_deref(),
                                    Some("1" | "true")
                                );
                            }
                        }
                        _ => {}
                    }
                }
                Ok(Event::End(event)) => match local(event.name()).as_slice() {
                    b"font" => {
                        if let Some(item) = font.take() {
                            fonts.push(item);
                        }
                    }
                    b"fill" => {
                        fills.push(fill.take().unwrap_or(0));
                    }
                    b"left" | b"right" | b"top" | b"bottom" => side = None,
                    b"border" => {
                        borders.push(border.take().unwrap_or([None, None, None, None]));
                    }
                    b"fonts" => in_fonts = false,
                    b"fills" => in_fills = false,
                    b"borders" => in_borders = false,
                    b"cellXfs" => in_xfs = false,
                    _ => {}
                },
                Ok(Event::Eof) | Err(_) => break,
                _ => {}
            }
        }
        if xfs.is_empty() {
            xfs.push(CellLook::plain());
        }
        Self { xfs }
    }

    pub(super) fn look(&self, index: usize) -> CellLook {
        self.xfs.get(index).cloned().unwrap_or_else(CellLook::plain)
    }
}

#[derive(Clone)]
struct Font {
    bold: bool,
    italic: bool,
    color: u32,
    size: f32,
}

impl Font {
    fn plain() -> Self {
        Self {
            bold: false,
            italic: false,
            color: 0,
            size: 11.0,
        }
    }
}

fn look_of(
    event: &BytesStart<'_>,
    fonts: &[Font],
    fills: &[u32],
    borders: &[[Option<u32>; 4]],
    formats: &[(u16, String)],
) -> CellLook {
    let font = fonts
        .get(attr_u16(event, b"fontId").unwrap_or(0) as usize)
        .cloned()
        .unwrap_or_else(Font::plain);
    let fill = fills
        .get(attr_u16(event, b"fillId").unwrap_or(0) as usize)
        .copied()
        .unwrap_or(0);
    let num_fmt = attr_u16(event, b"numFmtId").unwrap_or(0);
    let format = formats
        .iter()
        .find(|(id, _)| *id == num_fmt)
        .map(|(_, code)| code.clone())
        .unwrap_or_default();
    CellLook {
        fill,
        color: font.color,
        bold: font.bold,
        italic: font.italic,
        align: CellAlign::General,
        size: font.size,
        num_fmt,
        format,
        wrap: false,
        border: borders
            .get(attr_u16(event, b"borderId").unwrap_or(0) as usize)
            .copied()
            .unwrap_or([None, None, None, None]),
    }
}

fn mark_edge(
    border: Option<&mut [Option<u32>; 4]>,
    event: &BytesStart<'_>,
    index: usize,
) -> Option<usize> {
    match attr(event, b"style").as_deref() {
        Some("none") | None => None,
        Some(_) => {
            if let Some(border) = border {
                border[index] = Some(0);
            }
            Some(index)
        }
    }
}

fn align_of(event: &BytesStart<'_>) -> CellAlign {
    match attr(event, b"horizontal").as_deref() {
        Some("center" | "centerContinuous") => CellAlign::Center,
        Some("right") => CellAlign::Right,
        Some("left") => CellAlign::Left,
        _ => CellAlign::General,
    }
}

fn color_of(event: &BytesStart<'_>) -> u32 {
    if let Some(rgb) = attr(event, b"rgb") {
        return parse_rgb(&rgb);
    }
    if let Some(theme) = attr_u16(event, b"theme") {
        return theme_color(theme);
    }
    if let Some(indexed) = attr_u16(event, b"indexed") {
        return indexed_color(indexed);
    }
    0
}

fn parse_rgb(text: &str) -> u32 {
    let hex = text.trim().trim_start_matches('#');
    let slice = if hex.len() >= 6 {
        &hex[hex.len() - 6..]
    } else {
        hex
    };
    u32::from_str_radix(slice, 16).unwrap_or(0) & 0x00FF_FFFF
}

fn theme_color(index: u16) -> u32 {
    match index {
        0 => 0x000000,
        1 => 0xFFFFFF,
        2 => 0x1F497D,
        3 => 0xEEECE1,
        4 => 0x4F81BD,
        5 => 0xC0504D,
        6 => 0x9BBB59,
        7 => 0x8064A2,
        8 => 0x4BACC6,
        9 => 0xF79646,
        _ => 0,
    }
}

fn indexed_color(index: u16) -> u32 {
    match index {
        8 | 64 => 0x000000,
        9 | 65 => 0xFFFFFF,
        10 => 0xFF0000,
        11 => 0x00FF00,
        12 => 0x0000FF,
        13 => 0xFFFF00,
        14 => 0xFF00FF,
        15 => 0x00FFFF,
        16 => 0x800000,
        17 => 0x008000,
        18 => 0x000080,
        22 => 0xC0C0C0,
        23 => 0x808080,
        _ => 0,
    }
}

fn flag(event: &BytesStart<'_>) -> bool {
    !matches!(attr(event, b"val").as_deref(), Some("0" | "false" | "off"))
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

fn attr_u16(event: &BytesStart<'_>, name: &[u8]) -> Option<u16> {
    attr(event, name).and_then(|value| value.parse().ok())
}
