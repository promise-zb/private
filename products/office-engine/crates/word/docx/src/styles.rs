//! styles.xml：文档默认值，以及样式的 basedOn 链。

use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;
use word_model::{Align, Face, LineRule, ParagraphFormat};

#[derive(Clone, Debug, Default)]
struct Props {
    font: Option<String>,
    size: Option<u16>,
    bold: Option<bool>,
    italic: Option<bool>,
    underline: Option<bool>,
    strike: Option<bool>,
    color: Option<u32>,
    align: Option<Align>,
    before: Option<i32>,
    after: Option<i32>,
    line: Option<i32>,
    line_rule: Option<LineRule>,
    left: Option<i32>,
    right: Option<i32>,
    first: Option<i32>,
}

struct RawStyle {
    id: String,
    based_on: Option<String>,
    props: Props,
}

pub struct StyleSet {
    defaults: Props,
    items: Vec<RawStyle>,
}

pub struct Look {
    pub face: Face,
    pub align: Align,
    pub format: ParagraphFormat,
}

impl StyleSet {
    pub fn parse(xml: &str) -> Self {
        let mut reader = Reader::from_str(xml);
        reader.config_mut().trim_text(false);
        let mut styles = Self {
            defaults: Props::default(),
            items: Vec::new(),
        };
        let mut current: Option<RawStyle> = None;
        loop {
            match reader.read_event() {
                Ok(Event::Start(event)) => {
                    note_tag(&event, &mut current, &mut styles);
                }
                Ok(Event::Empty(event)) => {
                    note_tag(&event, &mut current, &mut styles);
                }
                Ok(Event::End(event)) => {
                    if local(event.name()).as_slice() == b"style" {
                        if let Some(style) = current.take() {
                            if !style.id.is_empty() {
                                styles.items.push(style);
                            }
                        }
                    }
                }
                Ok(Event::Eof) => break,
                Err(_) => break,
                _ => {}
            }
        }
        styles
    }

    pub fn look(&self, style_id: Option<&str>) -> Look {
        let mut props = Props::default();
        overlay(&mut props, &self.defaults);
        if let Some(id) = style_id {
            let mut chain = Vec::new();
            let mut cursor = Some(id.to_string());
            let mut guard = 0;
            while let Some(current) = cursor {
                if guard > 16 || chain.iter().any(|seen| seen == &current) {
                    break;
                }
                guard += 1;
                let Some(style) = self.items.iter().find(|item| item.id == current) else {
                    break;
                };
                chain.push(current);
                cursor = style.based_on.clone();
            }
            for id in chain.iter().rev() {
                if let Some(style) = self.items.iter().find(|item| &item.id == id) {
                    overlay(&mut props, &style.props);
                }
            }
        }
        props.into_look()
    }
}

pub fn apply_spacing(format: &mut ParagraphFormat, event: &BytesStart<'_>) {
    if let Some(value) = attr_i32(event, b"before") {
        format.space_before = value;
    }
    if let Some(value) = attr_i32(event, b"after") {
        format.space_after = value;
    }
    if let Some(value) = attr_i32(event, b"line") {
        format.line = value;
    }
    if let Some(value) = attr(event, b"lineRule") {
        format.line_rule = match value.as_str() {
            "exact" => LineRule::Exact,
            "atLeast" => LineRule::AtLeast,
            _ => LineRule::Auto,
        };
    }
}

pub fn apply_ind(format: &mut ParagraphFormat, event: &BytesStart<'_>) {
    if let Some(value) = attr_i32(event, b"left").or_else(|| attr_i32(event, b"start")) {
        format.indent_left = value;
    }
    if let Some(value) = attr_i32(event, b"right").or_else(|| attr_i32(event, b"end")) {
        format.indent_right = value;
    }
    if let Some(value) = attr_i32(event, b"firstLine") {
        format.indent_first = value;
    } else if let Some(value) = attr_i32(event, b"hanging") {
        format.indent_first = -value;
    }
}

fn note_tag(event: &BytesStart<'_>, current: &mut Option<RawStyle>, styles: &mut StyleSet) {
    let name = local(event.name());
    if name.as_slice() == b"style" {
        *current = Some(RawStyle {
            id: attr(event, b"styleId").unwrap_or_default(),
            based_on: None,
            props: Props::default(),
        });
        return;
    }
    if name.as_slice() == b"basedOn" {
        if let Some(style) = current.as_mut() {
            style.based_on = attr(event, b"val");
        }
        return;
    }
    if let Some(style) = current.as_mut() {
        read_props(&name, event, &mut style.props);
    } else {
        read_props(&name, event, &mut styles.defaults);
    }
}

fn read_props(name: &[u8], event: &BytesStart<'_>, props: &mut Props) {
    match name {
        b"rFonts" => {
            props.font = attr(event, b"eastAsia")
                .or_else(|| attr(event, b"ascii"))
                .or_else(|| attr(event, b"hAnsi"));
        }
        b"sz" => {
            if let Some(size) = attr(event, b"val").and_then(|value| value.parse().ok()) {
                if size > 0 {
                    props.size = Some(size);
                }
            }
        }
        b"b" => props.bold = Some(enabled(event)),
        b"i" => props.italic = Some(enabled(event)),
        b"u" => props.underline = Some(underline_on(event)),
        b"strike" => props.strike = Some(enabled(event)),
        b"color" => props.color = color_of(event),
        b"jc" => props.align = attr(event, b"val").map(|value| align_of(&value)),
        b"spacing" => {
            props.before = attr_i32(event, b"before").or(props.before);
            props.after = attr_i32(event, b"after").or(props.after);
            props.line = attr_i32(event, b"line").or(props.line);
            if let Some(value) = attr(event, b"lineRule") {
                props.line_rule = Some(match value.as_str() {
                    "exact" => LineRule::Exact,
                    "atLeast" => LineRule::AtLeast,
                    _ => LineRule::Auto,
                });
            }
        }
        b"ind" => {
            props.left = attr_i32(event, b"left")
                .or_else(|| attr_i32(event, b"start"))
                .or(props.left);
            props.right = attr_i32(event, b"right")
                .or_else(|| attr_i32(event, b"end"))
                .or(props.right);
            if let Some(value) = attr_i32(event, b"firstLine") {
                props.first = Some(value);
            } else if let Some(value) = attr_i32(event, b"hanging") {
                props.first = Some(-value);
            }
        }
        _ => {}
    }
}

fn overlay(target: &mut Props, source: &Props) {
    if source.font.is_some() {
        target.font = source.font.clone();
    }
    copy(&mut target.size, source.size);
    copy(&mut target.bold, source.bold);
    copy(&mut target.italic, source.italic);
    copy(&mut target.underline, source.underline);
    copy(&mut target.strike, source.strike);
    copy(&mut target.color, source.color);
    target.align = source.align.or(target.align);
    copy(&mut target.before, source.before);
    copy(&mut target.after, source.after);
    copy(&mut target.line, source.line);
    target.line_rule = source.line_rule.or(target.line_rule);
    copy(&mut target.left, source.left);
    copy(&mut target.right, source.right);
    copy(&mut target.first, source.first);
}

fn copy<T: Copy>(slot: &mut Option<T>, value: Option<T>) {
    if value.is_some() {
        *slot = value;
    }
}

impl Props {
    fn into_look(self) -> Look {
        let mut face = Face::body();
        // 文件没写段前段后时是 0。编辑器新建段落仍用 ParagraphFormat::body 的 8 磅。
        let mut format = ParagraphFormat::body();
        format.space_before = 0;
        format.space_after = 0;
        let mut align = Align::Start;
        if let Some(font) = self.font {
            face.font = font;
        }
        if let Some(size) = self.size {
            face.half_points = size;
        }
        if let Some(bold) = self.bold {
            face.bold = bold;
        }
        if let Some(italic) = self.italic {
            face.italic = italic;
        }
        if let Some(underline) = self.underline {
            face.underline = underline;
        }
        if let Some(strike) = self.strike {
            face.strike = strike;
        }
        if let Some(color) = self.color {
            face.color = color;
        }
        if let Some(value) = self.align {
            align = value;
        }
        if let Some(value) = self.before {
            format.space_before = value;
        }
        if let Some(value) = self.after {
            format.space_after = value;
        }
        if let Some(value) = self.line {
            format.line = value;
        }
        if let Some(value) = self.line_rule {
            format.line_rule = value;
        }
        if let Some(value) = self.left {
            format.indent_left = value;
        }
        if let Some(value) = self.right {
            format.indent_right = value;
        }
        if let Some(value) = self.first {
            format.indent_first = value;
        }
        Look {
            face,
            align,
            format,
        }
    }
}

fn enabled(event: &BytesStart<'_>) -> bool {
    attr(event, b"val")
        .map(|value| !is_false(&value))
        .unwrap_or(true)
}

fn underline_on(event: &BytesStart<'_>) -> bool {
    attr(event, b"val")
        .map(|value| !is_false(&value))
        .unwrap_or(true)
}

fn color_of(event: &BytesStart<'_>) -> Option<u32> {
    let value = attr(event, b"val")?;
    if value.eq_ignore_ascii_case("auto") {
        return Some(0);
    }
    u32::from_str_radix(value.trim(), 16)
        .ok()
        .map(|color| color & 0x00FF_FFFF)
}

fn align_of(value: &str) -> Align {
    match value {
        "center" => Align::Center,
        "right" | "end" => Align::End,
        "both" | "justify" => Align::Justify,
        _ => Align::Start,
    }
}

fn is_false(value: &str) -> bool {
    matches!(
        value.to_ascii_lowercase().as_str(),
        "0" | "false" | "off" | "none"
    )
}

fn attr_i32(event: &BytesStart<'_>, name: &[u8]) -> Option<i32> {
    attr(event, name).and_then(|value| value.parse().ok())
}

fn local(name: quick_xml::name::QName<'_>) -> Vec<u8> {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn based_on_keeps_parent_size_and_adds_bold() {
        let xml = r#"<?xml version="1.0"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr><w:sz w:val="21"/></w:rPr></w:rPrDefault>
  </w:docDefaults>
  <w:style w:styleId="Normal">
    <w:rPr><w:sz w:val="24"/></w:rPr>
    <w:pPr><w:spacing w:after="200" w:line="276" w:lineRule="auto"/></w:pPr>
  </w:style>
  <w:style w:styleId="Title">
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/></w:rPr>
  </w:style>
</w:styles>"#;
        let styles = StyleSet::parse(xml);
        let look = styles.look(Some("Title"));
        assert!(look.face.bold);
        assert_eq!(look.face.half_points, 24);
        assert_eq!(look.format.space_after, 200);
        assert_eq!(look.format.line, 276);
        let defaults = styles.look(None);
        assert_eq!(defaults.face.half_points, 21);
    }
}
