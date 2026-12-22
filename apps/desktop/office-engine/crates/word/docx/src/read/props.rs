//! 把 rPr 和页面设置写进当前 run。

use quick_xml::events::BytesStart;
use word_model::{Face, PageSetup};

use super::{attr, is_false};

pub(super) fn set_font(face: &mut Face, event: &BytesStart<'_>, theme: &super::theme::Theme) {
    let east = named(event, b"eastAsia").or_else(|| themed(event, b"eastAsiaTheme", theme));
    let latin = named(event, b"ascii")
        .or_else(|| named(event, b"hAnsi"))
        .or_else(|| themed(event, b"asciiTheme", theme))
        .or_else(|| themed(event, b"hAnsiTheme", theme));
    let hint = attr(event, b"hint").unwrap_or_default();
    let use_latin = matches!(hint.as_str(), "ascii" | "hAnsi" | "cs");
    let chosen = if use_latin {
        latin.or(east)
    } else {
        east.or(latin)
    };
    if let Some(name) = chosen {
        face.font = name;
    }
}

fn named(event: &BytesStart<'_>, key: &[u8]) -> Option<String> {
    attr(event, key).filter(|name| !name.is_empty())
}

fn themed(event: &BytesStart<'_>, key: &[u8], theme: &super::theme::Theme) -> Option<String> {
    attr(event, key).and_then(|token| theme.resolve(&token).map(|name| name.to_string()))
}

pub(super) fn set_spacing(face: &mut Face, event: &BytesStart<'_>) {
    if let Some(value) = attr(event, b"val").and_then(|value| value.parse().ok()) {
        face.spacing = value;
    }
}

pub(super) fn set_width(face: &mut Face, event: &BytesStart<'_>) {
    if let Some(value) = attr(event, b"val").and_then(|value| value.parse::<u16>().ok()) {
        if value > 0 {
            face.width = value;
        }
    }
}

pub(super) fn set_rise(face: &mut Face, event: &BytesStart<'_>) {
    if let Some(value) = attr(event, b"val").and_then(|value| value.parse().ok()) {
        face.rise = value;
    }
}

pub(super) fn set_toggle(face: &mut Face, event: &BytesStart<'_>, bold: bool) {
    let enabled = attr(event, b"val")
        .map(|value| !is_false(&value))
        .unwrap_or(true);
    if bold {
        face.bold = enabled;
    } else {
        face.italic = enabled;
    }
}

pub(super) fn set_size(face: &mut Face, event: &BytesStart<'_>) {
    if let Some(value) = attr(event, b"val") {
        if let Ok(size) = value.parse::<u16>() {
            if size > 0 {
                face.half_points = size;
            }
        }
    }
}

pub(super) fn set_underline(face: &mut Face, event: &BytesStart<'_>) {
    face.underline = attr(event, b"val")
        .map(|value| !is_false(&value))
        .unwrap_or(true);
}

pub(super) fn set_strike(face: &mut Face, event: &BytesStart<'_>) {
    face.strike = attr(event, b"val")
        .map(|value| !is_false(&value))
        .unwrap_or(true);
}

pub(super) fn set_highlight(face: &mut Face, event: &BytesStart<'_>) {
    face.highlight = match attr(event, b"val").as_deref() {
        Some("yellow") => 0x00FF_FF00,
        Some("green") => 0x0000_FF00,
        Some("cyan") => 0x0000_FFFF,
        Some("magenta") => 0x00FF_00FF,
        Some("blue") => 0x0000_00FF,
        Some("red") => 0x00FF_0000,
        Some("darkBlue") => 0x0000_0080,
        Some("darkCyan") => 0x0000_8080,
        Some("darkGreen") => 0x0000_8000,
        Some("darkMagenta") => 0x0080_0080,
        Some("darkRed") => 0x0080_0000,
        Some("darkYellow") => 0x0080_8000,
        Some("darkGray") => 0x0080_8080,
        Some("lightGray") => 0x00C0_C0C0,
        Some("black") => 0x0000_0000,
        Some("white") | Some("none") | None => 0,
        Some(_) => 0x00FF_FF00,
    };
}

pub(super) fn set_color(face: &mut Face, event: &BytesStart<'_>) {
    if let Some(value) = attr(event, b"val") {
        if value.eq_ignore_ascii_case("auto") {
            face.color = 0;
        } else if let Ok(color) = u32::from_str_radix(value.trim(), 16) {
            face.color = color & 0x00FF_FFFF;
        }
    }
}

pub(super) fn read_page_size(page: &mut PageSetup, event: &BytesStart<'_>) {
    if let Some(width) = attr(event, b"w").and_then(|value| value.parse().ok()) {
        page.width_twip = width;
    }
    if let Some(height) = attr(event, b"h").and_then(|value| value.parse().ok()) {
        page.height_twip = height;
    }
}

pub(super) fn read_margins(page: &mut PageSetup, event: &BytesStart<'_>) {
    if let Some(value) = attr(event, b"top").and_then(|value| value.parse().ok()) {
        page.margin_top = value;
    }
    if let Some(value) = attr(event, b"right").and_then(|value| value.parse().ok()) {
        page.margin_right = value;
    }
    if let Some(value) = attr(event, b"bottom").and_then(|value| value.parse().ok()) {
        page.margin_bottom = value;
    }
    if let Some(value) = attr(event, b"left").and_then(|value| value.parse().ok()) {
        page.margin_left = value;
    }
}
