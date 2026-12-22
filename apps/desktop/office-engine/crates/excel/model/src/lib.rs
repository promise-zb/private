//! Excel 工作簿：工作表和单元格。
//! 公式文本存在单元格上。计算在 excel-calc，读写在 excel-xlsx，窗口在 excel-app。

mod book;
mod cell;

pub use book::{Sheet, Workbook};
pub use cell::{Cell, CellAlign, CellLook, CellRef, Merge, Value};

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

    #[test]
    fn merge_keeps_the_top_left_cell() {
        let merge = Merge::parse("B1:C2").unwrap();
        assert!(merge.origin(CellRef { column: 1, row: 0 }));
        assert!(merge.contains(CellRef { column: 2, row: 1 }));
        assert!(!merge.origin(CellRef { column: 2, row: 0 }));
    }
}
