//! 打开文档时的分栏和表格位置。普通段落保持默认值。

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Flow {
    pub columns: u8,
    pub section: u32,
    pub gap: i32,
    pub row: u32,
    pub cell: u16,
    pub cells: u16,
    pub width: i32,
    /// 这一行的最小高度，twip。0 表示按内容。
    pub row_height: i32,
    /// 最外层表格行。0 表示不在表格里。
    pub outer: u32,
    pub outer_height: i32,
    pub pad_left: i32,
    pub pad_right: i32,
    /// 当前单元格边线：1 上，2 下，4 左，8 右。
    pub rules: u8,
    /// 包住这段的最外层单元格边线，位和 `rules` 相同。
    pub outer_rules: u8,
    /// 单元格底纹。0 表示没有。
    pub shade: u32,
    /// 边线颜色。0 表示黑色。
    pub rule_color: u32,
}

impl Flow {
    pub fn plain() -> Self {
        Self {
            columns: 1,
            section: 0,
            gap: 0,
            row: 0,
            cell: 0,
            cells: 0,
            width: 0,
            row_height: 0,
            outer: 0,
            outer_height: 0,
            pad_left: 0,
            pad_right: 0,
            rules: 0,
            outer_rules: 0,
            shade: 0,
            rule_color: 0,
        }
    }

    pub fn stamp(self) -> u64 {
        let mut hash = self.columns as u64;
        hash = mix(hash, self.section as u64);
        hash = mix(hash, self.gap as u64);
        hash = mix(hash, self.row as u64);
        hash = mix(hash, self.cell as u64);
        hash = mix(hash, self.cells as u64);
        hash = mix(hash, self.width as u64);
        hash = mix(hash, self.row_height as u64);
        hash = mix(hash, self.outer as u64);
        hash = mix(hash, self.outer_height as u64);
        hash = mix(hash, self.pad_left as u64);
        hash = mix(hash, self.pad_right as u64);
        hash = mix(hash, self.rules as u64);
        hash = mix(hash, self.outer_rules as u64);
        hash = mix(hash, self.shade as u64);
        hash = mix(hash, self.rule_color as u64);
        hash
    }
}

fn mix(hash: u64, value: u64) -> u64 {
    hash.wrapping_mul(31).wrapping_add(value)
}
