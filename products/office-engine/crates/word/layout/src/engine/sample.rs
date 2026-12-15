use super::LayoutEngine;
use word_model::{Block, Document, Face, LineRule, Paragraph, Span};

#[test]
fn at_least_line_spacing_stays_on_one_page() {
    let mut document = Document::new();
    document.blocks.clear();
    for _ in 0..46 {
        let mut paragraph = Paragraph::empty();
        paragraph.text = "正文".to_string();
        paragraph.format.space_before = 0;
        paragraph.format.space_after = 0;
        paragraph.format.line = 288;
        paragraph.format.line_rule = LineRule::AtLeast;
        let mut face = Face::body();
        face.half_points = 24;
        paragraph.spans.push(Span {
            start: 0,
            end: paragraph.text.len(),
            face,
        });
        document.blocks.push(Block::Paragraph(paragraph));
    }
    let mut engine = LayoutEngine::new();
    engine.sync(&document, 1.0);
    assert_eq!(engine.frame().pages.len(), 1);
}

#[test]
fn sample_resumes_open_on_one_page() {
    for path in [
        "/Users/zhangbo3.vendor/Desktop/乱七八糟的文件/蹇美玲-简历.docx",
        "/Users/zhangbo3.vendor/Desktop/蹇美玲-大专.docx",
    ] {
        if !std::path::Path::new(path).exists() {
            continue;
        }
        let document = word_docx::load(std::path::Path::new(path)).expect(path);
        let text: String = document
            .blocks
            .iter()
            .map(|block| {
                let Block::Paragraph(paragraph) = block;
                paragraph.text.clone()
            })
            .collect();
        let marker = if path.contains("简历") {
            "1. "
        } else {
            "\u{f0d8}"
        };
        assert!(text.contains(marker), "{path} 没有列表标记");
        if path.contains("大专") {
            assert_resume_styles(&document);
        }
        let mut engine = LayoutEngine::new();
        engine.sync(&document, 1.0);
        if path.contains("大专") {
            assert_heading_sits_on_the_following_text(engine.frame(), &document);
        }
        let pages = engine.frame().pages.len();
        assert_eq!(pages, 1, "{path} 排成了 {pages} 页");
    }
}

fn assert_resume_styles(document: &Document) {
    let Block::Paragraph(title) = &document.blocks[0];
    assert_eq!(title.spans[0].face.font, "宋体");
    assert_eq!(title.spans[0].face.half_points, 43);
    assert!(document.blocks.iter().any(|block| {
        let Block::Paragraph(item) = block;
        item.spans
            .iter()
            .any(|span| span.face.spacing == -11 && span.face.rise == -2)
    }));
    assert!(document.blocks.iter().any(|block| {
        let Block::Paragraph(item) = block;
        item.flow.outer_height == 9462 && item.flow.outer_rules & 0b11 == 0b11
    }));
    assert!(document.blocks.iter().any(|block| {
        let Block::Paragraph(item) = block;
        item.flow.pad_left == 108 && item.flow.cells > 1
    }));
    assert!(document.blocks.iter().any(|block| {
        let Block::Paragraph(item) = block;
        item.spans
            .first()
            .is_some_and(|span| span.face.font == "Wingdings")
    }));
    assert!(document.blocks.iter().any(|block| {
        let Block::Paragraph(item) = block;
        item.text.contains("教育经历") && item.format.space_after == 0
    }));
}

fn assert_heading_sits_on_the_following_text(frame: &super::Frame, document: &Document) {
    let page = &frame.pages[0];
    let heading = page
        .lines
        .iter()
        .position(|line| {
            let Block::Paragraph(item) = &document.blocks[line.paragraph];
            item.text.contains("教育经历")
        })
        .expect("教育经历");
    let next = heading + 1;
    assert!(next < page.lines.len(), "教育经历后面没有内容");
    let gap = page.lines[next].y - (page.lines[heading].y + page.lines[heading].height);
    assert!(gap < 40.0, "教育经历下面空了 {gap:.1} px");
}
