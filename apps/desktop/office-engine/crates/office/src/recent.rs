//! 最近文档：种类、所在文件夹和修改时间。

use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

pub(super) struct Line {
    pub name: String,
    pub kind: &'static str,
    pub color: u32,
    pub detail: String,
}

pub(super) fn load() -> Vec<PathBuf> {
    let Ok(text) = std::fs::read_to_string(store()) else {
        return Vec::new();
    };
    text.lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .map(PathBuf::from)
        .collect()
}

pub(super) fn remember(recent: &mut Vec<PathBuf>, path: &Path) {
    recent.retain(|item| item != path);
    recent.insert(0, path.to_path_buf());
    recent.truncate(16);
    let file = store();
    if let Some(parent) = file.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let text = recent
        .iter()
        .map(|path| path.display().to_string())
        .collect::<Vec<_>>()
        .join("\n");
    let _ = std::fs::write(file, text);
}

pub(super) fn line(path: &Path) -> Option<Line> {
    let name = path.file_name()?.to_str()?.to_string();
    let (kind, color) = match path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.to_ascii_lowercase())
        .as_deref()
    {
        Some("docx") => ("文", 0x002B579A),
        Some("xlsx") => ("表", 0x00217346),
        Some("pptx") => ("演", 0x00C43E1C),
        Some("pdf") => ("册", 0x00B30B00),
        _ => return None,
    };
    let folder = path
        .parent()
        .and_then(|parent| parent.file_name())
        .and_then(|name| name.to_str())
        .unwrap_or("");
    let when = std::fs::metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|dur| format_local(dur.as_secs() as i64, local_offset()));
    let detail = match (folder.is_empty(), when) {
        (true, Some(when)) => when,
        (false, Some(when)) => format!("{folder}  {when}"),
        (false, None) => folder.to_string(),
        (true, None) => "找不到文件".to_string(),
    };
    Some(Line {
        name,
        kind,
        color,
        detail,
    })
}

fn store() -> PathBuf {
    let mut path = PathBuf::from(std::env::var_os("HOME").unwrap_or_else(|| ".".into()));
    path.push(".office-engine");
    path.push("recent.txt");
    path
}

fn local_offset() -> i64 {
    let Ok(output) = std::process::Command::new("date").arg("+%z").output() else {
        return 0;
    };
    let text = String::from_utf8_lossy(&output.stdout);
    let text = text.trim();
    let sign = if text.starts_with('-') { -1 } else { 1 };
    let digits = text.trim_start_matches(['+', '-']);
    if digits.len() < 4 {
        return 0;
    }
    let hours: i64 = digits[..2].parse().unwrap_or(0);
    let mins: i64 = digits[2..4].parse().unwrap_or(0);
    sign * (hours * 3600 + mins * 60)
}

fn format_local(secs: i64, offset: i64) -> String {
    let local = secs + offset;
    let day = local.div_euclid(86_400);
    let tod = local.rem_euclid(86_400);
    let (year, month, day) = civil_from_days(day);
    format!(
        "{year:04}-{month:02}-{day:02} {:02}:{:02}",
        tod / 3600,
        (tod % 3600) / 60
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unix_epoch_formats_as_1970() {
        assert_eq!(format_local(0, 0), "1970-01-01 00:00");
        assert_eq!(format_local(0, 8 * 3600), "1970-01-01 08:00");
    }
}
