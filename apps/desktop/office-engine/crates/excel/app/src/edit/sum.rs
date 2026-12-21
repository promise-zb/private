//! 把求和写进当前格，或写到选区下方、右侧。

use excel_model::{CellRef, Value};

use super::super::App;

impl App {
    pub(in super::super) fn insert_sum(&mut self) {
        self.commit();
        self.fill_job = None;
        let (c0, c1, r0, r1) = self.edges();
        if c0 == c1 && r0 == r1 {
            if let Some(formula) = self.sum_above(c0, r0) {
                self.write_formula(self.cursor, formula);
                return;
            }
            self.editing = Some("=SUM(".to_string());
            self.revising = true;
            self.caret = 5;
            self.wake_caret();
            self.request_redraw();
            return;
        }
        let at = if r0 == r1 {
            if c1 + 1 >= 16_384 {
                return;
            }
            CellRef {
                column: c1 + 1,
                row: r0,
            }
        } else {
            if r1 + 1 >= 1_048_576 {
                return;
            }
            CellRef {
                column: c0,
                row: r1 + 1,
            }
        };
        let formula = format!(
            "=SUM({}:{})",
            CellRef {
                column: c0,
                row: r0
            }
            .to_a1(),
            CellRef {
                column: c1,
                row: r1
            }
            .to_a1()
        );
        self.write_formula(at, formula);
        self.cursor = at;
        self.anchor = at;
        self.reveal();
    }

    fn write_formula(&mut self, at: CellRef, formula: String) {
        self.push_undo(self.mark());
        let (value, formula) = super::formula::entry_value(&formula);
        self.book.sheet_mut(self.sheet).set_cell(at, value, formula);
        excel_calc::recalc(&mut self.book);
        self.wake_caret();
        self.request_redraw();
    }

    fn sum_above(&self, column: u32, row: u32) -> Option<String> {
        if row == 0 {
            return None;
        }
        let mut start = None;
        let mut look = row - 1;
        loop {
            let number = self
                .book
                .sheet(self.sheet)
                .cell(CellRef { column, row: look })
                .is_some_and(|cell| {
                    cell.formula.is_none() && matches!(cell.value, Value::Number(_))
                });
            if !number {
                break;
            }
            start = Some(look);
            if look == 0 {
                break;
            }
            look -= 1;
        }
        let start = start?;
        Some(format!(
            "=SUM({}:{})",
            CellRef { column, row: start }.to_a1(),
            CellRef {
                column,
                row: row - 1
            }
            .to_a1()
        ))
    }
}
