//! 按依赖计算整个工作簿，并把结果写回单元格。公式文本保留。

use std::collections::HashSet;

use excel_model::{CellRef, Value, Workbook};

mod funcs;

use crate::parse::{parse_formula, Addr, Binary, Expr, Unary};

pub fn show(value: &Value) -> String {
    match value {
        Value::Empty => String::new(),
        Value::Number(number) => show_number(*number),
        Value::Text(text) => text.clone(),
        Value::Bool(true) => "TRUE".to_string(),
        Value::Bool(false) => "FALSE".to_string(),
        Value::Error(code) => code.clone(),
    }
}

pub fn recalc(book: &mut Workbook) {
    let jobs = formula_cells(book);
    let mut engine = Engine {
        book,
        stack: Vec::new(),
        done: HashSet::new(),
    };
    for (sheet, at) in jobs {
        let _ = engine.cell(sheet, at);
    }
}

struct Engine<'a> {
    book: &'a mut Workbook,
    stack: Vec<(usize, u32, u32)>,
    done: HashSet<(usize, u32, u32)>,
}

impl Engine<'_> {
    fn cell(&mut self, sheet: usize, at: CellRef) -> Value {
        let key = (sheet, at.column, at.row);
        if self.stack.contains(&key) {
            return miss("#CYCLE!");
        }
        if self.done.contains(&key) {
            return self.stored(sheet, at);
        }
        let Some(formula) = self.formula_of(sheet, at) else {
            self.done.insert(key);
            return self.stored(sheet, at);
        };
        self.stack.push(key);
        let value = match parse_formula(&formula) {
            Ok(expr) => self.eval(sheet, &expr),
            Err(()) => miss("#ERROR!"),
        };
        self.stack.pop();
        self.done.insert(key);
        self.book
            .sheet_mut(sheet)
            .set_cell(at, value.clone(), Some(formula));
        value
    }

    fn eval(&mut self, sheet: usize, expr: &Expr) -> Value {
        match expr {
            Expr::Number(number) => Value::Number(*number),
            Expr::Text(text) => Value::Text(text.clone()),
            Expr::Bool(flag) => Value::Bool(*flag),
            Expr::Name(_) => miss("#NAME?"),
            Expr::Cell(addr) => self.deref(sheet, addr),
            Expr::Range(_, _) => miss("#VALUE!"),
            Expr::Unary(op, inner) => {
                let value = self.eval(sheet, inner);
                self.unary(*op, value)
            }
            Expr::Binary(op, left, right) => {
                let left = self.eval(sheet, left);
                if is_error(&left) {
                    return left;
                }
                let right = self.eval(sheet, right);
                if is_error(&right) {
                    return right;
                }
                self.binary(*op, left, right)
            }
            Expr::Call(name, args) => self.call(sheet, name, args),
        }
    }

    fn deref(&mut self, sheet: usize, addr: &Addr) -> Value {
        match self.point(sheet, addr) {
            Ok((sheet, at)) => self.cell(sheet, at),
            Err(error) => error,
        }
    }

    fn unary(&self, op: Unary, value: Value) -> Value {
        if is_error(&value) {
            return value;
        }
        match as_number(&value) {
            Ok(number) => Value::Number(match op {
                Unary::Neg => -number,
                Unary::Pos => number,
                Unary::Percent => number / 100.0,
            }),
            Err(error) => error,
        }
    }

    fn binary(&self, op: Binary, left: Value, right: Value) -> Value {
        if op == Binary::Concat {
            return match (as_text(&left), as_text(&right)) {
                (Ok(left), Ok(right)) => Value::Text(format!("{left}{right}")),
                (Err(error), _) | (_, Err(error)) => error,
            };
        }
        if matches!(
            op,
            Binary::Eq | Binary::Ne | Binary::Lt | Binary::Gt | Binary::Le | Binary::Ge
        ) {
            return compare(op, &left, &right);
        }
        let (Ok(left), Ok(right)) = (as_number(&left), as_number(&right)) else {
            return miss("#VALUE!");
        };
        match op {
            Binary::Add => Value::Number(left + right),
            Binary::Sub => Value::Number(left - right),
            Binary::Mul => Value::Number(left * right),
            Binary::Div if right == 0.0 => miss("#DIV/0!"),
            Binary::Div => Value::Number(left / right),
            Binary::Pow if left == 0.0 && right == 0.0 => miss("#NUM!"),
            Binary::Pow => {
                let number = left.powf(right);
                if number.is_finite() {
                    Value::Number(number)
                } else {
                    miss("#NUM!")
                }
            }
            Binary::Concat
            | Binary::Eq
            | Binary::Ne
            | Binary::Lt
            | Binary::Gt
            | Binary::Le
            | Binary::Ge => miss("#VALUE!"),
        }
    }

    fn range_cells(
        &self,
        sheet: usize,
        start: &Addr,
        end: &Addr,
    ) -> Result<(usize, Vec<CellRef>), Value> {
        let left = self.point(sheet, start)?;
        let right = self.point(sheet, end)?;
        if left.0 != right.0 {
            return Err(miss("#VALUE!"));
        }
        let column_lo = start.column.min(end.column);
        let column_hi = start.column.max(end.column);
        let row_lo = start.row.min(end.row);
        let row_hi = start.row.max(end.row);
        let mut cells: Vec<CellRef> = self
            .book
            .sheet(left.0)
            .cells()
            .iter()
            .filter(|cell| {
                cell.at.column >= column_lo
                    && cell.at.column <= column_hi
                    && cell.at.row >= row_lo
                    && cell.at.row <= row_hi
            })
            .map(|cell| cell.at)
            .collect();
        cells.sort_by_key(|at| (at.row, at.column));
        Ok((left.0, cells))
    }

    fn point(&self, sheet: usize, addr: &Addr) -> Result<(usize, CellRef), Value> {
        let sheet = match &addr.sheet {
            None => sheet,
            Some(name) => (0..self.book.sheet_count())
                .find(|index| self.book.sheet(*index).name.eq_ignore_ascii_case(name))
                .ok_or_else(|| miss("#REF!"))?,
        };
        Ok((
            sheet,
            CellRef {
                column: addr.column,
                row: addr.row,
            },
        ))
    }

    fn stored(&self, sheet: usize, at: CellRef) -> Value {
        self.book
            .sheet(sheet)
            .cell(at)
            .map(|cell| cell.value.clone())
            .unwrap_or(Value::Empty)
    }

    fn formula_of(&self, sheet: usize, at: CellRef) -> Option<String> {
        self.book
            .sheet(sheet)
            .cell(at)
            .and_then(|cell| cell.formula.clone())
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Aggregate {
    Sum,
    Average,
    Min,
    Max,
    Product,
}

fn formula_cells(book: &Workbook) -> Vec<(usize, CellRef)> {
    let mut jobs = Vec::new();
    for sheet in 0..book.sheet_count() {
        for cell in book.sheet(sheet).cells() {
            if cell.formula.is_some() {
                jobs.push((sheet, cell.at));
            }
        }
    }
    jobs
}

fn as_number(value: &Value) -> Result<f64, Value> {
    match value {
        Value::Empty => Ok(0.0),
        Value::Number(number) => Ok(*number),
        Value::Bool(true) => Ok(1.0),
        Value::Bool(false) => Ok(0.0),
        Value::Text(text) => text.trim().parse().map_err(|_| miss("#VALUE!")),
        Value::Error(code) => Err(Value::Error(code.clone())),
    }
}

fn as_text(value: &Value) -> Result<String, Value> {
    match value {
        Value::Empty => Ok(String::new()),
        Value::Number(number) => Ok(show_number(*number)),
        Value::Text(text) => Ok(text.clone()),
        Value::Bool(true) => Ok("TRUE".to_string()),
        Value::Bool(false) => Ok("FALSE".to_string()),
        Value::Error(code) => Err(Value::Error(code.clone())),
    }
}

fn is_true(value: &Value) -> Result<bool, Value> {
    match value {
        Value::Bool(flag) => Ok(*flag),
        Value::Number(number) => Ok(*number != 0.0),
        Value::Empty => Ok(false),
        Value::Text(_) => Err(miss("#VALUE!")),
        Value::Error(code) => Err(Value::Error(code.clone())),
    }
}

fn compare(op: Binary, left: &Value, right: &Value) -> Value {
    let flag = if matches!(left, Value::Text(_)) && matches!(right, Value::Text(_)) {
        let order = show(left).to_lowercase().cmp(&show(right).to_lowercase());
        match op {
            Binary::Eq => order.is_eq(),
            Binary::Ne => order.is_ne(),
            Binary::Lt => order.is_lt(),
            Binary::Gt => order.is_gt(),
            Binary::Le => order.is_le(),
            Binary::Ge => order.is_ge(),
            _ => return miss("#VALUE!"),
        }
    } else {
        let (Ok(left), Ok(right)) = (as_number(left), as_number(right)) else {
            return miss("#VALUE!");
        };
        match op {
            Binary::Eq => left == right,
            Binary::Ne => left != right,
            Binary::Lt => left < right,
            Binary::Gt => left > right,
            Binary::Le => left <= right,
            Binary::Ge => left >= right,
            _ => return miss("#VALUE!"),
        }
    };
    Value::Bool(flag)
}

fn is_error(value: &Value) -> bool {
    matches!(value, Value::Error(_))
}

fn miss(code: &str) -> Value {
    Value::Error(code.to_string())
}

fn show_number(number: f64) -> String {
    let abs = number.abs();
    if !number.is_finite() || abs >= 1e15 || (number != 0.0 && abs < 1e-9) {
        return format!("{number}");
    }
    let text = format!("{number:.10}");
    let Some((head, frac)) = text.split_once('.') else {
        return text;
    };
    let frac = frac.trim_end_matches('0');
    if frac.is_empty() {
        head.into()
    } else {
        format!("{head}.{frac}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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
}
