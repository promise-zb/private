//! 写出带空白母版的 pptx，让 PowerPoint 能直接打开文本框。

use std::fs::File;
use std::io::Write;
use std::path::Path;

use ppt_model::{Align, Deck, Shape, Slide};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

use crate::PptxError;

#[cfg(test)]
mod sample;

pub fn save(path: &Path, deck: &Deck) -> Result<(), PptxError> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    let file = File::create(path)?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    let count = deck.slide_count();
    write_part(
        &mut zip,
        options,
        "[Content_Types].xml",
        &content_types(count),
    )?;
    write_part(&mut zip, options, "_rels/.rels", PACKAGE_RELS)?;
    write_part(
        &mut zip,
        options,
        "ppt/presentation.xml",
        &presentation_xml(deck),
    )?;
    write_part(
        &mut zip,
        options,
        "ppt/_rels/presentation.xml.rels",
        &presentation_rels(count),
    )?;
    write_part(
        &mut zip,
        options,
        "ppt/slideMasters/slideMaster1.xml",
        SLIDE_MASTER,
    )?;
    write_part(
        &mut zip,
        options,
        "ppt/slideMasters/_rels/slideMaster1.xml.rels",
        MASTER_RELS,
    )?;
    write_part(
        &mut zip,
        options,
        "ppt/slideLayouts/slideLayout1.xml",
        SLIDE_LAYOUT,
    )?;
    write_part(
        &mut zip,
        options,
        "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
        LAYOUT_RELS,
    )?;
    write_part(&mut zip, options, "ppt/theme/theme1.xml", THEME)?;
    for index in 0..count {
        write_part(
            &mut zip,
            options,
            &format!("ppt/slides/slide{}.xml", index + 1),
            &slide_xml(deck.slide(index)),
        )?;
        write_part(
            &mut zip,
            options,
            &format!("ppt/slides/_rels/slide{}.xml.rels", index + 1),
            SLIDE_RELS,
        )?;
    }
    zip.finish()?;
    Ok(())
}

fn write_part(
    zip: &mut ZipWriter<File>,
    options: SimpleFileOptions,
    name: &str,
    contents: &str,
) -> Result<(), PptxError> {
    zip.start_file(name, options)?;
    zip.write_all(contents.as_bytes())?;
    Ok(())
}

fn content_types(count: usize) -> String {
    let mut slides = String::new();
    for index in 1..=count {
        slides.push_str(&format!(
            "<Override PartName=\"/ppt/slides/slide{index}.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.slide+xml\"/>"
        ));
    }
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  {slides}
</Types>"#
    )
}

fn presentation_xml(deck: &Deck) -> String {
    let mut slides = String::new();
    for index in 0..deck.slide_count() {
        let id = 256 + index;
        let rel = index + 2;
        slides.push_str(&format!("<p:sldId id=\"{id}\" r:id=\"rId{rel}\"/>"));
    }
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>{slides}</p:sldIdLst>
  <p:sldSz cx="{width}" cy="{height}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>"#,
        width = deck.width_emu,
        height = deck.height_emu
    )
}

fn presentation_rels(count: usize) -> String {
    let mut slides = String::from(
        "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster\" Target=\"slideMasters/slideMaster1.xml\"/>",
    );
    for index in 1..=count {
        let rel = index + 1;
        slides.push_str(&format!(
            "<Relationship Id=\"rId{rel}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide\" Target=\"slides/slide{index}.xml\"/>"
        ));
    }
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">{slides}</Relationships>"#
    )
}

fn slide_xml(slide: &Slide) -> String {
    let mut tree = String::from(
        r#"<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>"#,
    );
    for (index, shape) in slide.shapes().iter().enumerate() {
        let Shape::TextBox { place, text, style } = shape else {
            continue;
        };
        let id = index + 2;
        let sz = u32::from(style.half_points.max(1)) * 50;
        let bold = if style.bold { " b=\"1\"" } else { "" };
        let align = match style.align {
            Align::Center => "<a:pPr algn=\"ctr\"/>",
            Align::End => "<a:pPr algn=\"r\"/>",
            Align::Justify => "<a:pPr algn=\"just\"/>",
            Align::Start => "",
        };
        let mut paragraphs = String::new();
        if text.is_empty() {
            paragraphs.push_str(&format!("<a:p>{align}</a:p>"));
        } else {
            for line in text.split('\n') {
                paragraphs.push_str(&format!(
                    "<a:p>{align}<a:r><a:rPr lang=\"zh-CN\" sz=\"{sz}\"{bold} dirty=\"0\"/><a:t>{}</a:t></a:r></a:p>",
                    escape(line)
                ));
            }
        }
        tree.push_str(&format!(
            r#"<p:sp><p:nvSpPr><p:cNvPr id="{id}" name="TextBox {id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square" rtlCol="0"/><a:lstStyle/>{paragraphs}</p:txBody></p:sp>"#,
            x = place.x,
            y = place.y,
            cx = place.width,
            cy = place.height
        ));
    }
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>{tree}</p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>"#
    )
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

const PACKAGE_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>"#;

const MASTER_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>"#;

const LAYOUT_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>"#;

const SLIDE_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>"#;

const SLIDE_MASTER: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="lt1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>"#;

const SLIDE_LAYOUT: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>"#;

const THEME: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office">
  <a:themeElements>
    <a:clrScheme name="Office">
      <a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1>
      <a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1F4E79"/></a:dk2>
      <a:lt2><a:srgbClr val="EEECE1"/></a:lt2>
      <a:accent1><a:srgbClr val="5B9BD5"/></a:accent1>
      <a:accent2><a:srgbClr val="ED7D31"/></a:accent2>
      <a:accent3><a:srgbClr val="A5A5A5"/></a:accent3>
      <a:accent4><a:srgbClr val="FFC000"/></a:accent4>
      <a:accent5><a:srgbClr val="4472C4"/></a:accent5>
      <a:accent6><a:srgbClr val="70AD47"/></a:accent6>
      <a:hlink><a:srgbClr val="0563C1"/></a:hlink>
      <a:folHlink><a:srgbClr val="954F72"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Office">
      <a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Office">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>"#;

#[cfg(test)]
mod tests {
    use super::save;
    use crate::load;
    use ppt_model::{Align, Deck, EmuBox, Shape, TextStyle};

    #[test]
    fn roundtrip_slides_and_text_boxes() {
        let mut deck = Deck::new();
        deck.slide_mut(0).add_text_box(
            EmuBox {
                x: 457_200,
                y: 457_200,
                width: 8_229_600,
                height: 1_143_000,
            },
            "标题\n副标题",
        );
        deck.slide_mut(0).set_style(
            0,
            TextStyle {
                half_points: 48,
                bold: true,
                italic: false,
                align: Align::Center,
                color: 0,
                fill: 0,
                line: 0,
                lined: false,
            },
        );
        let second = deck.add_slide();
        deck.slide_mut(second).add_text_box(
            EmuBox {
                x: 100,
                y: 200,
                width: 300,
                height: 400,
            },
            "第二页",
        );
        let path = std::env::temp_dir().join(format!("office-engine-{}.pptx", std::process::id()));
        save(&path, &deck).unwrap();
        let loaded = load(&path).unwrap();
        let _ = std::fs::remove_file(&path);
        assert_eq!(loaded.slide_count(), 2);
        assert_eq!(loaded.width_emu, deck.width_emu);
        match &loaded.slide(0).shapes()[0] {
            Shape::TextBox { place, text, style } => {
                assert_eq!(place.x, 457_200);
                assert_eq!(text, "标题\n副标题");
                assert_eq!(style.half_points, 48);
                assert!(style.bold);
                assert_eq!(style.align, Align::Center);
            }
            Shape::Picture { .. } => panic!("文本框"),
        }
        match &loaded.slide(1).shapes()[0] {
            Shape::TextBox { text, style, .. } => {
                assert_eq!(text, "第二页");
                assert_eq!(style.half_points, 36);
            }
            Shape::Picture { .. } => panic!("文本框"),
        }
    }

    #[test]
    fn sample_keeps_background_fill_and_text_color() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../../../web/office/demo/public/sample.pptx");
        let deck = load(&path).unwrap();
        assert_eq!(deck.slide(0).background, 0x00F4_F7FB);
        match &deck.slide(0).shapes()[0] {
            Shape::TextBox { text, style, .. } => {
                assert_eq!(text, "产品发布");
                assert_eq!(style.fill, 0x001F_4E79);
                assert_eq!(style.color, 0x00FF_FFFF);
                assert!(style.bold);
                assert_eq!(style.align, Align::Center);
            }
            Shape::Picture { .. } => panic!("文本框"),
        }
    }

    #[test]
    fn slide_keeps_embedded_picture() {
        let path =
            std::env::temp_dir().join(format!("office-engine-pic-{}.pptx", std::process::id()));
        super::sample::write_picture_pptx(&path);
        let deck = load(&path).unwrap();
        let _ = std::fs::remove_file(&path);
        match &deck.slide(0).shapes()[0] {
            Shape::Picture { place, bytes } => {
                assert_eq!(place.x, 914_400);
                assert!(!bytes.is_empty());
            }
            Shape::TextBox { .. } => panic!("图片"),
        }
    }
}
