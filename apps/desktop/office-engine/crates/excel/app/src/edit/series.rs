//! 按选区的步长续写数字、日期和带尾号的文字。公式仍按相对引用偏移。

use excel_model::Value;

use super::find::civil_from_days;
use super::formula::{entry_value, shift_formula};

pub(super) fn project(
    sources: &[(Value, Option<String>)],
    index: i32,
    toward_high: bool,
    series: bool,
    vertical: bool,
) -> (Value, Option<String>) {
    let len = sources.len() as i32;
    if len == 0 || index <= 0 {
        return (Value::Empty, None);
    }
    let pattern = if toward_high {
        (index - 1).rem_euclid(len)
    } else {
        (-index).rem_euclid(len)
    };
    let delta = if toward_high {
        index + len - 1 - pattern
    } else {
        -index - pattern
    };
    let (dcol, drow) = if vertical { (0, delta) } else { (delta, 0) };
    let (value, formula) = &sources[pattern as usize];
    if let Some(formula) = formula {
        return entry_value(&shift_formula(formula, dcol, drow));
    }
    if series {
        if let Some(value) = series_value(sources, index, toward_high) {
            return (value, None);
        }
    }
    (value.clone(), None)
}

fn series_value(
    sources: &[(Value, Option<String>)],
    index: i32,
    toward_high: bool,
) -> Option<Value> {
    if let Some(values) = numbers(sources) {
        return Some(Value::Number(stepped(&values, index, toward_high)));
    }
    if let Some(days) = dates(sources) {
        let next = stepped(&days, index, toward_high).round() as i64;
        let (year, month, day) = civil_from_days(next);
        return Some(Value::Text(format!("{year:04}-{month:02}-{day:02}")));
    }
    if let Some((prefix, values, width)) = tails(sources) {
        let next = stepped(&values, index, toward_high).round() as i64;
        return Some(Value::Text(format_tail(&prefix, next, width)));
    }
    None
}

fn numbers(sources: &[(Value, Option<String>)]) -> Option<Vec<f64>> {
    sources
        .iter()
        .map(|(value, formula)| {
            if formula.is_some() {
                return None;
            }
            match value {
                Value::Number(number) if number.is_finite() => Some(*number),
                _ => None,
            }
        })
        .collect()
}

fn dates(sources: &[(Value, Option<String>)]) -> Option<Vec<f64>> {
    sources
        .iter()
        .map(|(value, formula)| {
            if formula.is_some() {
                return None;
            }
            let Value::Text(text) = value else {
                return None;
            };
            let (year, month, day) = parse_date(text)?;
            Some(days_from_civil(year, month, day) as f64)
        })
        .collect()
}

fn tails(sources: &[(Value, Option<String>)]) -> Option<(String, Vec<f64>, usize)> {
    let mut prefix = None;
    let mut width = 0usize;
    let mut values = Vec::new();
    for (value, formula) in sources {
        if formula.is_some() {
            return None;
        }
        let Value::Text(text) = value else {
            return None;
        };
        let (head, number, digits) = split_tail(text)?;
        match &prefix {
            Some(seen) if seen != head => return None,
            Some(_) => {}
            None => {
                prefix = Some(head.to_string());
                width = digits;
            }
        }
        values.push(number as f64);
    }
    Some((prefix?, values, width))
}

fn stepped(values: &[f64], index: i32, toward_high: bool) -> f64 {
    let step = if values.len() >= 2 {
        if toward_high {
            values[values.len() - 1] - values[values.len() - 2]
        } else {
            values[0] - values[1]
        }
    } else if toward_high {
        1.0
    } else {
        -1.0
    };
    let edge = if toward_high {
        values[values.len() - 1]
    } else {
        values[0]
    };
    edge + step * f64::from(index)
}

fn parse_date(text: &str) -> Option<(i32, u32, u32)> {
    let mut parts = text.split('-');
    let year = parts.next()?.parse().ok()?;
    let month = parts.next()?.parse().ok()?;
    let day = parts.next()?.parse().ok()?;
    if parts.next().is_some() || !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return None;
    }
    Some((year, month, day))
}

fn days_from_civil(year: i32, month: u32, day: u32) -> i64 {
    let mut year = i64::from(year);
    let month = i64::from(month);
    let day = i64::from(day);
    if month <= 2 {
        year -= 1;
    }
    let era = if year >= 0 { year } else { year - 399 } / 400;
    let yoe = (year - era * 400) as u64;
    let mp = if month > 2 { month - 3 } else { month + 9 } as u64;
    let doy = (153 * mp + 2) / 5 + day as u64 - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe as i64 - 719_468
}

fn split_tail(text: &str) -> Option<(&str, i64, usize)> {
    let width = text
        .chars()
        .rev()
        .take_while(|ch| ch.is_ascii_digit())
        .count();
    if width == 0 || width > 9 {
        return None;
    }
    let split = text.len() - width;
    let number = text[split..].parse().ok()?;
    Some((&text[..split], number, width))
}

fn format_tail(prefix: &str, number: i64, width: usize) -> String {
    if number < 0 {
        format!("{prefix}{number}")
    } else {
        format!("{prefix}{number:0width$}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn num(value: f64) -> (Value, Option<String>) {
        (Value::Number(value), None)
    }

    #[test]
    fn lone_number_steps_and_formula_still_shifts() {
        let down = project(&[num(3.0)], 1, true, true, true);
        assert_eq!(down.0, Value::Number(4.0));
        let further = project(&[num(3.0)], 2, true, true, true);
        assert_eq!(further.0, Value::Number(5.0));
        let up = project(&[num(3.0)], 1, false, true, true);
        assert_eq!(up.0, Value::Number(2.0));
        let copied = project(&[num(222.0)], 2, true, false, true);
        assert_eq!(copied.0, Value::Number(222.0));
        let (value, formula) = project(
            &[(Value::Number(444.0), Some("=sum(B1,C1)".to_string()))],
            1,
            true,
            true,
            true,
        );
        assert_eq!(value, Value::Empty);
        assert_eq!(formula.as_deref(), Some("=sum(B2,C2)"));
        let (_, locked) = project(
            &[(Value::Number(444.0), Some("=sum($B$1,C1)".to_string()))],
            1,
            true,
            true,
            true,
        );
        assert_eq!(locked.as_deref(), Some("=sum($B$1,C2)"));
    }

    #[test]
    fn run_of_numbers_dates_and_tails_keep_their_step() {
        let next = project(&[num(2.0), num(4.0)], 2, true, true, true);
        assert_eq!(next.0, Value::Number(8.0));
        let date = project(
            &[(Value::Text("2020-01-31".to_string()), None)],
            1,
            true,
            true,
            true,
        );
        assert_eq!(date.0, Value::Text("2020-02-01".to_string()));
        let tail = project(
            &[(Value::Text("第1".to_string()), None)],
            1,
            true,
            true,
            false,
        );
        assert_eq!(tail.0, Value::Text("第2".to_string()));
    }
}
