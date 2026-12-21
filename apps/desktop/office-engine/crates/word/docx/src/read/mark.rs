//! 编号、分栏和表格行。读文档时记到段落上，排版再按这个摆。

use quick_xml::events::BytesStart;
use word_model::{Block, Face, Paragraph, Span};

use super::attr;
use super::lists::Lists;

pub(super) struct Marks {
    lists: Lists,
    in_paragraph: bool,
    in_section: bool,
    section_ready: bool,
    pending_columns: u8,
    pending_gap: i32,
    section_at: usize,
    next_section: u32,
    tables: Vec<Table>,
    next_row: u32,
    num_id: u32,
    saw_num: bool,
    /// 1 是单元格边距，2 是单元格边线。
    edge: u8,
}

struct Table {
    row: u32,
    cell: u16,
    width: i32,
    row_height: i32,
    pad_left: i32,
    pad_right: i32,
    rules: u8,
    outer: u32,
    outer_height: i32,
    outer_rules: u8,
    shade: u32,
    rule_color: u32,
    table_rules: u8,
    table_color: u32,
}

impl Marks {
    pub(super) fn parse(xml: &str) -> Self {
        Self {
            lists: Lists::parse(xml),
            in_paragraph: false,
            in_section: false,
            section_ready: false,
            pending_columns: 1,
            pending_gap: 0,
            section_at: 0,
            next_section: 1,
            tables: Vec::new(),
            next_row: 0,
            num_id: 0,
            saw_num: false,
            edge: 0,
        }
    }

    pub(super) fn start(&mut self, name: &[u8], event: &BytesStart<'_>) {
        if matches!(
            name,
            b"top" | b"bottom" | b"left" | b"right" | b"insideH" | b"insideV"
        ) {
            self.note_edge(name, event);
            return;
        }
        self.edge = 0;
        match name {
            b"p" => {
                self.in_paragraph = true;
                self.saw_num = false;
                self.num_id = 0;
            }
            b"tbl" => self.tables.push(self.nested_table()),
            b"tr" => self.begin_row(),
            b"trHeight" => self.note_row_height(event),
            b"tc" => {
                if let Some(table) = self.tables.last_mut() {
                    table.rules = table.table_rules;
                    table.rule_color = table.table_color;
                    table.shade = 0;
                    table.width = 0;
                }
            }
            b"shd" => {
                if let Some(table) = self.tables.last_mut() {
                    if let Some(fill) = attr(event, b"fill") {
                        if !fill.eq_ignore_ascii_case("auto") {
                            table.shade =
                                u32::from_str_radix(fill.trim(), 16).unwrap_or(0) & 0x00FF_FFFF;
                        }
                    }
                }
            }
            b"tcW" => {
                if let Some(table) = self.tables.last_mut() {
                    if event_type(event) != "pct" {
                        table.width = attr_i32(event, b"w");
                    }
                }
            }
            b"sectPr" => {
                self.in_section = true;
                self.pending_columns = 1;
                self.pending_gap = 0;
            }
            b"cols" => {
                if self.in_section {
                    self.pending_columns = attr_i32(event, b"num").clamp(1, 8) as u8;
                    let gap = attr_i32(event, b"space");
                    if gap > 0 {
                        self.pending_gap = gap;
                    }
                }
            }
            b"col" => {
                if self.in_section {
                    let gap = attr_i32(event, b"space");
                    if gap > 0 {
                        self.pending_gap = gap;
                    }
                }
            }
            b"numId" => {
                self.saw_num = true;
                self.num_id = attr_i32(event, b"val").max(0) as u32;
            }
            b"tblCellMar" => self.edge = 1,
            b"tcBorders" => self.edge = 2,
            b"tblBorders" => self.edge = 3,
            _ => {}
        }
    }

    pub(super) fn begin_paragraph(&mut self, paragraph: &mut Paragraph) {
        let Some(table) = self.tables.last() else {
            return;
        };
        paragraph.flow.row = table.row;
        paragraph.flow.cell = table.cell;
        paragraph.flow.width = table.width;
        paragraph.flow.row_height = table.row_height;
        paragraph.flow.pad_left = table.pad_left;
        paragraph.flow.pad_right = table.pad_right;
        paragraph.flow.rules = table.rules;
        paragraph.flow.outer = table.outer;
        paragraph.flow.outer_height = table.outer_height;
        paragraph.flow.outer_rules = table.outer_rules;
        paragraph.flow.shade = table.shade;
        paragraph.flow.rule_color = table.rule_color;
    }

    pub(super) fn finish(&mut self, paragraph: &mut Paragraph) {
        self.in_paragraph = false;
        if self.saw_num && self.num_id > 0 {
            if let Some((marker, font)) = self.lists.marker(self.num_id) {
                if paragraph.format.indent_left == 0 && paragraph.format.indent_first == 0 {
                    if let Some(level) = self.lists.level(self.num_id) {
                        if level.left != 0 || level.hanging != 0 {
                            paragraph.format.indent_left = level.left;
                            paragraph.format.indent_first = -level.hanging;
                        }
                    }
                }
                prefix(paragraph, &marker, &font);
            }
        }
    }

    pub(super) fn end(&mut self, name: &[u8], blocks: &mut [Block]) {
        match name {
            b"tc" => {
                if let Some(table) = self.tables.last_mut() {
                    table.cell += 1;
                    table.width = 0;
                }
            }
            b"tr" => {
                let Some(table) = self.tables.last() else {
                    return;
                };
                let row = table.row;
                let cells = table.cell;
                for block in blocks.iter_mut() {
                    let Block::Paragraph(paragraph) = block;
                    if paragraph.flow.row == row {
                        paragraph.flow.cells = cells;
                    }
                }
            }
            b"tbl" => {
                self.tables.pop();
            }
            b"sectPr" => {
                self.in_section = false;
                self.section_ready = true;
                if !self.in_paragraph {
                    self.seal(blocks);
                }
            }
            _ => {}
        }
    }

    pub(super) fn seal(&mut self, blocks: &mut [Block]) {
        if !self.section_ready {
            return;
        }
        self.section_ready = false;
        let id = self.next_section;
        self.next_section += 1;
        for block in &mut blocks[self.section_at..] {
            let Block::Paragraph(paragraph) = block;
            paragraph.flow.columns = self.pending_columns;
            paragraph.flow.section = id;
            paragraph.flow.gap = self.pending_gap;
        }
        self.section_at = blocks.len();
    }

    fn nested_table(&self) -> Table {
        let parent = self.tables.last();
        Table {
            row: 0,
            cell: 0,
            width: 0,
            row_height: 0,
            pad_left: 0,
            pad_right: 0,
            rules: 0,
            outer: parent.map(|table| table.outer).unwrap_or(0),
            outer_height: parent.map(|table| table.outer_height).unwrap_or(0),
            outer_rules: parent.map(|table| table.outer_rules).unwrap_or(0),
            shade: 0,
            rule_color: 0,
            table_rules: 0,
            table_color: 0,
        }
    }

    fn begin_row(&mut self) {
        self.next_row += 1;
        let outermost = self.tables.len() == 1;
        let row = self.next_row;
        let Some(table) = self.tables.last_mut() else {
            return;
        };
        table.row = row;
        table.cell = 0;
        table.width = 0;
        table.row_height = 0;
        table.rules = table.table_rules;
        table.shade = 0;
        if outermost {
            table.outer = row;
            table.outer_height = 0;
            table.outer_rules = table.table_rules;
        }
    }

    fn note_row_height(&mut self, event: &BytesStart<'_>) {
        let outermost = self.tables.len() == 1;
        let height = attr_i32(event, b"val");
        let Some(table) = self.tables.last_mut() else {
            return;
        };
        table.row_height = height;
        if outermost {
            table.outer_height = height;
        }
    }

    fn note_edge(&mut self, name: &[u8], event: &BytesStart<'_>) {
        let edge = self.edge;
        let outermost = self.tables.len() == 1;
        let Some(table) = self.tables.last_mut() else {
            return;
        };
        let amount = attr_i32(event, b"w");
        match (edge, name) {
            (1, b"left") => table.pad_left = amount,
            (1, b"right") => table.pad_right = amount,
            (2, _) if rule_on(event) => {
                table.rules |= rule_bit(name);
                if let Some(color) = attr(event, b"color") {
                    if !color.eq_ignore_ascii_case("auto") {
                        table.rule_color =
                            u32::from_str_radix(color.trim(), 16).unwrap_or(0) & 0x00FF_FFFF;
                    }
                }
                if outermost {
                    table.outer_rules = table.rules;
                }
            }
            (3, _) if rule_on(event) => {
                table.table_rules |= rule_bit(name);
                table.rules |= rule_bit(name);
                if let Some(color) = attr(event, b"color") {
                    if !color.eq_ignore_ascii_case("auto") {
                        table.table_color =
                            u32::from_str_radix(color.trim(), 16).unwrap_or(0) & 0x00FF_FFFF;
                        table.rule_color = table.table_color;
                    }
                }
                if outermost {
                    table.outer_rules = table.table_rules;
                }
            }
            _ => {}
        }
    }
}

fn prefix(paragraph: &mut Paragraph, marker: &str, font: &str) {
    if marker.is_empty() {
        return;
    }
    let added = marker.len();
    paragraph.text.insert_str(0, marker);
    let mut face = paragraph
        .spans
        .first()
        .map(|span| span.face.clone())
        .unwrap_or_else(Face::body);
    if !font.is_empty() {
        face.font = font.to_string();
        face.bold = false;
        face.italic = false;
        face.spacing = 0;
        face.width = 100;
        face.rise = 0;
    }
    for span in &mut paragraph.spans {
        span.start += added;
        span.end += added;
    }
    paragraph.spans.insert(
        0,
        Span {
            start: 0,
            end: added,
            face,
        },
    );
}

fn rule_on(event: &BytesStart<'_>) -> bool {
    !matches!(attr(event, b"val").as_deref(), Some("none" | "nil"))
}

fn rule_bit(name: &[u8]) -> u8 {
    match name {
        b"top" => 1,
        b"bottom" => 2,
        b"insideH" => 3,
        b"left" => 4,
        b"right" => 8,
        b"insideV" => 12,
        _ => 0,
    }
}

fn event_type(event: &BytesStart<'_>) -> String {
    attr(event, b"type").unwrap_or_default()
}

fn attr_i32(event: &BytesStart<'_>, name: &[u8]) -> i32 {
    attr(event, name)
        .and_then(|value| value.parse().ok())
        .unwrap_or(0)
}
