//! PPT 文稿：幻灯片和文本框。
//! 位置单位是 EMU，914400 EMU = 1 英寸。排版在 ppt-layout，读写在 ppt-pptx，窗口在 ppt-app。

/// 宽屏 13.333 英寸 × 7.5 英寸。
pub const WIDE_WIDTH_EMU: i64 = 12_192_000;
pub const WIDE_HEIGHT_EMU: i64 = 6_858_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct EmuBox {
    pub x: i64,
    pub y: i64,
    pub width: i64,
    pub height: i64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Align {
    Start,
    Center,
    End,
    Justify,
}

/// 字号用半磅，36 = 18pt。和绘图单位分开，排版时再换成像素。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TextStyle {
    pub half_points: u16,
    pub bold: bool,
    pub italic: bool,
    pub align: Align,
    /// 0xRRGGBB。0 表示黑色。
    pub color: u32,
    /// 形状填充。0 表示不填。
    pub fill: u32,
    /// 描边颜色。`lined` 为假时不画。
    pub line: u32,
    pub lined: bool,
}

impl TextStyle {
    pub fn body() -> Self {
        Self {
            half_points: 36,
            bold: false,
            italic: false,
            align: Align::Start,
            color: 0,
            fill: 0,
            line: 0,
            lined: false,
        }
    }
}

/// 图片、表格、图表以后加变体。不放进 Word 的段落模型。
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Shape {
    TextBox {
        place: EmuBox,
        text: String,
        style: TextStyle,
    },
    Picture {
        place: EmuBox,
        bytes: Vec<u8>,
    },
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Slide {
    shapes: Vec<Shape>,
    /// 幻灯片背景。0 表示白色。
    pub background: u32,
}

impl Slide {
    pub fn empty() -> Self {
        Self {
            shapes: Vec::new(),
            background: 0,
        }
    }

    pub fn shapes(&self) -> &[Shape] {
        &self.shapes
    }

    pub fn add_text_box(&mut self, place: EmuBox, text: impl Into<String>) {
        self.shapes.push(Shape::TextBox {
            place,
            text: text.into(),
            style: TextStyle::body(),
        });
    }

    pub fn add_picture(&mut self, place: EmuBox, bytes: Vec<u8>) {
        self.shapes.push(Shape::Picture { place, bytes });
    }

    pub fn set_text(&mut self, index: usize, text: impl Into<String>) {
        if let Some(Shape::TextBox { text: slot, .. }) = self.shapes.get_mut(index) {
            *slot = text.into();
        }
    }

    pub fn set_style(&mut self, index: usize, style: TextStyle) {
        if let Some(Shape::TextBox { style: slot, .. }) = self.shapes.get_mut(index) {
            *slot = style;
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Deck {
    pub width_emu: i64,
    pub height_emu: i64,
    slides: Vec<Slide>,
}

impl Deck {
    pub fn new() -> Self {
        Self {
            width_emu: WIDE_WIDTH_EMU,
            height_emu: WIDE_HEIGHT_EMU,
            slides: vec![Slide::empty()],
        }
    }

    pub fn slide_count(&self) -> usize {
        self.slides.len()
    }

    pub fn slide(&self, index: usize) -> &Slide {
        &self.slides[index]
    }

    pub fn slide_mut(&mut self, index: usize) -> &mut Slide {
        &mut self.slides[index]
    }

    pub fn add_slide(&mut self) -> usize {
        self.slides.push(Slide::empty());
        self.slides.len() - 1
    }

    pub fn set_size(&mut self, width_emu: i64, height_emu: i64) {
        if width_emu > 0 {
            self.width_emu = width_emu;
        }
        if height_emu > 0 {
            self.height_emu = height_emu;
        }
    }

    pub fn replace_slides(&mut self, slides: Vec<Slide>) {
        self.slides = if slides.is_empty() {
            vec![Slide::empty()]
        } else {
            slides
        };
    }
}

impl Default for Deck {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn new_deck_is_widescreen_with_one_slide() {
        let deck = Deck::new();
        assert_eq!(deck.width_emu, WIDE_WIDTH_EMU);
        assert_eq!(deck.height_emu, WIDE_HEIGHT_EMU);
        assert_eq!(deck.slide_count(), 1);
        assert!(deck.slide(0).shapes().is_empty());
    }

    #[test]
    fn text_box_keeps_its_place_and_text() {
        let mut deck = Deck::new();
        deck.slide_mut(0).add_text_box(
            EmuBox {
                x: 457_200,
                y: 457_200,
                width: 8_229_600,
                height: 1_143_000,
            },
            "标题",
        );
        match &deck.slide(0).shapes()[0] {
            Shape::TextBox { place, text, style } => {
                assert_eq!(place.x, 457_200);
                assert_eq!(text, "标题");
                assert_eq!(style.half_points, 36);
            }
            Shape::Picture { .. } => panic!("文本框"),
        }
    }
}
