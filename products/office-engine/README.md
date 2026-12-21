# office-engine

只读预览 Word、Excel、PPT 和 PDF。产物是网页包 `office-preview`，按文件在浏览器里解析并绘制，不提供编辑。

包的目标是体积小：Office 三种格式大约 18KB gzip，不附带字体，也不把 PDF 引擎打进主包。PDF 打开时才加载 `pdfjs-dist`。

## 预览

```bash
cd products/office-engine/preview
pnpm demo
```

页面可以打开样例，也可以拖入 `.docx`、`.xlsx`、`.pptx`、`.pdf`。

调用方：

```ts
import { mountPreview } from 'office-preview'

await mountPreview(host, arrayBuffer, '报告.docx')
```

## 样式

Word 会套用样式链、主题色、字体、字号、粗斜体、下划线、颜色、高亮、对齐、间距、缩进、编号、表格边框和底纹、图片、页眉页脚和分节页面。

Excel 会套用字体、填充、边框、对齐、换行、数字格式、合并单元格、列宽行高、冻结窗格和工作表。公式显示文件里保存的计算结果。

PPT 会套用幻灯片尺寸、背景、形状位置和旋转、填充和渐变、线条、文本样式、项目符号、图片、表格，以及版式里的占位符位置。

PDF 按页画到画布上。

图表、SmartArt、动画、数据透视、旧版 `.doc` / `.xls` / `.ppt` 还不在预览范围里。
