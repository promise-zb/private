//! Excel 工作簿：工作表和单元格。
//! 公式文本存在单元格上。计算在 excel-calc，读写在 excel-xlsx，窗口在 excel-app。

use std::collections::HashMap;

/// 列 0 是 A，行 0 是第 1 行。显示成 A1 是以后窗口的事。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CellRef {
    pub column: u32,
    pub row: u32,
}

impl CellRef {
    pub fn to_a1(self) -> String {
        format!("{}{}", column_name(self.column), self.row + 1)
    }

    /// 接受 `A1` 和 `$A$1`。列最大 XFD，行最大 1048576。
    pub fn from_a1(text: &str) -> Option<Self> {
        let text = text.trim();
        let bytes = text.as_bytes();
        let mut index = 0;
        if bytes.get(index) == Some(&b'$') {
            index += 1;
        }
        let column_at = index;
        while bytes
            .get(index)
            .is_some_and(|byte| byte.is_ascii_alphabetic())
        {
            index += 1;
        }
        if index == column_at {
            return None;
        }
        let column_end = index;
        if bytes.get(index) == Some(&b'$') {
            index += 1;
        }
        let row_at = index;
        while bytes.get(index).is_some_and(|byte| byte.is_ascii_digit()) {
            index += 1;
        }
        if index != bytes.len() || index == row_at {
            return None;
        }
        let column = column_index(&text[column_at..column_end])?;
        let row: u32 = text[row_at..].parse().ok()?;
        if row == 0 || row > 1_048_576 {
            return None;
        }
        Some(Self {
            column,
            row: row - 1,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub enum Value {
    Empty,
    Number(f64),
    Text(String),
    Bool(bool),
    /// `#DIV/0!`、`#VALUE!`、`#REF!`、`#NAME?`、`#N/A`、`#NUM!`、`#ERROR!`、`#CYCLE!`。
    Error(String),
}

#[derive(Clone, Debug, PartialEq)]
pub struct Cell {
    pub at: CellRef,
    pub value: Value,
    /// 有公式时，value 只是存下来的结果，这里不算它。
    pub formula: Option<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Sheet {
    pub name: String,
    cells: Vec<Cell>,
    index: HashMap<(u32, u32), usize>,
}

impl Sheet {
    pub fn new(name: impl Into<String>) -> Self {
        Self {
            name: name.into(),
            cells: Vec::new(),
            index: HashMap::new(),
        }
    }

    pub fn cells(&self) -> &[Cell] {
        &self.cells
    }

    pub fn cell(&self, at: CellRef) -> Option<&Cell> {
        let index = *self.index.get(&(at.column, at.row))?;
        self.cells.get(index)
    }

    pub fn copy_cells_from(&mut self, cells: &[Cell]) {
        self.cells = cells.to_vec();
        self.reindex();
    }

    pub fn set_cell(&mut self, at: CellRef, value: Value, formula: Option<String>) {
        let formula = formula.filter(|text| !text.is_empty());
        if let Some(index) = self.index.get(&(at.column, at.row)).copied() {
            let cell = &mut self.cells[index];
            cell.value = value;
            cell.formula = formula;
            return;
        }
        self.index.insert((at.column, at.row), self.cells.len());
        self.cells.push(Cell { at, value, formula });
    }

    fn reindex(&mut self) {
        self.index.clear();
        for (index, cell) in self.cells.iter().enumerate() {
            self.index.insert((cell.at.column, cell.at.row), index);
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Workbook {
    sheets: Vec<Sheet>,
    active: usize,
}

impl Workbook {
    pub fn new() -> Self {
        Self {
            sheets: vec![Sheet::new("Sheet1")],
            active: 0,
        }
    }

    pub fn sheet_count(&self) -> usize {
        self.sheets.len()
    }

    pub fn active(&self) -> usize {
        self.active
    }

    pub fn set_active(&mut self, index: usize) {
        if index < self.sheets.len() {
            self.active = index;
        }
    }

    pub fn sheet(&self, index: usize) -> &Sheet {
        &self.sheets[index]
    }

    pub fn sheet_mut(&mut self, index: usize) -> &mut Sheet {
        &mut self.sheets[index]
    }

    pub fn add_sheet(&mut self, name: &str) -> usize {
        let name = unique_sheet_name(&self.sheets, name);
        self.sheets.push(Sheet::new(name));
        self.sheets.len() - 1
    }
}

impl Default for Workbook {
    fn default() -> Self {
        Self::new()
    }
}

fn unique_sheet_name(sheets: &[Sheet], raw: &str) -> String {
    let base = sanitize_sheet_name(raw).unwrap_or_else(|| format!("Sheet{}", sheets.len() + 1));
    if sheets.iter().all(|sheet| sheet.name != base) {
        return base;
    }
    let mut index = 2u32;
    loop {
        let suffix = format!(" ({index})");
        let room = 31usize.saturating_sub(suffix.chars().count());
        let head: String = base.chars().take(room).collect();
        let candidate = format!("{head}{suffix}");
        if sheets.iter().all(|sheet| sheet.name != candidate) {
            return candidate;
        }
        index += 1;
    }
}

fn column_name(mut index: u32) -> String {
    let mut letters = Vec::new();
    loop {
        letters.push(b'A' + (index % 26) as u8);
        if index < 26 {
            break;
        }
        index = index / 26 - 1;
    }
    letters.reverse();
    String::from_utf8(letters).unwrap_or_else(|_| "A".to_string())
}

fn column_index(letters: &str) -> Option<u32> {
    let mut number = 0u32;
    for byte in letters.bytes() {
        let letter = byte.to_ascii_uppercase();
        if !letter.is_ascii_uppercase() {
            return None;
        }
        number = number
            .checked_mul(26)?
            .checked_add(u32::from(letter - b'A') + 1)?;
    }
    let index = number.checked_sub(1)?;
    if index >= 16_384 {
        None
    } else {
        Some(index)
    }
}

/// Excel 表名最多 31 个字符，并且不能含 \ / ? * [ ] :。
fn sanitize_sheet_name(raw: &str) -> Option<String> {
    let name: String = raw
        .chars()
        .filter(|ch| !matches!(ch, '\\' | '/' | '?' | '*' | '[' | ']' | ':'))
        .take(31)
        .collect();
    let name = name.trim().to_string();
    if name.is_empty() {
        None
    } else {
        Some(name)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a1_roundtrip_covers_column_aa() {
        let at = CellRef::from_a1("$AA$10").unwrap();
        assert_eq!(at.column, 26);
        assert_eq!(at.row, 9);
        assert_eq!(at.to_a1(), "AA10");
        assert!(CellRef::from_a1("XFE1").is_none());
    }

    #[test]
    fn new_workbook_has_sheet1() {
        let book = Workbook::new();
        assert_eq!(book.sheet_count(), 1);
        assert_eq!(book.sheet(0).name, "Sheet1");
        assert!(book.sheet(0).cells().is_empty());
    }

    #[test]
    fn formula_is_stored_not_evaluated() {
        let mut book = Workbook::new();
        let at = CellRef { column: 0, row: 0 };
        book.sheet_mut(0)
            .set_cell(at, Value::Empty, Some("=1+2".to_string()));
        let cell = book.sheet(0).cell(at).unwrap();
        assert_eq!(cell.value, Value::Empty);
        assert_eq!(cell.formula.as_deref(), Some("=1+2"));
    }

    #[test]
    fn sheet_names_stay_unique_and_legal() {
        let mut book = Workbook::new();
        let second = book.add_sheet("Sheet1");
        assert_eq!(book.sheet(second).name, "Sheet1 (2)");
        let third = book.add_sheet("报表/一月");
        assert_eq!(book.sheet(third).name, "报表一月");
    }
}
