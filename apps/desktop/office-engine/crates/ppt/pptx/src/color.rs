//! DrawingML 颜色：srgbClr、schemeClr，以及常见主题色。

use quick_xml::events::BytesStart;

pub(super) fn color_of(event: &BytesStart<'_>, scheme: bool) -> Option<u32> {
    let value = attr(event, b"val")?;
    if scheme {
        Some(scheme_color(&value))
    } else {
        parse_rgb(&value)
    }
}

fn parse_rgb(text: &str) -> Option<u32> {
    let hex = text.trim().trim_start_matches('#');
    let slice = if hex.len() >= 6 {
        &hex[hex.len() - 6..]
    } else {
        hex
    };
    u32::from_str_radix(slice, 16)
        .ok()
        .map(|color| color & 0x00FF_FFFF)
}

fn scheme_color(name: &str) -> u32 {
    match name {
        "dk1" | "tx1" => 0x000000,
        "lt1" | "bg1" => 0xFFFFFF,
        "dk2" | "tx2" => 0x1F497D,
        "lt2" | "bg2" => 0xEEECE1,
        "accent1" => 0x4F81BD,
        "accent2" => 0xC0504D,
        "accent3" => 0x9BBB59,
        "accent4" => 0x8064A2,
        "accent5" => 0x4BACC6,
        "accent6" => 0xF79646,
        _ => 0,
    }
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
