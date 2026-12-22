//! 把页眉页脚行贴到每一页的上下边距里。

use super::{Page, PlacedLine};

pub(super) fn attach(
    pages: &mut [Page],
    header: &[PlacedLine],
    footer: &[PlacedLine],
    margin_top: f32,
    content_height: f32,
    margin_bottom: f32,
) {
    if header.is_empty() && footer.is_empty() {
        return;
    }
    for page in pages {
        let mut lines = Vec::new();
        let mut y = -margin_top + 8.0;
        for line in header {
            let mut placed = line.clone();
            placed.y = y;
            y += placed.height;
            lines.push(placed);
        }
        lines.append(&mut page.lines);
        let mut foot_y = content_height + (margin_bottom - footer_height(footer)).max(8.0);
        for line in footer {
            let mut placed = line.clone();
            placed.y = foot_y;
            foot_y += placed.height;
            lines.push(placed);
        }
        page.lines = lines;
    }
}

fn footer_height(lines: &[PlacedLine]) -> f32 {
    lines.iter().map(|line| line.height).sum()
}
