//! 把文档写成一个能被 Word 打开的 docx 包。

use std::fs::File;
use std::io::Write;
use std::path::Path;

use word_model::{Align, Block, Document, Face, LineRule, Paragraph, ParagraphFormat};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

use crate::DocxError;

pub fn save(path: &Path, document: &Document) -> Result<(), DocxError> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    let file = File::create(path)?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    write_part(&mut zip, options, "[Content_Types].xml", CONTENT_TYPES)?;
    write_part(&mut zip, options, "_rels/.rels", PACKAGE_RELS)?;
    write_part(
        &mut zip,
        options,
        "word/_rels/document.xml.rels",
        DOCUMENT_RELS,
    )?;
    write_part(&mut zip, options, "word/styles.xml", STYLES)?;
    write_part(
        &mut zip,
        options,
        "word/document.xml",
        &document_xml(document),
    )?;
    zip.finish()?;
    Ok(())
}

fn write_part(
    zip: &mut ZipWriter<File>,
    options: SimpleFileOptions,
    name: &str,
    contents: &str,
) -> Result<(), DocxError> {
    zip.start_file(name, options)?;
    zip.write_all(contents.as_bytes())?;
    Ok(())
}

fn document_xml(document: &Document) -> String {
    let mut body = String::new();
    for block in &document.blocks {
        let Block::Paragraph(paragraph) = block;
        body.push_str(&paragraph_xml(paragraph));
    }
    let page = &document.page;
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    {body}
    <w:sectPr>
      <w:pgSz w:w="{width}" w:h="{height}"/>
      <w:pgMar w:top="{top}" w:right="{right}" w:bottom="{bottom}" w:left="{left}" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>
"#,
        width = page.width_twip,
        height = page.height_twip,
        top = page.margin_top,
        right = page.margin_right,
        bottom = page.margin_bottom,
        left = page.margin_left,
    )
}

fn paragraph_xml(paragraph: &Paragraph) -> String {
    let mut runs = String::new();
    if paragraph.spans.is_empty() {
        runs.push_str("<w:r><w:t></w:t></w:r>");
    }
    for span in &paragraph.spans {
        let text = &paragraph.text[span.start..span.end];
        runs.push_str(&run_xml(&span.face, text));
    }
    let align = match paragraph.align {
        Align::Start => "",
        Align::Center => r#"<w:jc w:val="center"/>"#,
        Align::End => r#"<w:jc w:val="right"/>"#,
        Align::Justify => r#"<w:jc w:val="both"/>"#,
    };
    let spacing = spacing_xml(&paragraph.format);
    let indent = indent_xml(&paragraph.format);
    let props = if align.is_empty() && spacing.is_empty() && indent.is_empty() {
        String::new()
    } else {
        format!("<w:pPr>{align}{spacing}{indent}</w:pPr>")
    };
    format!("<w:p>{props}{runs}</w:p>")
}

fn spacing_xml(format: &ParagraphFormat) -> String {
    let body = ParagraphFormat::body();
    let same = format.space_before == body.space_before
        && format.space_after == body.space_after
        && format.line == body.line
        && format.line_rule == body.line_rule;
    if same {
        return String::new();
    }
    let rule = match format.line_rule {
        LineRule::Exact => "exact",
        LineRule::AtLeast => "atLeast",
        LineRule::Auto => "auto",
    };
    format!(
        "<w:spacing w:before=\"{}\" w:after=\"{}\" w:line=\"{}\" w:lineRule=\"{rule}\"/>",
        format.space_before, format.space_after, format.line
    )
}

fn indent_xml(format: &ParagraphFormat) -> String {
    if format.indent_left == 0 && format.indent_right == 0 && format.indent_first == 0 {
        return String::new();
    }
    let hanging = if format.indent_first < 0 {
        format!(" w:hanging=\"{}\"", -format.indent_first)
    } else {
        format!(" w:firstLine=\"{}\"", format.indent_first)
    };
    format!(
        "<w:ind w:left=\"{}\" w:right=\"{}\"{hanging}/>",
        format.indent_left, format.indent_right
    )
}

fn run_xml(face: &Face, text: &str) -> String {
    let bold = if face.bold { "<w:b/>" } else { "" };
    let italic = if face.italic { "<w:i/>" } else { "" };
    let underline = if face.underline {
        "<w:u w:val=\"single\"/>"
    } else {
        ""
    };
    let strike = if face.strike { "<w:strike/>" } else { "" };
    let font = xml_escape(&face.font);
    let preserve = if text.starts_with(' ') || text.ends_with(' ') || text.contains("  ") {
        " xml:space=\"preserve\""
    } else {
        ""
    };
    format!(
        "<w:r><w:rPr><w:rFonts w:ascii=\"{font}\" w:hAnsi=\"{font}\" w:eastAsia=\"{font}\"/>{bold}{italic}{underline}{strike}<w:sz w:val=\"{size}\"/><w:szCs w:val=\"{size}\"/><w:color w:val=\"{color:06X}\"/></w:rPr><w:t{preserve}>{text}</w:t></w:r>",
        size = face.half_points,
        color = face.color & 0x00FF_FFFF,
        text = xml_escape(text),
    )
}

fn xml_escape(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            _ => out.push(ch),
        }
    }
    out
}

const CONTENT_TYPES: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>
"#;

const PACKAGE_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>
"#;

const DOCUMENT_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>
"#;

const STYLES: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr>
      <w:rFonts w:ascii="PingFang SC" w:hAnsi="PingFang SC" w:eastAsia="PingFang SC"/>
      <w:sz w:val="24"/>
    </w:rPr>
  </w:style>
</w:styles>
"#;

#[cfg(test)]
mod tests {
    use super::save;
    use crate::load;
    use word_model::{Align, Block, Session};

    #[test]
    fn roundtrip_keeps_paragraphs_and_bold() {
        let mut session = Session::new();
        session.insert("标题");
        session.toggle_bold();
        session.insert("正文");
        session.enter();
        session.document.blocks[0] = {
            let mut paragraph = session.document.paragraph(0).clone();
            paragraph.align = Align::Center;
            Block::Paragraph(paragraph)
        };
        session.insert("第二段");
        let path = std::env::temp_dir().join(format!("office-engine-{}.docx", std::process::id()));
        save(&path, &session.document).unwrap();
        let loaded = load(&path).unwrap();
        let _ = std::fs::remove_file(&path);
        assert_eq!(loaded.paragraph_count(), 2);
        assert_eq!(loaded.paragraph(0).text, "标题正文");
        assert!(loaded.paragraph(0).spans[1].face.bold);
        assert!(!loaded.paragraph(0).spans[0].face.bold);
        assert_eq!(loaded.paragraph(0).align, Align::Center);
        assert_eq!(loaded.paragraph(1).text, "第二段");
        assert_eq!(loaded.page.width_twip, 11906);
    }

    #[test]
    fn roundtrip_keeps_underline_spacing_and_indent() {
        let mut session = Session::new();
        session.insert("正文");
        session.toggle_underline();
        session.insert("下划线");
        session.document.blocks[0] = {
            let mut paragraph = session.document.paragraph(0).clone();
            paragraph.format.space_after = 400;
            paragraph.format.indent_first = 480;
            Block::Paragraph(paragraph)
        };
        let path =
            std::env::temp_dir().join(format!("office-engine-format-{}.docx", std::process::id()));
        save(&path, &session.document).unwrap();
        let loaded = load(&path).unwrap();
        let _ = std::fs::remove_file(&path);
        assert!(!loaded.paragraph(0).spans[0].face.underline);
        assert!(loaded.paragraph(0).spans[1].face.underline);
        assert_eq!(loaded.paragraph(0).format.space_after, 400);
        assert_eq!(loaded.paragraph(0).format.indent_first, 480);
    }

    #[test]
    fn sample_keeps_table_shade_and_border_color() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../../../web/office/demo/public/sample.docx");
        let document = load(&path).unwrap();
        let shaded = document.blocks.iter().find_map(|block| {
            let word_model::Block::Paragraph(paragraph) = block;
            (paragraph.text == "项目").then_some(paragraph)
        });
        let paragraph = shaded.expect("样例表格标题");
        assert_eq!(paragraph.flow.shade, 0x00D6_E3F0);
        assert_eq!(paragraph.flow.rule_color, 0x001F_4E79);
        assert!(paragraph.flow.rules != 0);
    }

    #[test]
    fn drawing_keeps_embedded_picture() {
        let path =
            std::env::temp_dir().join(format!("office-engine-pic-{}.docx", std::process::id()));
        write_picture_docx(&path);
        let document = load(&path).unwrap();
        let _ = std::fs::remove_file(&path);
        let picture = document
            .blocks
            .iter()
            .find_map(|block| {
                let word_model::Block::Paragraph(paragraph) = block;
                paragraph.picture.as_ref()
            })
            .expect("图片段落");
        assert!(!picture.bytes.is_empty());
        assert!(picture.width_twip > 0);
        assert!(picture.height_twip > 0);
    }

    fn write_picture_docx(path: &std::path::Path) {
        use std::io::Write;
        use zip::write::SimpleFileOptions;
        use zip::{CompressionMethod, ZipWriter};

        const PNG: &[u8] = &[
            137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1,
            8, 2, 0, 0, 0, 144, 119, 83, 222, 0, 0, 0, 12, 73, 68, 65, 84, 120, 156, 99, 248, 207,
            192, 0, 0, 3, 1, 1, 0, 201, 254, 146, 239, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96,
            130,
        ];
        let file = std::fs::File::create(path).unwrap();
        let mut zip = ZipWriter::new(file);
        let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        let parts = [
            (
                "[Content_Types].xml",
                r#"<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="png" ContentType="image/png"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>"#,
            ),
            (
                "word/_rels/document.xml.rels",
                r#"<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/></Relationships>"#,
            ),
            (
                "word/document.xml",
                r#"<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><w:body><w:p><w:r><w:drawing><wp:inline><wp:extent cx="914400" cy="914400"/><a:blip r:embed="rId4"/></wp:inline></w:drawing></w:r></w:p></w:body></w:document>"#,
            ),
        ];
        for (name, xml) in parts {
            zip.start_file(name, options).unwrap();
            zip.write_all(xml.as_bytes()).unwrap();
        }
        zip.start_file("word/media/image1.png", options).unwrap();
        zip.write_all(PNG).unwrap();
        zip.finish().unwrap();
    }
}
