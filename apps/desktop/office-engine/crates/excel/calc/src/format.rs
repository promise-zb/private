//! 把单元格的值按数字格式显示出来。

use excel_model::Value;

pub fn format_value(value: &Value, num_fmt: u16, custom: &str) -> String {
    match value {
        Value::Empty => String::new(),
        Value::Text(text) => text.clone(),
        Value::Bool(true) => "TRUE".to_string(),
        Value::Bool(false) => "FALSE".to_string(),
        Value::Error(code) => code.clone(),
        Value::Number(number) => format_number(*number, num_fmt, custom),
    }
}

fn format_number(value: f64, num_fmt: u16, custom: &str) -> String {
    let code = if !custom.is_empty() {
        custom
    } else {
        builtin(num_fmt)
    };
    if code.is_empty() || code.eq_ignore_ascii_case("General") {
        return crate::eval::show_number(value);
    }
    if code.contains('%') {
        let digits = code
            .split('.')
            .nth(1)
            .map(|part| part.chars().filter(|ch| *ch == '0').count())
            .unwrap_or(0);
        return format!("{:.*}%", digits, value * 100.0);
    }
    if is_date(code) {
        return format_date(value, code);
    }
    let digits = code
        .split('.')
        .nth(1)
        .map(|part| part.chars().filter(|ch| matches!(ch, '0' | '#')).count())
        .unwrap_or(0);
    let grouped = code.contains("#,##") || code.contains("#,##0");
    let mut text = if digits == 0 {
        format!("{}", value.round() as i64)
    } else {
        format!("{:.*}", digits, value)
    };
    if grouped {
        text = group_int(&text);
    }
    if code.contains('¥') || code.contains('￥') {
        format!("¥{text}")
    } else if code.contains('$') {
        format!("${text}")
    } else {
        text
    }
}

fn builtin(id: u16) -> &'static str {
    match id {
        1 => "0",
        2 => "0.00",
        3 => "#,##0",
        4 => "#,##0.00",
        9 => "0%",
        10 => "0.00%",
        14 => "m/d/yyyy",
        15 => "d-mmm-yy",
        16 => "d-mmm",
        17 => "mmm-yy",
        18 => "h:mm AM/PM",
        19 => "h:mm:ss AM/PM",
        20 => "h:mm",
        21 => "h:mm:ss",
        22 => "m/d/yyyy h:mm",
        _ => "",
    }
}

fn is_date(code: &str) -> bool {
    let bare = code.replace('"', "");
    bare.contains('y')
        || bare.contains('d')
        || bare.contains('h')
        || bare.contains("AM/PM")
        || (bare.contains('m') && !bare.contains('0') && !bare.contains('#'))
}

fn format_date(serial: f64, code: &str) -> String {
    let (year, month, day, hour, minute, second) = excel_parts(serial);
    let mut out = String::new();
    let chars: Vec<char> = code.chars().collect();
    let mut index = 0;
    while index < chars.len() {
        let ch = chars[index];
        if ch == '"' {
            index += 1;
            while index < chars.len() && chars[index] != '"' {
                out.push(chars[index]);
                index += 1;
            }
            index += 1;
            continue;
        }
        let mut end = index + 1;
        while end < chars.len() && chars[end].eq_ignore_ascii_case(&ch) {
            end += 1;
        }
        let token: String = chars[index..end].iter().collect();
        match ch.to_ascii_lowercase() {
            'y' => {
                if token.len() >= 3 {
                    out.push_str(&format!("{year:04}"));
                } else {
                    out.push_str(&format!("{:02}", year % 100));
                }
            }
            'm' if looks_like_month(&chars, index) => {
                if token.len() >= 3 {
                    out.push_str(month_name(month));
                } else if token.len() == 2 {
                    out.push_str(&format!("{month:02}"));
                } else {
                    out.push_str(&month.to_string());
                }
            }
            'm' => {
                if token.len() >= 2 {
                    out.push_str(&format!("{minute:02}"));
                } else {
                    out.push_str(&minute.to_string());
                }
            }
            'd' => {
                if token.len() >= 2 {
                    out.push_str(&format!("{day:02}"));
                } else {
                    out.push_str(&day.to_string());
                }
            }
            'h' => {
                let shown = if code.to_ascii_uppercase().contains("AM/PM") {
                    let hour = hour % 12;
                    if hour == 0 {
                        12
                    } else {
                        hour
                    }
                } else {
                    hour
                };
                if token.len() >= 2 {
                    out.push_str(&format!("{shown:02}"));
                } else {
                    out.push_str(&shown.to_string());
                }
            }
            's' => {
                if token.len() >= 2 {
                    out.push_str(&format!("{second:02}"));
                } else {
                    out.push_str(&second.to_string());
                }
            }
            _ => out.push_str(&token),
        }
        index = end;
    }
    if code.to_ascii_uppercase().contains("AM/PM") {
        out.push(' ');
        out.push_str(if hour < 12 { "AM" } else { "PM" });
    }
    out
}

fn looks_like_month(chars: &[char], index: usize) -> bool {
    let prev = chars[..index]
        .iter()
        .rev()
        .find(|ch| ch.is_ascii_alphabetic())
        .copied();
    let next = chars[index + 1..]
        .iter()
        .find(|ch| ch.is_ascii_alphabetic())
        .copied();
    !matches!(prev, Some('h' | 'H')) && !matches!(next, Some('s' | 'S'))
}

fn month_name(month: u32) -> &'static str {
    match month {
        1 => "Jan",
        2 => "Feb",
        3 => "Mar",
        4 => "Apr",
        5 => "May",
        6 => "Jun",
        7 => "Jul",
        8 => "Aug",
        9 => "Sep",
        10 => "Oct",
        11 => "Nov",
        _ => "Dec",
    }
}

fn excel_parts(serial: f64) -> (i32, u32, u32, u32, u32, u32) {
    let whole = serial.floor() as i64;
    let frac = (serial - serial.floor()).max(0.0);
    let seconds = (frac * 86_400.0).round() as u32;
    let hour = seconds / 3600;
    let minute = (seconds % 3600) / 60;
    let second = seconds % 60;
    let (year, month, day) = civil_from_days(whole - 25_569);
    (
        year,
        month,
        day,
        hour.min(23),
        minute.min(59),
        second.min(59),
    )
}

fn civil_from_days(days: i64) -> (i32, u32, u32) {
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let year = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let month = (if mp < 10 { mp + 3 } else { mp - 9 }) as u32;
    let year = if month <= 2 { year + 1 } else { year };
    (year as i32, month, day)
}

fn group_int(text: &str) -> String {
    let (sign, body) = text
        .strip_prefix('-')
        .map(|rest| ("-", rest))
        .unwrap_or(("", text));
    let (int, frac) = body.split_once('.').unwrap_or((body, ""));
    let mut grouped = String::new();
    for (index, ch) in int.chars().rev().enumerate() {
        if index > 0 && index % 3 == 0 {
            grouped.push(',');
        }
        grouped.push(ch);
    }
    let int: String = grouped.chars().rev().collect();
    if frac.is_empty() {
        format!("{sign}{int}")
    } else {
        format!("{sign}{int}.{frac}")
    }
}

#[cfg(test)]
mod tests {
    use super::format_value;
    use excel_model::Value;

    #[test]
    fn percent_and_plain_number() {
        assert_eq!(format_value(&Value::Number(0.256), 10, ""), "25.60%");
        assert_eq!(format_value(&Value::Number(12.0), 0, ""), "12");
    }
}
