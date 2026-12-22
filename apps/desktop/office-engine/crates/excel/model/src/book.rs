//! 工作表和工作簿。格子外观跟着单元格走。

use std::collections::HashMap;

use crate::{Cell, CellLook, CellRef, Merge, Value};

#[derive(Clone, Debug, PartialEq)]
pub struct Sheet {
    pub name: String,
    cells: Vec<Cell>,
    index: HashMap<(u32, u32), usize>,
    merges: Vec<Merge>,
    cols: Vec<(u32, u32, f32)>,
    rows: HashMap<u32, f32>,
    default_col: f32,
    default_row: f32,
    freeze_cols: u32,
    freeze_rows: u32,
}

impl Sheet {
    pub fn new(name: impl Into<String>) -> Self {
        Self {
            name: name.into(),
            cells: Vec::new(),
            index: HashMap::new(),
            merges: Vec::new(),
            cols: Vec::new(),
            rows: HashMap::new(),
            default_col: 8.43,
            default_row: 15.0,
            freeze_cols: 0,
            freeze_rows: 0,
        }
    }

    pub fn col_width(&self, column: u32) -> f32 {
        self.cols
            .iter()
            .find(|(min, max, _)| column + 1 >= *min && column < *max)
            .map(|(_, _, width)| *width)
            .unwrap_or(self.default_col)
    }

    pub fn row_height(&self, row: u32) -> f32 {
        self.rows.get(&row).copied().unwrap_or(self.default_row)
    }

    pub fn set_default_size(&mut self, col: Option<f32>, row: Option<f32>) {
        if let Some(col) = col.filter(|value| *value > 0.0) {
            self.default_col = col;
        }
        if let Some(row) = row.filter(|value| *value > 0.0) {
            self.default_row = row;
        }
    }

    pub fn set_col_width(&mut self, min: u32, max: u32, width: f32) {
        if min == 0 || max < min {
            return;
        }
        self.cols.push((min, max, width.max(0.0)));
    }

    pub fn set_row_height(&mut self, row: u32, height: f32) {
        self.rows.insert(row, height.max(0.0));
    }

    pub fn freeze_cols(&self) -> u32 {
        self.freeze_cols
    }

    pub fn freeze_rows(&self) -> u32 {
        self.freeze_rows
    }

    pub fn set_freeze(&mut self, cols: u32, rows: u32) {
        self.freeze_cols = cols;
        self.freeze_rows = rows;
    }

    pub fn cells(&self) -> &[Cell] {
        &self.cells
    }

    pub fn merges(&self) -> &[Merge] {
        &self.merges
    }

    pub fn cell(&self, at: CellRef) -> Option<&Cell> {
        let index = *self.index.get(&(at.column, at.row))?;
        self.cells.get(index)
    }

    pub fn merge_at(&self, at: CellRef) -> Option<Merge> {
        self.merges.iter().copied().find(|merge| merge.contains(at))
    }

    pub fn copy_cells_from(&mut self, cells: &[Cell]) {
        self.cells = cells.to_vec();
        self.reindex();
    }

    pub fn copy_sheet_from(&mut self, other: &Sheet) {
        self.name = other.name.clone();
        self.cells = other.cells.clone();
        self.merges = other.merges.clone();
        self.cols = other.cols.clone();
        self.rows = other.rows.clone();
        self.default_col = other.default_col;
        self.default_row = other.default_row;
        self.freeze_cols = other.freeze_cols;
        self.freeze_rows = other.freeze_rows;
        self.reindex();
    }

    pub fn set_merges(&mut self, merges: Vec<Merge>) {
        self.merges = merges;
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
        self.cells.push(Cell {
            at,
            value,
            formula,
            look: CellLook::plain(),
        });
    }

    pub fn set_look(&mut self, at: CellRef, look: CellLook) {
        if let Some(index) = self.index.get(&(at.column, at.row)).copied() {
            self.cells[index].look = look;
            return;
        }
        if !look.styled() {
            return;
        }
        self.index.insert((at.column, at.row), self.cells.len());
        self.cells.push(Cell {
            at,
            value: Value::Empty,
            formula: None,
            look,
        });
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
