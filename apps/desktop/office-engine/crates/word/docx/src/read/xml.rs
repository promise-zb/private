//! XML 标签名、属性和开关值。

use quick_xml::events::BytesStart;
use quick_xml::name::QName;

pub(in super::super) fn is_false(value: &str) -> bool {
    matches!(
        value.to_ascii_lowercase().as_str(),
        "0" | "false" | "off" | "none"
    )
}

pub(in super::super) fn local(name: QName<'_>) -> Vec<u8> {
    name.local_name().as_ref().to_vec()
}

pub(in super::super) fn attr(event: &BytesStart<'_>, name: &[u8]) -> Option<String> {
    event.attributes().flatten().find_map(|attribute| {
        (attribute.key.local_name().as_ref() == name).then(|| {
            attribute
                .unescape_value()
                .ok()
                .map(|value| value.to_string())
        })?
    })
}
