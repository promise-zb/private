use excel_model::{CellRef, Value, Workbook};

use super::recalc;

fn at(column: u32, row: u32) -> CellRef {
    CellRef { column, row }
}

#[test]
fn arithmetic_power_and_text() {
    let mut book = Workbook::new();
    book.sheet_mut(0)
        .set_cell(at(0, 0), Value::Empty, Some("=2^3^2".to_string()));
    book.sheet_mut(0)
        .set_cell(at(0, 1), Value::Empty, Some("=\"甲\"&\"乙\"".to_string()));
    recalc(&mut book);
    assert_eq!(
        book.sheet(0).cell(at(0, 0)).unwrap().value,
        Value::Number(512.0)
    );
    assert_eq!(
        book.sheet(0).cell(at(0, 1)).unwrap().value,
        Value::Text("甲乙".to_string())
    );
}

#[test]
fn sum_if_and_short_circuit() {
    let mut book = Workbook::new();
    book.sheet_mut(0)
        .set_cell(at(0, 0), Value::Number(1.0), None);
    book.sheet_mut(0)
        .set_cell(at(0, 1), Value::Number(2.0), None);
    book.sheet_mut(0)
        .set_cell(at(0, 2), Value::Empty, Some("=SUM(A1:A2)+1".to_string()));
    book.sheet_mut(0).set_cell(
        at(1, 0),
        Value::Empty,
        Some("=IF(A3>3,\"是\",1/0)".to_string()),
    );
    recalc(&mut book);
    assert_eq!(
        book.sheet(0).cell(at(0, 2)).unwrap().value,
        Value::Number(4.0)
    );
    assert_eq!(
        book.sheet(0).cell(at(1, 0)).unwrap().value,
        Value::Text("是".to_string())
    );
}

#[test]
fn sheet_reference_cycle_and_divide() {
    let mut book = Workbook::new();
    let data = book.add_sheet("数据");
    book.sheet_mut(data)
        .set_cell(at(0, 0), Value::Number(5.0), None);
    book.sheet_mut(0)
        .set_cell(at(0, 0), Value::Empty, Some("=数据!A1*2".to_string()));
    book.sheet_mut(0)
        .set_cell(at(1, 0), Value::Empty, Some("=1/0".to_string()));
    book.sheet_mut(0)
        .set_cell(at(2, 0), Value::Empty, Some("=C2".to_string()));
    book.sheet_mut(0)
        .set_cell(at(2, 1), Value::Empty, Some("=C1".to_string()));
    recalc(&mut book);
    assert_eq!(
        book.sheet(0).cell(at(0, 0)).unwrap().value,
        Value::Number(10.0)
    );
    assert_eq!(
        book.sheet(0).cell(at(1, 0)).unwrap().value,
        Value::Error("#DIV/0!".to_string())
    );
    assert_eq!(
        book.sheet(0).cell(at(2, 0)).unwrap().value,
        Value::Error("#CYCLE!".to_string())
    );
}

#[test]
fn percent_mod_product_and_iferror() {
    let mut book = Workbook::new();
    {
        let sheet = book.sheet_mut(0);
        sheet.set_cell(at(0, 0), Value::Empty, Some("=50%".to_string()));
        sheet.set_cell(at(0, 1), Value::Empty, Some("=MOD(-3,2)".to_string()));
        sheet.set_cell(at(0, 2), Value::Empty, Some("=SQRT(9)".to_string()));
        sheet.set_cell(
            at(0, 3),
            Value::Empty,
            Some("=IFERROR(1/0,\"x\")".to_string()),
        );
        sheet.set_cell(at(0, 4), Value::Empty, Some("=ROUNDUP(1.2,0)".to_string()));
        sheet.set_cell(
            at(1, 4),
            Value::Empty,
            Some("=ROUNDDOWN(1.8,0)".to_string()),
        );
        sheet.set_cell(at(0, 5), Value::Number(2.0), None);
        sheet.set_cell(at(1, 5), Value::Number(3.0), None);
        sheet.set_cell(at(0, 6), Value::Empty, Some("=PRODUCT(A6:B6)".to_string()));
    }
    recalc(&mut book);
    let sheet = book.sheet(0);
    assert_eq!(sheet.cell(at(0, 0)).unwrap().value, Value::Number(0.5));
    assert_eq!(sheet.cell(at(0, 1)).unwrap().value, Value::Number(1.0));
    assert_eq!(sheet.cell(at(0, 2)).unwrap().value, Value::Number(3.0));
    assert_eq!(
        sheet.cell(at(0, 3)).unwrap().value,
        Value::Text("x".to_string())
    );
    assert_eq!(sheet.cell(at(0, 4)).unwrap().value, Value::Number(2.0));
    assert_eq!(sheet.cell(at(1, 4)).unwrap().value, Value::Number(1.0));
    assert_eq!(sheet.cell(at(0, 6)).unwrap().value, Value::Number(6.0));
}
