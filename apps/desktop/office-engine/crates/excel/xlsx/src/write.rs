//! 把工作簿写成 Excel 能打开的 xlsx。

use std::fs::File;
use std::io::Write;
use std::path::Path;

use excel_model::{Cell, Sheet, Value, Workbook};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

use crate::XlsxError;

pub fn save(path: &Path, book: &Workbook) -> Result<(), XlsxError> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    let file = File::create(path)?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    let mut strings = Vec::new();
    let mut sheets = Vec::new();
    for index in 0..book.sheet_count() {
        sheets.push(sheet_xml(book.sheet(index), &mut strings));
    }
    write_part(
        &mut zip,
        options,
        "[Content_Types].xml",
        &content_types(book.sheet_count()),
    )?;
    write_part(&mut zip, options, "_rels/.rels", PACKAGE_RELS)?;
    write_part(&mut zip, options, "xl/workbook.xml", &workbook_xml(book))?;
    write_part(
        &mut zip,
        options,
        "xl/_rels/workbook.xml.rels",
        &workbook_rels(book.sheet_count()),
    )?;
    write_part(&mut zip, options, "xl/styles.xml", STYLES)?;
    write_part(
        &mut zip,
        options,
        "xl/sharedStrings.xml",
        &strings_xml(&strings),
    )?;
    for (index, xml) in sheets.iter().enumerate() {
        write_part(
            &mut zip,
            options,
            &format!("xl/worksheets/sheet{}.xml", index + 1),
            xml,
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
) -> Result<(), XlsxError> {
    zip.start_file(name, options)?;
    zip.write_all(contents.as_bytes())?;
    Ok(())
}

fn content_types(count: usize) -> String {
    let mut sheets = String::new();
    for index in 1..=count {
        sheets.push_str(&format!(
            "<Override PartName=\"/xl/worksheets/sheet{index}.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>"
        ));
    }
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
  {sheets}
</Types>"#
    )
}

fn workbook_xml(book: &Workbook) -> String {
    let mut sheets = String::new();
    for index in 0..book.sheet_count() {
        let name = escape(book.sheet(index).name.as_str());
        let id = index + 1;
        sheets.push_str(&format!(
            "<sheet name=\"{name}\" sheetId=\"{id}\" r:id=\"rId{id}\"/>"
        ));
    }
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>{sheets}</sheets>
</workbook>"#
    )
}

fn workbook_rels(count: usize) -> String {
    let mut rels = String::new();
    for index in 1..=count {
        rels.push_str(&format!(
            "<Relationship Id=\"rId{index}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet{index}.xml\"/>"
        ));
    }
    let styles = count + 1;
    let strings = count + 2;
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  {rels}
  <Relationship Id="rId{styles}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId{strings}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>"#
    )
}

fn strings_xml(strings: &[String]) -> String {
    let mut items = String::new();
    for text in strings {
        items.push_str(&format!(
            "<si><t xml:space=\"preserve\">{}</t></si>",
            escape(text)
        ));
    }
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="{count}" uniqueCount="{count}">{items}</sst>"#,
        count = strings.len()
    )
}

fn sheet_xml(sheet: &Sheet, strings: &mut Vec<String>) -> String {
    let mut cells: Vec<&Cell> = sheet.cells().iter().collect();
    cells.sort_by_key(|cell| (cell.at.row, cell.at.column));
    cells.retain(|cell| cell.formula.is_some() || cell.value != Value::Empty);
    let mut rows = String::new();
    let mut current: Option<(u32, String)> = None;
    for cell in cells {
        let xml = cell_xml(cell, strings);
        if let Some((row, body)) = current.as_mut() {
            if *row == cell.at.row {
                body.push_str(&xml);
                continue;
            }
            rows.push_str(&format!("<row r=\"{}\">{body}</row>", *row + 1));
        }
        current = Some((cell.at.row, xml));
    }
    if let Some((row, body)) = current {
        rows.push_str(&format!("<row r=\"{}\">{body}</row>", row + 1));
    }
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>{rows}</sheetData>
</worksheet>"#
    )
}

fn cell_xml(cell: &Cell, strings: &mut Vec<String>) -> String {
    let reference = cell.at.to_a1();
    let formula = cell
        .formula
        .as_ref()
        .map(|text| {
            let body = text.trim().strip_prefix('=').unwrap_or(text.trim());
            format!("<f>{}</f>", escape(body))
        })
        .unwrap_or_default();
    let (kind, value) = match &cell.value {
        Value::Empty => (String::new(), String::new()),
        Value::Number(number) => (String::new(), format!("<v>{number}</v>")),
        Value::Text(text) if cell.formula.is_some() => (
            String::from(" t=\"str\""),
            format!("<v>{}</v>", escape(text)),
        ),
        Value::Text(text) => {
            let index = intern(strings, text);
            (String::from(" t=\"s\""), format!("<v>{index}</v>"))
        }
        Value::Bool(flag) => (
            String::from(" t=\"b\""),
            format!("<v>{}</v>", u8::from(*flag)),
        ),
        Value::Error(code) => (String::from(" t=\"e\""), format!("<v>{}</v>", escape(code))),
    };
    format!("<c r=\"{reference}\"{kind}>{formula}{value}</c>")
}

fn intern(strings: &mut Vec<String>, text: &str) -> usize {
    if let Some(index) = strings.iter().position(|item| item == text) {
        return index;
    }
    strings.push(text.to_string());
    strings.len() - 1
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

const PACKAGE_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>"#;

const STYLES: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>
</styleSheet>"#;

#[cfg(test)]
mod tests {
    use super::save;
    use crate::load;
    use excel_model::{CellRef, Value, Workbook};

    #[test]
    fn roundtrip_values_formulas_and_sheets() {
        let mut book = Workbook::new();
        book.sheet_mut(0)
            .set_cell(CellRef { column: 0, row: 0 }, Value::Number(1.0), None);
        book.sheet_mut(0)
            .set_cell(CellRef { column: 0, row: 1 }, Value::Number(2.0), None);
        book.sheet_mut(0).set_cell(
            CellRef { column: 0, row: 2 },
            Value::Number(3.0),
            Some("=SUM(A1:A2)".to_string()),
        );
        book.sheet_mut(0).set_cell(
            CellRef { column: 1, row: 0 },
            Value::Text("合计".to_string()),
            None,
        );
        book.sheet_mut(0)
            .set_cell(CellRef { column: 2, row: 0 }, Value::Bool(true), None);
        let extra = book.add_sheet("数据");
        book.sheet_mut(extra)
            .set_cell(CellRef { column: 0, row: 0 }, Value::Number(9.0), None);
        let path = std::env::temp_dir().join(format!("office-engine-{}.xlsx", std::process::id()));
        save(&path, &book).unwrap();
        let loaded = load(&path).unwrap();
        let _ = std::fs::remove_file(&path);
        assert_eq!(loaded.sheet_count(), 2);
        assert_eq!(loaded.sheet(0).name, "Sheet1");
        assert_eq!(
            loaded
                .sheet(0)
                .cell(CellRef { column: 0, row: 2 })
                .unwrap()
                .formula
                .as_deref(),
            Some("=SUM(A1:A2)")
        );
        assert_eq!(
            loaded
                .sheet(0)
                .cell(CellRef { column: 0, row: 2 })
                .unwrap()
                .value,
            Value::Number(3.0)
        );
        assert_eq!(
            loaded
                .sheet(0)
                .cell(CellRef { column: 1, row: 0 })
                .unwrap()
                .value,
            Value::Text("合计".to_string())
        );
        assert_eq!(
            loaded
                .sheet(0)
                .cell(CellRef { column: 2, row: 0 })
                .unwrap()
                .value,
            Value::Bool(true)
        );
        assert_eq!(loaded.sheet(1).name, "数据");
        assert_eq!(
            loaded
                .sheet(1)
                .cell(CellRef { column: 0, row: 0 })
                .unwrap()
                .value,
            Value::Number(9.0)
        );
    }

    #[test]
    fn sample_keeps_fill_percent_and_merge() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../../../web/office/demo/public/sample.xlsx");
        let book = load(&path).unwrap();
        let header = book.sheet(0).cell(CellRef { column: 0, row: 0 }).unwrap();
        assert_eq!(header.value, Value::Text("项目".to_string()));
        assert_eq!(header.look.fill, 0x001F_4E79);
        assert!(header.look.bold);
        assert_eq!(header.look.color, 0x00FF_FFFF);
        let rate = book.sheet(0).cell(CellRef { column: 1, row: 1 }).unwrap();
        assert_eq!(rate.value, Value::Number(0.86));
        assert_eq!(rate.look.num_fmt, 10);
        let merge = book.sheet(0).merges()[0];
        assert_eq!(merge.start, CellRef { column: 0, row: 2 });
        assert_eq!(merge.end, CellRef { column: 1, row: 2 });
        assert!((book.sheet(0).col_width(0) - 8.43).abs() < 0.01);
    }

    #[test]
    fn sheet_keeps_frozen_pane() {
        let path =
            std::env::temp_dir().join(format!("office-engine-freeze-{}.xlsx", std::process::id()));
        write_freeze_xlsx(&path);
        let book = load(&path).unwrap();
        let _ = std::fs::remove_file(&path);
        assert_eq!(book.sheet(0).freeze_cols(), 1);
        assert_eq!(book.sheet(0).freeze_rows(), 2);
    }

    fn write_freeze_xlsx(path: &std::path::Path) {
        use std::io::Write;
        use zip::write::SimpleFileOptions;
        use zip::{CompressionMethod, ZipWriter};

        let file = std::fs::File::create(path).unwrap();
        let mut zip = ZipWriter::new(file);
        let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        let parts = [
            (
                "xl/workbook.xml",
                r#"<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>"#,
            ),
            (
                "xl/_rels/workbook.xml.rels",
                r#"<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>"#,
            ),
            (
                "xl/worksheets/sheet1.xml",
                r#"<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView><pane xSplit="1" ySplit="2" state="frozen"/></sheetView></sheetViews><sheetData/></worksheet>"#,
            ),
        ];
        for (name, xml) in parts {
            zip.start_file(name, options).unwrap();
            zip.write_all(xml.as_bytes()).unwrap();
        }
        zip.finish().unwrap();
    }
}
