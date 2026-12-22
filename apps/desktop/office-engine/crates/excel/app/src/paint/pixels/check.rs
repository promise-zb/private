use excel_model::CellRef;

use super::super::Grid;
use super::paint_pixels;

fn grid() -> Grid {
    Grid {
        ribbon: 0.0,
        formula: 36.0,
        header_h: 22.0,
        header_w: 52.0,
        cell_w: 104.0,
        cell_h: 22.0,
        tab: 30.0,
        cols: 3,
        rows: 2,
        scale: 1.0,
        widths: Vec::new(),
        heights: Vec::new(),
        columns: Vec::new(),
        sheet_rows: Vec::new(),
    }
}

fn pixel(buffer: &[u32], width: u32, x: i32, y: i32) -> u32 {
    buffer[(y as u32 * width + x as u32) as usize]
}

#[test]
fn active_cell_shows_border_and_caret() {
    let grid = grid();
    let width = 400;
    let height = 160;
    let cursor = CellRef { column: 0, row: 0 };
    let mut on = vec![0; width as usize * height as usize];
    let caret = paint_pixels(
        &mut on,
        width,
        height,
        &grid,
        cursor,
        &[],
        cursor,
        cursor,
        None,
        None,
        None,
        false,
        false,
        &[],
        true,
        10,
        24,
        &[],
    );
    assert_eq!(caret.x, 52 + 4 + 10);
    assert_eq!(caret.y, 36 + 22 + 3);
    assert_eq!(pixel(&on, width, caret.x, caret.y), 0x0011_1111);
    assert_eq!(pixel(&on, width, 52, 58), 0x001A_56DB);
    assert_eq!(pixel(&on, width, 8 + 24, 8), 0x0011_1111);
}
