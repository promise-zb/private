//! 公式点选，以及粘贴时按相对引用偏移。

use excel_model::{CellRef, Value};

pub(super) fn entry_value(text: &str) -> (Value, Option<String>) {
    let text = text.trim();
    if text.is_empty() {
        return (Value::Empty, None);
    }
    if text.starts_with('=') || text.starts_with('＝') {
        let text = if let Some(rest) = text.strip_prefix('＝') {
            format!("={rest}")
        } else {
            text.to_string()
        };
        return (Value::Empty, Some(text));
    }
    if text.eq_ignore_ascii_case("true") {
        return (Value::Bool(true), None);
    }
    if text.eq_ignore_ascii_case("false") {
        return (Value::Bool(false), None);
    }
    if let Ok(number) = text.parse::<f64>() {
        if number.is_finite() {
            return (Value::Number(number), None);
        }
    }
    (Value::Text(text.to_string()), None)
}

pub(super) enum Point {
    Insert,
    Replace(usize),
}

pub(super) struct Active {
    start: usize,
    pub(super) anchor: CellRef,
    pub(super) focus: CellRef,
}

pub(super) fn point_mode(text: &str) -> Option<Point> {
    let text = text.trim_end();
    if !text.trim_start().starts_with('=') && !text.trim_start().starts_with('＝') {
        return None;
    }
    if let Some(active) = active_ref(text) {
        return Some(Point::Replace(active.start));
    }
    if text.ends_with([
        '=', '＝', '+', '-', '*', '/', '^', '&', '(', '（', ',', '，', ':', '<', '>', '!',
    ]) {
        return Some(Point::Insert);
    }
    None
}

pub(super) fn active_ref(text: &str) -> Option<Active> {
    let (focus_at, focus) = trailing_cell(text)?;
    if text[..focus_at].ends_with(':') {
        let (anchor_at, anchor) = trailing_cell(&text[..focus_at - 1])?;
        return Some(Active {
            start: anchor_at,
            anchor,
            focus,
        });
    }
    Some(Active {
        start: focus_at,
        anchor: focus,
        focus,
    })
}

fn trailing_cell(text: &str) -> Option<(usize, CellRef)> {
    let bytes = text.as_bytes();
    let mut index = bytes.len();
    let row_end = index;
    while index > 0 && bytes[index - 1].is_ascii_digit() {
        index -= 1;
    }
    if index == row_end {
        return None;
    }
    if index > 0 && bytes[index - 1] == b'$' {
        index -= 1;
    }
    let column_end = index;
    while index > 0 && bytes[index - 1].is_ascii_alphabetic() {
        index -= 1;
    }
    if index == column_end {
        return None;
    }
    if index > 0 && bytes[index - 1] == b'$' {
        index -= 1;
    }
    if index > 0 && bytes[index - 1] == b'!' {
        index -= 1;
        if index > 0 && bytes[index - 1] == b'\'' {
            index = text[..index - 1].rfind('\'').unwrap_or(index - 1);
        } else {
            while index > 0 {
                let byte = bytes[index - 1];
                if byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'.' {
                    index -= 1;
                } else {
                    break;
                }
            }
        }
    }
    let cell = text[index..].rsplit('!').next()?;
    Some((index, CellRef::from_a1(cell)?))
}

pub(super) fn shift_formula(formula: &str, dcol: i32, drow: i32) -> String {
    let bytes = formula.as_bytes();
    let mut out = String::new();
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'"' {
            let start = index;
            index += 1;
            while index < bytes.len() {
                if bytes[index] == b'"' {
                    index += 1;
                    if index < bytes.len() && bytes[index] == b'"' {
                        index += 1;
                        continue;
                    }
                    break;
                }
                index += 1;
            }
            out.push_str(&formula[start..index]);
            continue;
        }
        if let Some(end) = shifted_ref(formula, index, dcol, drow, &mut out) {
            index = end;
            continue;
        }
        let ch = formula[index..].chars().next().unwrap_or('\0');
        out.push(ch);
        index += ch.len_utf8().max(1);
    }
    out
}

struct RefTok {
    end: usize,
    column_abs: bool,
    row_abs: bool,
    at: CellRef,
}

fn ref_tok(formula: &str, index: usize) -> Option<RefTok> {
    if !ref_boundary(formula, index) {
        return None;
    }
    let bytes = formula.as_bytes();
    let mut cursor = index;
    let column_abs = bytes.get(cursor) == Some(&b'$');
    if column_abs {
        cursor += 1;
    }
    let column_at = cursor;
    while bytes
        .get(cursor)
        .is_some_and(|byte| byte.is_ascii_alphabetic())
    {
        cursor += 1;
    }
    if cursor == column_at {
        return None;
    }
    let row_abs = bytes.get(cursor) == Some(&b'$');
    if row_abs {
        cursor += 1;
    }
    let row_at = cursor;
    while bytes.get(cursor).is_some_and(|byte| byte.is_ascii_digit()) {
        cursor += 1;
    }
    if cursor == row_at
        || bytes
            .get(cursor)
            .is_some_and(|byte| byte.is_ascii_alphanumeric())
    {
        return None;
    }
    if bytes.get(cursor) == Some(&b'!') {
        return None;
    }
    Some(RefTok {
        end: cursor,
        column_abs,
        row_abs,
        at: CellRef::from_a1(&formula[index..cursor])?,
    })
}

fn shifted_ref(
    formula: &str,
    index: usize,
    dcol: i32,
    drow: i32,
    out: &mut String,
) -> Option<usize> {
    let tok = ref_tok(formula, index)?;
    let column = if tok.column_abs {
        Some(tok.at.column)
    } else {
        shift_index(tok.at.column, dcol, 16_384)
    };
    let row = if tok.row_abs {
        Some(tok.at.row)
    } else {
        shift_index(tok.at.row, drow, 1_048_576)
    };
    match (column, row) {
        (Some(column), Some(row)) => {
            if tok.column_abs {
                out.push('$');
            }
            let name = CellRef { column, row: 0 }.to_a1();
            out.push_str(name.trim_end_matches('1'));
            if tok.row_abs {
                out.push('$');
            }
            out.push_str(&(row + 1).to_string());
        }
        _ => out.push_str("#REF!"),
    }
    Some(tok.end)
}

pub(super) enum Splice {
    Replace(usize, usize),
    Insert(usize),
}

pub(super) fn byte_index(text: &str, caret: usize) -> usize {
    text.char_indices()
        .nth(caret)
        .map(|(index, _)| index)
        .unwrap_or(text.len())
}

pub(super) fn caret_splice(text: &str, caret: usize) -> Option<Splice> {
    let at = byte_index(text, caret);
    if let Some((start, end)) = ref_covering(text, at) {
        return Some(Splice::Replace(start, end));
    }
    if matches!(point_mode(&text[..at]), Some(Point::Insert)) {
        Some(Splice::Insert(at))
    } else {
        None
    }
}

pub(super) fn rewrite_at(
    text: &str,
    caret: usize,
    addr: &str,
    extend: bool,
    anchor: &str,
) -> Option<(String, usize)> {
    let (start, end, written) = match caret_splice(text, caret)? {
        Splice::Replace(start, end) if extend => {
            let through = &text[..end];
            let anchor_at = active_ref(through).map(|item| item.start).unwrap_or(start);
            let name = active_ref(through)
                .map(|item| item.anchor.to_a1())
                .unwrap_or_else(|| anchor.to_string());
            (anchor_at, end, format!("{name}:{addr}"))
        }
        Splice::Replace(start, end) => (start, end, addr.to_string()),
        Splice::Insert(at) if extend => (at, at, format!("{anchor}:{addr}")),
        Splice::Insert(at) => (at, at, addr.to_string()),
    };
    let mut updated = String::new();
    updated.push_str(&text[..start]);
    updated.push_str(&written);
    updated.push_str(&text[end..]);
    let caret = text[..start].chars().count() + written.chars().count();
    Some((updated, caret))
}

fn ref_covering(formula: &str, index: usize) -> Option<(usize, usize)> {
    let bytes = formula.as_bytes();
    let mut start = 0;
    let mut ended = None;
    while start < bytes.len() {
        if bytes[start] == b'"' {
            start = skip_quotes(formula, start);
            continue;
        }
        if let Some(tok) = ref_tok(formula, start) {
            if (start < index && index < tok.end) || index == start {
                return Some((start, tok.end));
            }
            if index == tok.end {
                ended = Some((start, tok.end));
            }
            start = tok.end;
            continue;
        }
        let ch = formula[start..].chars().next().unwrap_or('\0');
        start += ch.len_utf8().max(1);
    }
    ended
}

fn skip_quotes(formula: &str, mut index: usize) -> usize {
    let bytes = formula.as_bytes();
    index += 1;
    while index < bytes.len() {
        if bytes[index] == b'"' {
            index += 1;
            if bytes.get(index) == Some(&b'"') {
                index += 1;
                continue;
            }
            break;
        }
        index += 1;
    }
    index
}

fn ref_boundary(formula: &str, index: usize) -> bool {
    let Some(prev) = formula[..index].chars().next_back() else {
        return true;
    };
    !prev.is_ascii_alphanumeric() && prev != '_' && prev != '$'
}

fn shift_index(value: u32, delta: i32, limit: u32) -> Option<u32> {
    let next = value as i64 + i64::from(delta);
    if next < 0 || next >= i64::from(limit) {
        None
    } else {
        Some(next as u32)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formula_arrows_pick_cells_and_ranges() {
        assert!(matches!(point_mode("=SUM("), Some(Point::Insert)));
        assert!(matches!(point_mode("=A1"), Some(Point::Replace(_))));
        assert!(point_mode("12").is_none());
        let text = "=A1:B2";
        let active = active_ref(text).unwrap();
        assert_eq!(active.anchor, CellRef::from_a1("A1").unwrap());
        assert_eq!(active.focus, CellRef::from_a1("B2").unwrap());
    }

    #[test]
    fn paste_shifts_relative_references_only() {
        assert_eq!(shift_formula("=A1+B$2", 1, 1), "=B2+C$2");
        assert_eq!(shift_formula("=$A$1", 2, 3), "=$A$1");
        assert_eq!(shift_formula("=A1", -1, 0), "=#REF!");
        assert_eq!(shift_formula("=\"A1\"&A1", 1, 0), "=\"A1\"&B1");
    }

    #[test]
    fn caret_rewrites_the_ref_under_it() {
        let text = "=sum(A1,A2,A3)";
        let caret = text.find("A2").unwrap();
        let (next, at) = rewrite_at(text, caret, "B1", false, "D1").unwrap();
        assert_eq!(next, "=sum(A1,B1,A3)");
        assert_eq!(at, "=sum(A1,B1".len());
        assert!(rewrite_at(text, text.len(), "B1", false, "D1").is_none());
        assert_eq!(
            rewrite_at("=sum(A1,", 8, "B2", false, "D1").unwrap().0,
            "=sum(A1,B2"
        );
        assert_eq!(
            rewrite_at("=A1:B2", 6, "C3", true, "D1").unwrap().0,
            "=A1:C3"
        );
    }
}
