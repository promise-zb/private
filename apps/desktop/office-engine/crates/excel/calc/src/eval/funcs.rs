//! 函数：SUM、IF、取整、文本和计数。

use excel_model::Value;

use crate::parse::Expr;

use super::{as_number, as_text, is_error, is_true, miss, Aggregate, Engine};

impl Engine<'_> {
    pub(super) fn call(&mut self, sheet: usize, name: &str, args: &[Expr]) -> Value {
        match name.to_ascii_uppercase().as_str() {
            "SUM" => self.aggregate(sheet, args, Aggregate::Sum),
            "AVERAGE" => self.aggregate(sheet, args, Aggregate::Average),
            "MIN" => self.aggregate(sheet, args, Aggregate::Min),
            "MAX" => self.aggregate(sheet, args, Aggregate::Max),
            "COUNT" => self.count(sheet, args, false),
            "COUNTA" => self.count(sheet, args, true),
            "ABS" => self.one_number(sheet, args, f64::abs),
            "INT" => self.one_number(sheet, args, f64::floor),
            "ROUND" => self.round(sheet, args, 0),
            "ROUNDUP" => self.round(sheet, args, 1),
            "ROUNDDOWN" => self.round(sheet, args, -1),
            "MOD" => self.mod_value(sheet, args),
            "SQRT" => self.sqrt_value(sheet, args),
            "PRODUCT" => self.aggregate(sheet, args, Aggregate::Product),
            "IF" => self.if_value(sheet, args),
            "IFERROR" => self.if_error(sheet, args),
            "AND" => self.logic(sheet, args, true),
            "OR" => self.logic(sheet, args, false),
            "NOT" => self.not_value(sheet, args),
            "LEN" => self.len_text(sheet, args),
            "LEFT" | "RIGHT" | "MID" => self.slice_text(sheet, name, args),
            "TRIM" => self.trim_text(sheet, args),
            "CONCAT" => self.concat_text(sheet, args),
            _ => miss("#NAME?"),
        }
    }

    fn aggregate(&mut self, sheet: usize, args: &[Expr], kind: Aggregate) -> Value {
        if args.is_empty() {
            return miss("#N/A");
        }
        let mut numbers = Vec::new();
        for arg in args {
            match self.numbers_of(sheet, arg) {
                Ok(found) => numbers.extend(found),
                Err(error) => return error,
            }
        }
        if numbers.is_empty() {
            return if kind == Aggregate::Average {
                miss("#DIV/0!")
            } else {
                Value::Number(0.0)
            };
        }
        let total: f64 = numbers.iter().sum();
        Value::Number(match kind {
            Aggregate::Sum => total,
            Aggregate::Average => total / numbers.len() as f64,
            Aggregate::Min => numbers.into_iter().fold(f64::INFINITY, f64::min),
            Aggregate::Max => numbers.into_iter().fold(f64::NEG_INFINITY, f64::max),
            Aggregate::Product => numbers.iter().product(),
        })
    }

    fn numbers_of(&mut self, sheet: usize, expr: &Expr) -> Result<Vec<f64>, Value> {
        match expr {
            Expr::Range(start, end) => {
                let (sheet, cells) = self.range_cells(sheet, start, end)?;
                let mut numbers = Vec::new();
                for at in cells {
                    match self.cell(sheet, at) {
                        Value::Number(number) => numbers.push(number),
                        Value::Error(code) => return Err(Value::Error(code)),
                        _ => {}
                    }
                }
                Ok(numbers)
            }
            Expr::Cell(addr) => match self.deref(sheet, addr) {
                Value::Number(number) => Ok(vec![number]),
                Value::Error(code) => Err(Value::Error(code)),
                _ => Ok(Vec::new()),
            },
            other => match as_number(&self.eval(sheet, other)) {
                Ok(number) => Ok(vec![number]),
                Err(error) => Err(error),
            },
        }
    }

    fn count(&mut self, sheet: usize, args: &[Expr], any: bool) -> Value {
        if args.is_empty() {
            return miss("#N/A");
        }
        let mut total = 0usize;
        for arg in args {
            let values = match self.values_of(sheet, arg) {
                Ok(values) => values,
                Err(error) => return error,
            };
            for value in values {
                if is_error(&value) {
                    return value;
                }
                let hit = if any {
                    !matches!(value, Value::Empty)
                } else {
                    matches!(value, Value::Number(_))
                };
                if hit {
                    total += 1;
                }
            }
        }
        Value::Number(total as f64)
    }

    fn values_of(&mut self, sheet: usize, expr: &Expr) -> Result<Vec<Value>, Value> {
        match expr {
            Expr::Range(start, end) => {
                let (sheet, cells) = self.range_cells(sheet, start, end)?;
                Ok(cells.into_iter().map(|at| self.cell(sheet, at)).collect())
            }
            other => Ok(vec![self.eval(sheet, other)]),
        }
    }

    fn one_number(&mut self, sheet: usize, args: &[Expr], map: fn(f64) -> f64) -> Value {
        let Some(arg) = args.first() else {
            return miss("#N/A");
        };
        if args.len() != 1 {
            return miss("#N/A");
        }
        match as_number(&self.eval(sheet, arg)) {
            Ok(number) => Value::Number(map(number)),
            Err(error) => error,
        }
    }

    fn round(&mut self, sheet: usize, args: &[Expr], mode: i8) -> Value {
        if args.len() != 2 {
            return miss("#N/A");
        }
        let number = match as_number(&self.eval(sheet, &args[0])) {
            Ok(number) => number,
            Err(error) => return error,
        };
        let digits = match as_number(&self.eval(sheet, &args[1])) {
            Ok(number) => number,
            Err(error) => return error,
        };
        let digits = digits.round() as i32;
        let factor = 10f64.powi(digits.abs());
        let scaled = if digits >= 0 {
            number * factor
        } else {
            number / factor
        };
        let mapped = match mode {
            1 if scaled >= 0.0 => scaled.ceil(),
            1 => scaled.floor(),
            -1 if scaled >= 0.0 => scaled.floor(),
            -1 => scaled.ceil(),
            _ => scaled.round(),
        };
        let rounded = if digits >= 0 {
            mapped / factor
        } else {
            mapped * factor
        };
        if rounded.is_finite() {
            Value::Number(rounded)
        } else {
            miss("#NUM!")
        }
    }

    fn mod_value(&mut self, sheet: usize, args: &[Expr]) -> Value {
        if args.len() != 2 {
            return miss("#N/A");
        }
        let number = match as_number(&self.eval(sheet, &args[0])) {
            Ok(number) => number,
            Err(error) => return error,
        };
        let divisor = match as_number(&self.eval(sheet, &args[1])) {
            Ok(number) => number,
            Err(error) => return error,
        };
        if divisor == 0.0 {
            return miss("#DIV/0!");
        }
        Value::Number(number - divisor * (number / divisor).floor())
    }

    fn sqrt_value(&mut self, sheet: usize, args: &[Expr]) -> Value {
        if args.len() != 1 {
            return miss("#N/A");
        }
        match as_number(&self.eval(sheet, &args[0])) {
            Ok(number) if number < 0.0 => miss("#NUM!"),
            Ok(number) => Value::Number(number.sqrt()),
            Err(error) => error,
        }
    }

    fn if_error(&mut self, sheet: usize, args: &[Expr]) -> Value {
        if args.len() != 2 {
            return miss("#N/A");
        }
        let value = self.eval(sheet, &args[0]);
        if is_error(&value) {
            self.eval(sheet, &args[1])
        } else {
            value
        }
    }

    fn if_value(&mut self, sheet: usize, args: &[Expr]) -> Value {
        if args.len() != 2 && args.len() != 3 {
            return miss("#N/A");
        }
        let condition = self.eval(sheet, &args[0]);
        match is_true(&condition) {
            Ok(true) => self.eval(sheet, &args[1]),
            Ok(false) if args.len() == 3 => self.eval(sheet, &args[2]),
            Ok(false) => Value::Bool(false),
            Err(error) => error,
        }
    }

    fn logic(&mut self, sheet: usize, args: &[Expr], all: bool) -> Value {
        if args.is_empty() {
            return miss("#N/A");
        }
        let mut saw = false;
        for arg in args {
            let values = match self.values_of(sheet, arg) {
                Ok(values) => values,
                Err(error) => return error,
            };
            for value in values {
                if matches!(value, Value::Empty) {
                    continue;
                }
                match is_true(&value) {
                    Ok(flag) => {
                        saw = true;
                        if all && !flag {
                            return Value::Bool(false);
                        }
                        if !all && flag {
                            return Value::Bool(true);
                        }
                    }
                    Err(error) => return error,
                }
            }
        }
        if saw {
            Value::Bool(all)
        } else {
            miss("#VALUE!")
        }
    }

    fn not_value(&mut self, sheet: usize, args: &[Expr]) -> Value {
        if args.len() != 1 {
            return miss("#N/A");
        }
        match is_true(&self.eval(sheet, &args[0])) {
            Ok(flag) => Value::Bool(!flag),
            Err(error) => error,
        }
    }

    fn len_text(&mut self, sheet: usize, args: &[Expr]) -> Value {
        if args.len() != 1 {
            return miss("#N/A");
        }
        match as_text(&self.eval(sheet, &args[0])) {
            Ok(text) => Value::Number(text.chars().count() as f64),
            Err(error) => error,
        }
    }

    fn slice_text(&mut self, sheet: usize, name: &str, args: &[Expr]) -> Value {
        let upper = name.to_ascii_uppercase();
        let need = if upper == "MID" { 3 } else { 0 };
        if args.is_empty() || (need == 3 && args.len() != 3) || (need == 0 && args.len() > 2) {
            return miss("#N/A");
        }
        let Ok(text) = as_text(&self.eval(sheet, &args[0])) else {
            return miss("#VALUE!");
        };
        let count = if args.len() >= 2 && upper != "MID" {
            match as_number(&self.eval(sheet, &args[1])) {
                Ok(number) if number >= 0.0 => number.round() as usize,
                Ok(_) => return miss("#VALUE!"),
                Err(error) => return error,
            }
        } else if upper != "MID" {
            1
        } else {
            0
        };
        let chars: Vec<char> = text.chars().collect();
        let sliced = if upper == "LEFT" {
            chars.into_iter().take(count).collect()
        } else if upper == "RIGHT" {
            let skip = chars.len().saturating_sub(count);
            chars.into_iter().skip(skip).collect()
        } else {
            let Ok(start) = as_number(&self.eval(sheet, &args[1])) else {
                return miss("#VALUE!");
            };
            let Ok(len) = as_number(&self.eval(sheet, &args[2])) else {
                return miss("#VALUE!");
            };
            if start < 1.0 || len < 0.0 {
                return miss("#VALUE!");
            }
            chars
                .into_iter()
                .skip(start.round() as usize - 1)
                .take(len.round() as usize)
                .collect()
        };
        Value::Text(sliced)
    }

    fn trim_text(&mut self, sheet: usize, args: &[Expr]) -> Value {
        if args.len() != 1 {
            return miss("#N/A");
        }
        match as_text(&self.eval(sheet, &args[0])) {
            Ok(text) => Value::Text(text.split_whitespace().collect::<Vec<_>>().join(" ")),
            Err(error) => error,
        }
    }

    fn concat_text(&mut self, sheet: usize, args: &[Expr]) -> Value {
        let mut text = String::new();
        for arg in args {
            let values = match self.values_of(sheet, arg) {
                Ok(values) => values,
                Err(error) => return error,
            };
            for value in values {
                match as_text(&value) {
                    Ok(piece) => text.push_str(&piece),
                    Err(error) => return error,
                }
            }
        }
        Value::Text(text)
    }
}

#[cfg(test)]
mod tests {
    use excel_model::{CellRef, Value, Workbook};

    use crate::recalc;

    fn at(column: u32, row: u32) -> CellRef {
        CellRef { column, row }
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
}
