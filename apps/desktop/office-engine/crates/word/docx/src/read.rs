//! 读 word/document.xml。图片和对象整段跳过，文字留下来。

use std::fs::File;
use std::io::Read;
use std::path::Path;

use quick_xml::events::{BytesStart, Event};
use quick_xml::name::QName;
use quick_xml::Reader;
use word_model::{Align, Block, Document, Face, PageSetup, Paragraph, Span};
use zip::ZipArchive;

use crate::styles::{apply_ind, apply_spacing, StyleSet};
use crate::DocxError;

mod lists;
mod mark;
mod props;
mod theme;

pub fn load(path: &Path) -> Result<Document, DocxError> {
    let file = File::open(path)?;
    let mut archive = ZipArchive::new(file)?;
    let styles = match read_xml(&mut archive, "word/styles.xml") {
        Ok(xml) => StyleSet::parse(&xml),
        Err(_) => StyleSet::parse(""),
    };
    let numbering = match read_xml(&mut archive, "word/numbering.xml") {
        Ok(xml) => xml,
        Err(_) => String::new(),
    };
    let theme = match read_xml(&mut archive, "word/theme/theme1.xml") {
        Ok(xml) => theme::Theme::parse(&xml),
        Err(_) => theme::Theme::parse(""),
    };
    let xml = read_xml(&mut archive, "word/document.xml")?;
    parse_document(&xml, &styles, &numbering, &theme)
}

fn read_xml(archive: &mut ZipArchive<File>, name: &str) -> Result<String, DocxError> {
    let mut entry = archive.by_name(name)?;
    let mut xml = String::new();
    entry.read_to_string(&mut xml)?;
    Ok(xml)
}

struct RunBuild {
    face: Face,
    text: String,
}

fn parse_document(
    xml: &str,
    styles: &StyleSet,
    numbering: &str,
    theme: &theme::Theme,
) -> Result<Document, DocxError> {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(false);
    let mut page = PageSetup::a4();
    let mut blocks = Vec::new();
    let mut paragraph: Option<Paragraph> = None;
    let mut run: Option<RunBuild> = None;
    let mut base_face = styles.look(None).face;
    let mut in_text = false;
    let mut skip = 0i32;
    let mut marks = mark::Marks::parse(numbering);

    loop {
        match reader.read_event() {
            Ok(Event::Start(event)) => {
                if skip > 0 {
                    skip += 1;
                    continue;
                }
                let name = local(event.name());
                if matches!(name.as_slice(), b"drawing" | b"pict" | b"object") {
                    skip = 1;
                    continue;
                }
                marks.start(&name, &event);
                on_start(
                    &name,
                    &event,
                    styles,
                    theme,
                    &mut page,
                    &mut paragraph,
                    &mut run,
                    &mut base_face,
                    &mut in_text,
                    &mut marks,
                )?;
            }
            Ok(Event::Empty(event)) => {
                if skip > 0 {
                    continue;
                }
                let name = local(event.name());
                marks.start(&name, &event);
                if name.as_slice() == b"jc" {
                    if let Some(value) = attr(&event, b"val") {
                        if let Some(paragraph) = paragraph.as_mut() {
                            paragraph.align = align_of(&value);
                        }
                    }
                } else if name.as_slice() == b"pStyle" {
                    if let Some(id) = attr(&event, b"val") {
                        let look = styles.look(Some(&id));
                        if let Some(paragraph) = paragraph.as_mut() {
                            paragraph.align = look.align;
                            paragraph.format = look.format;
                        }
                        base_face = look.face;
                    }
                } else if matches!(name.as_slice(), b"br" | b"cr") {
                    break_paragraph(&mut blocks, &mut paragraph, &mut run);
                } else {
                    on_empty(
                        &name,
                        &event,
                        theme,
                        &mut page,
                        &mut paragraph,
                        &mut run,
                        &mut base_face,
                    )?;
                }
            }
            Ok(Event::Text(event)) => {
                if skip > 0 || !in_text {
                    continue;
                }
                let text = event
                    .unescape()
                    .map_err(|error| DocxError::Xml(error.to_string()))?;
                if let Some(run) = run.as_mut() {
                    run.text.push_str(&text);
                }
            }
            Ok(Event::End(event)) => {
                if skip > 0 {
                    skip -= 1;
                    continue;
                }
                let name = local(event.name());
                match name.as_slice() {
                    b"t" => in_text = false,
                    b"r" => {
                        if let (Some(paragraph), Some(run)) = (paragraph.as_mut(), run.take()) {
                            push_run(paragraph, run);
                        }
                    }
                    b"p" => {
                        if let Some(mut paragraph) = paragraph.take() {
                            if paragraph.text.is_empty() && paragraph.spans.is_empty() {
                                paragraph.spans.push(Span {
                                    start: 0,
                                    end: 0,
                                    face: base_face.clone(),
                                });
                            }
                            marks.finish(&mut paragraph);
                            blocks.push(Block::Paragraph(paragraph));
                            marks.seal(&mut blocks);
                        }
                    }
                    _ => marks.end(&name, &mut blocks),
                }
            }
            Ok(Event::Eof) => break,
            Err(error) => return Err(DocxError::Xml(error.to_string())),
            _ => {}
        }
    }

    if blocks.is_empty() {
        blocks.push(Block::Paragraph(Paragraph::empty()));
    }
    Ok(Document { page, blocks })
}

fn on_start(
    name: &[u8],
    event: &BytesStart<'_>,
    styles: &StyleSet,
    theme: &theme::Theme,
    page: &mut PageSetup,
    paragraph: &mut Option<Paragraph>,
    run: &mut Option<RunBuild>,
    base_face: &mut Face,
    in_text: &mut bool,
    marks: &mut mark::Marks,
) -> Result<(), DocxError> {
    if name == b"p" {
        let look = styles.look(None);
        let mut blank = Paragraph::empty();
        blank.align = look.align;
        blank.format = look.format;
        marks.begin_paragraph(&mut blank);
        *paragraph = Some(blank);
        *run = None;
        *base_face = look.face;
        return Ok(());
    }
    if name == b"pStyle" {
        if let Some(id) = attr(event, b"val") {
            let look = styles.look(Some(&id));
            if let Some(paragraph) = paragraph.as_mut() {
                paragraph.align = look.align;
                paragraph.format = look.format;
            }
            *base_face = look.face;
        }
        return Ok(());
    }
    if run.is_none() && touch_paragraph(name, event, paragraph) {
        return Ok(());
    }
    if apply_props(name, event, theme, page, run, base_face) {
        return Ok(());
    }
    match name {
        b"jc" => {
            if let Some(value) = attr(event, b"val") {
                if let Some(paragraph) = paragraph.as_mut() {
                    paragraph.align = align_of(&value);
                }
            }
        }
        b"r" => {
            *run = Some(RunBuild {
                face: base_face.clone(),
                text: String::new(),
            });
        }
        b"t" => *in_text = true,
        _ => {}
    }
    Ok(())
}

fn on_empty(
    name: &[u8],
    event: &BytesStart<'_>,
    theme: &theme::Theme,
    page: &mut PageSetup,
    paragraph: &mut Option<Paragraph>,
    run: &mut Option<RunBuild>,
    base_face: &mut Face,
) -> Result<(), DocxError> {
    if run.is_none() && touch_paragraph(name, event, paragraph) {
        return Ok(());
    }
    if apply_props(name, event, theme, page, run, base_face) {
        return Ok(());
    }
    if name == b"tab" {
        if let Some(run) = run.as_mut() {
            run.text.push('\t');
        }
    }
    Ok(())
}

fn touch_paragraph(name: &[u8], event: &BytesStart<'_>, paragraph: &mut Option<Paragraph>) -> bool {
    let Some(paragraph) = paragraph.as_mut() else {
        return false;
    };
    match name {
        b"spacing" => apply_spacing(&mut paragraph.format, event),
        b"ind" => apply_ind(&mut paragraph.format, event),
        _ => return false,
    }
    true
}

fn apply_props(
    name: &[u8],
    event: &BytesStart<'_>,
    theme: &theme::Theme,
    page: &mut PageSetup,
    run: &mut Option<RunBuild>,
    base_face: &mut Face,
) -> bool {
    let face = match run.as_mut() {
        Some(run) => &mut run.face,
        None => base_face,
    };
    match name {
        b"rFonts" => props::set_font(face, event, theme),
        b"b" => props::set_toggle(face, event, true),
        b"i" => props::set_toggle(face, event, false),
        b"sz" => props::set_size(face, event),
        b"u" => props::set_underline(face, event),
        b"strike" => props::set_strike(face, event),
        b"color" => props::set_color(face, event),
        b"spacing" => props::set_spacing(face, event),
        b"w" => props::set_width(face, event),
        b"position" => props::set_rise(face, event),
        b"pgSz" => props::read_page_size(page, event),
        b"pgMar" => props::read_margins(page, event),
        _ => return false,
    }
    true
}

fn break_paragraph(
    blocks: &mut Vec<Block>,
    paragraph: &mut Option<Paragraph>,
    run: &mut Option<RunBuild>,
) {
    if let (Some(paragraph), Some(run)) = (paragraph.as_mut(), run.as_mut()) {
        push_text(paragraph, &run.face, &std::mem::take(&mut run.text));
    }
    let align = paragraph
        .as_ref()
        .map(|item| item.align)
        .unwrap_or(Align::Start);
    if let Some(finished) = paragraph.take() {
        blocks.push(Block::Paragraph(finished));
    }
    let mut next = Paragraph::empty();
    next.align = align;
    *paragraph = Some(next);
}

fn push_run(paragraph: &mut Paragraph, run: RunBuild) {
    push_text(paragraph, &run.face, &run.text);
}

fn push_text(paragraph: &mut Paragraph, face: &Face, text: &str) {
    if text.is_empty() {
        return;
    }
    let start = paragraph.text.len();
    paragraph.text.push_str(text);
    paragraph.spans.push(Span {
        start,
        end: paragraph.text.len(),
        face: face.clone(),
    });
    paragraph.generation = paragraph.generation.wrapping_add(1);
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
