//! 单元格地址、值和打开时带上的外观。

/// 列 0 是 A，行 0 是第 1 行。显示成 A1 是以后窗口的事。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CellRef {
    pub column: u32,
    pub row: u32,
}

impl CellRef {
    pub fn to_a1(self) -> String {
        format!("{}{}", column_name(self.column), self.row + 1)
    }

    /// 接受 `A1` 和 `$A$1`。列最大 XFD，行最大 1048576。
    pub fn from_a1(text: &str) -> Option<Self> {
        let text = text.trim();
        let bytes = text.as_bytes();
        let mut index = 0;
        if bytes.get(index) == Some(&b'$') {
            index += 1;
        }
        let column_at = index;
        while bytes
            .get(index)
            .is_some_and(|byte| byte.is_ascii_alphabetic())
        {
            index += 1;
        }
        if index == column_at {
            return None;
        }
        let column_end = index;
        if bytes.get(index) == Some(&b'$') {
            index += 1;
        }
        let row_at = index;
        while bytes.get(index).is_some_and(|byte| byte.is_ascii_digit()) {
            index += 1;
        }
        if index != bytes.len() || index == row_at {
            return None;
        }
        let column = column_index(&text[column_at..column_end])?;
        let row: u32 = text[row_at..].parse().ok()?;
        if row == 0 || row > 1_048_576 {
            return None;
        }
        Some(Self {
            column,
            row: row - 1,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub enum Value {
    Empty,
    Number(f64),
    Text(String),
    Bool(bool),
    /// `#DIV/0!`、`#VALUE!`、`#REF!`、`#NAME?`、`#N/A`、`#NUM!`、`#ERROR!`、`#CYCLE!`。
    Error(String),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CellAlign {
    General,
    Left,
    Center,
    Right,
}

/// 打开 xlsx 时套上的格子外观。颜色是 0xRRGGBB，fill 为 0 表示没有填充。
#[derive(Clone, Debug, PartialEq)]
pub struct CellLook {
    pub fill: u32,
    pub color: u32,
    pub bold: bool,
    pub italic: bool,
    pub align: CellAlign,
    pub size: f32,
    pub num_fmt: u16,
    pub format: String,
    pub wrap: bool,
    /// 左、右、上、下边线颜色。`None` 表示这一侧没有边线。
    pub border: [Option<u32>; 4],
}

impl CellLook {
    pub fn plain() -> Self {
        Self {
            fill: 0,
            color: 0,
            bold: false,
            italic: false,
            align: CellAlign::General,
            size: 11.0,
            num_fmt: 0,
            format: String::new(),
            wrap: false,
            border: [None, None, None, None],
        }
    }

    pub fn styled(&self) -> bool {
        self.fill != 0
            || self.color != 0
            || self.bold
            || self.italic
            || self.align != CellAlign::General
            || self.num_fmt != 0
            || !self.format.is_empty()
            || self.wrap
            || self.border.iter().any(Option::is_some)
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Cell {
    pub at: CellRef,
    pub value: Value,
    /// 有公式时，value 只是存下来的结果，这里不算它。
    pub formula: Option<String>,
    pub look: CellLook,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Merge {
    pub start: CellRef,
    pub end: CellRef,
}

impl Merge {
    pub fn parse(text: &str) -> Option<Self> {
        let (left, right) = text.split_once(':')?;
        let start = CellRef::from_a1(left)?;
        let end = CellRef::from_a1(right)?;
        Some(Self {
            start: CellRef {
                column: start.column.min(end.column),
                row: start.row.min(end.row),
            },
            end: CellRef {
                column: start.column.max(end.column),
                row: start.row.max(end.row),
            },
        })
    }

    pub fn contains(self, at: CellRef) -> bool {
        at.column >= self.start.column
            && at.column <= self.end.column
            && at.row >= self.start.row
            && at.row <= self.end.row
    }

    pub fn origin(self, at: CellRef) -> bool {
        at == self.start
    }
}

fn column_name(mut index: u32) -> String {
    let mut letters = Vec::new();
    loop {
        letters.push(b'A' + (index % 26) as u8);
        if index < 26 {
            break;
        }
        index = index / 26 - 1;
    }
    letters.reverse();
    String::from_utf8(letters).unwrap_or_else(|_| "A".to_string())
}

fn column_index(letters: &str) -> Option<u32> {
    let mut number = 0u32;
    for byte in letters.bytes() {
        let letter = byte.to_ascii_uppercase();
        if !letter.is_ascii_uppercase() {
            return None;
        }
        number = number
            .checked_mul(26)?
            .checked_add(u32::from(letter - b'A') + 1)?;
    }
    let index = number.checked_sub(1)?;
    if index >= 16_384 {
        None
    } else {
        Some(index)
    }
}
