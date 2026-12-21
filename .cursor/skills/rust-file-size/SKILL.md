---
name: rust-file-size
description: >-
  把 apps/desktop/office-engine 的 Rust 实现文件维持在大约 300–400 行，并沿 Word、Excel、PPT 各自的 crate 边界拆模块。
  在新增、搬移或重构该目录的 Rust 代码，某个 .rs 超过 400 行，或要加表格、幻灯片、xlsx、pptx 时使用。
---

# Rust 文件行数

代码在 `apps/desktop/office-engine`。下面的 `crates/` 路径都相对这个目录。一个文件 300-400 行就行。

## 何时拆

改完代码后看行数。某个实现文件超过 400 行，就按职责拆到相邻模块，不要把无关代码塞进还没满的文件。

低于 300 行可以留下，只有这几种情况：

- crate 根（`lib.rs`、`main.rs`）只做 `mod` 和 `pub use`
- 这一份代码已经是一件完整的事，和另一份合并会超过 400 行
- 文档模型保持在 `crates/word/model`、`crates/excel/model` 和 `crates/ppt/model`。计算、排版、文件和窗口留在各自的 crate，不要写进模型文件里凑行数

不要为了凑行数加空行、拆碎注释，或把一个类型的方法打散到不相关的文件。

## 怎么拆

1. Word 进 `crates/word`，Excel 进 `crates/excel`，PPT 进 `crates/ppt`。三者互不引用。
2. 子模块需要碰父模块的私有字段时，放成子目录（`session/edit.rs`、`engine/view.rs`），不要把字段改成 `pub`。
3. 对外类型和函数从 crate 根再导出，调用方的 `use` 路径保持不变。
4. 拆完跑 `cargo test`。行为不变。

| 文件 | 放什么 |
| --- | --- |
| `crates/word/model/src/document.rs` | 页面、段落、片段 |
| `crates/word/model/src/session/mod.rs` | 光标、选区、撤销 |
| `crates/word/model/src/session/edit.rs` | 插入、删除、拆段、字符格式 |
| `crates/word/model/src/session/style.rs` | 标题、正文和格式刷 |
| `crates/word/layout/src/engine/mod.rs` | 分页，并把已光栅的行放进页面 |
| `crates/word/layout/src/engine/place.rs` | 分栏并排、表格同一行，其余向下排 |
| `crates/word/layout/src/engine/band.rs` | 表格外层行的边线 |
| `crates/word/layout/src/engine/track.rs` | 字宽、基线，以及符号项目符号的悬挂位置 |
| `crates/word/layout/src/engine/sample.rs` | 行距和简历打开后的页数 |
| `crates/word/model/src/flow.rs` | 段落上的分栏、表格行高、边距和边线 |
| `crates/word/docx/src/read/mark.rs` | 编号、分栏和表格行 |
| `crates/word/docx/src/read/lists.rs` | 编号定义里的符号、字体和缩进 |
| `crates/word/docx/src/read/theme.rs` | 主题里的拉丁字体和东亚字体 |
| `crates/word/layout/src/engine/shape.rs` | 段落整形、行距、缩进、下划线 |
| `crates/word/layout/src/engine/font.rs` | 苹方替换和字重对齐 |
| `crates/word/layout/src/engine/view.rs` | 命中、光标、选区、光栅 |
| `crates/word/docx/src/read.rs` | 读 `word/document.xml`，套用样式 |
| `crates/word/docx/src/read/props.rs` | 把 rPr 和页面设置写进当前 run |
| `crates/word/docx/src/styles.rs` | `styles.xml` 的 docDefaults 和 basedOn |
| `crates/word/docx/src/write.rs` | 写 docx 包。写入端本身可以短于 300 行 |
| `crates/word/app/src/lib.rs` | 窗口和输入 |
| `crates/word/app/src/host.rs` | 单独启动，或把窗口交给统一应用 |
| `crates/word/app/src/bar/mod.rs` | 纸张上方的按钮和格式刷 |
| `crates/word/app/src/bar/chips.rs` | 开始栏两行：文件、剪贴板、字体和对齐 |
| `crates/word/app/src/bar/menu.rs` | 字体和样式下拉 |
| `crates/word/app/src/paint.rs` | 页面几何和像素 |
| `crates/excel/model/src/lib.rs` | 工作簿、工作表、单元格。公式只存文本 |
| `crates/excel/calc/src/parse.rs` | 公式语法 |
| `crates/excel/calc/src/eval.rs` | 依赖顺序和单元格求值 |
| `crates/excel/calc/src/eval/funcs.rs` | SUM、IF、取整、文本和计数 |
| `crates/excel/xlsx/src/read.rs` | 读 xlsx 子集 |
| `crates/excel/xlsx/src/write.rs` | 写 xlsx 包 |
| `crates/excel/app/src/lib.rs` | 格子窗口和文件 |
| `crates/excel/app/src/host.rs` | 单独启动，或把窗口交给统一应用 |
| `crates/excel/app/src/edit/mod.rs` | 撤销和剪贴板 |
| `crates/excel/app/src/edit/caret.rs` | 在已有公式里移动光标 |
| `crates/excel/app/src/edit/fill.rs` | 拖动填充柄，按序列或复制铺开 |
| `crates/excel/app/src/edit/series.rs` | 数字、日期和尾号的步长 |
| `crates/excel/app/src/edit/sum.rs` | 把 SUM 写进选区旁边 |
| `crates/excel/app/src/edit/find.rs` | 查找，插入日期和时间 |
| `crates/excel/app/src/edit/filter.rs` | 按列筛选并藏起不符合的行 |
| `crates/excel/app/src/edit/formula.rs` | 公式点选和相对引用偏移 |
| `crates/excel/app/src/paint.rs` | 表头、格子和标签 |
| `crates/excel/app/src/paint/geom.rs` | 格子尺寸和鼠标命中 |
| `crates/excel/app/src/paint/pixels.rs` | 单元格文字光栅 |
| `crates/excel/app/src/paint/blit.rs` | 色块、边框和字形像素 |
| `crates/excel/app/src/paint/ribbon.rs` | 开始栏上已经能用的按钮 |
| `crates/excel/app/src/paint/tag.rs` | 填充后切换序列或复制 |
| `crates/ppt/model/src/lib.rs` | 幻灯片和文本框。位置用 EMU |
| `crates/ppt/layout/src/engine.rs` | 文本框换行和光栅 |
| `crates/ppt/pptx/src/read.rs` | 读 pptx 里的文本框 |
| `crates/ppt/pptx/src/write.rs` | 写带空白母版的 pptx |
| `crates/ppt/app/src/lib.rs` | 翻页和文本输入 |
| `crates/ppt/app/src/host.rs` | 单独启动，或把窗口交给统一应用 |
| `crates/office/src/lib.rs` | 把文字、表格、演示收进一个窗口 |
| `crates/office/src/desk.rs` | 开始页和三个文档之间切换 |
| `crates/office/src/home/mod.rs` | 新建、打开和最近文档 |
| `crates/office/src/home/draw.rs` | 开始页底色、按钮和最近列表 |
| `crates/office/src/recent.rs` | 最近文档的种类、文件夹和修改时间 |
| `crates/office/src/ink.rs` | 开始页文字光栅 |
| `crates/ppt/app/src/bar.rs` | 开始栏：文件、翻页、文本框和对齐 |
| `crates/ppt/app/src/paint.rs` | 把当前页画到窗口 |

计算、读写和窗口都在各自目录里，不要塞回 model。

## 改完核对

```bash
sh .cursor/skills/rust-file-size/scripts/check-lines.sh
```

脚本只在有文件超过 400 行时失败。少于 300 行会打印出来，按上面的例外判断要不要动。
