import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { formatExcel } from './excel/format.ts';
import { readExcel } from './excel/read.ts';
import { paintExcel } from './excel/paint.ts';
import { kindOf, mountPreview } from './index.ts';
import { readPpt } from './ppt/read.ts';
import { paintPpt } from './ppt/paint.ts';
import { readWord } from './word/read.ts';
import { paintWord } from './word/paint.ts';
import { openZip } from './zip.ts';

function pack(files: Record<string, string>): ArrayBuffer {
  const zipped = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength);
}

const word = pack({
  '[Content_Types].xml': '<Types></Types>',
  'word/document.xml': `<?xml version="1.0"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>
        <w:p>
          <w:pPr><w:jc w:val="center"/><w:spacing w:before="200" w:after="120"/></w:pPr>
          <w:r>
            <w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="C00000"/><w:rFonts w:ascii="Arial" w:eastAsia="宋体"/></w:rPr>
            <w:t>标题</w:t>
          </w:r>
        </w:p>
        <w:tbl>
          <w:tblPr><w:tblBorders><w:top w:val="single" w:sz="8" w:color="000000"/></w:tblBorders></w:tblPr>
          <w:tr><w:tc><w:p><w:r><w:t>格子</w:t></w:r></w:p></w:tc></w:tr>
        </w:tbl>
        <w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>
      </w:body>
    </w:document>`,
  'word/styles.xml': `<?xml version="1.0"?>
    <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:docDefaults><w:rPrDefault><w:rPr><w:sz w:val="21"/></w:rPr></w:rPrDefault></w:docDefaults>
    </w:styles>`,
});

const excel = pack({
  'xl/workbook.xml': `<?xml version="1.0"?>
    <workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <sheets><sheet name="销售" sheetId="1" r:id="rId1"/></sheets>
    </workbook>`,
  'xl/_rels/workbook.xml.rels': `<?xml version="1.0"?>
    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
    </Relationships>`,
  'xl/worksheets/sheet1.xml': `<?xml version="1.0"?>
    <worksheet>
      <sheetData>
        <row r="1">
          <c r="A1" s="1"><v>0.256</v></c>
          <c r="B1" s="2" t="s"><v>0</v></c>
        </row>
      </sheetData>
      <mergeCells><mergeCell ref="B1:C1"/></mergeCells>
    </worksheet>`,
  'xl/sharedStrings.xml': `<?xml version="1.0"?><sst><si><t>合计</t></si></sst>`,
  'xl/styles.xml': `<?xml version="1.0"?>
    <styleSheet>
      <fonts count="2">
        <font><sz val="11"/><name val="Calibri"/></font>
        <font><b/><sz val="14"/><color rgb="FF1F4E79"/><name val="微软雅黑"/></font>
      </fonts>
      <fills count="2">
        <fill><patternFill patternType="none"/></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill>
      </fills>
      <borders count="1"><border/></borders>
      <cellXfs count="3">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
        <xf numFmtId="10" fontId="1" fillId="1" borderId="0" applyFont="1" applyFill="1"/>
        <xf numFmtId="0" fontId="1" fillId="0" borderId="0"/>
      </cellXfs>
    </styleSheet>`,
});

const ppt = pack({
  'ppt/presentation.xml': `<?xml version="1.0"?>
    <p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <p:sldSz cx="12192000" cy="6858000"/>
      <p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
    </p:presentation>`,
  'ppt/_rels/presentation.xml.rels': `<?xml version="1.0"?>
    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  'ppt/slides/slide1.xml': `<?xml version="1.0"?>
    <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <p:cSld>
        <p:spTree>
          <p:sp>
            <p:spPr>
              <a:xfrm><a:off x="914400" y="914400"/><a:ext cx="4572000" cy="914400"/></a:xfrm>
              <a:prstGeom prst="rect"/>
              <a:solidFill><a:srgbClr val="1F4E79"/></a:solidFill>
            </p:spPr>
            <p:txBody>
              <a:bodyPr/>
              <a:p>
                <a:pPr algn="ctr"/>
                <a:r>
                  <a:rPr sz="2800" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Arial"/></a:rPr>
                  <a:t>封面</a:t>
                </a:r>
              </a:p>
            </p:txBody>
          </p:sp>
        </p:spTree>
      </p:cSld>
    </p:sld>`,
});

describe('office preview', () => {
  it('按文件名和内容识别四种格式', () => {
    expect(kindOf('a.docx')).toBe('docx');
    expect(kindOf('a.xlsx')).toBe('xlsx');
    expect(kindOf('a.pptx')).toBe('pptx');
    expect(kindOf('a.pdf')).toBe('pdf');
    expect(kindOf('unknown', word)).toBe('docx');
  });

  it('Word 保留居中、粗体、颜色和表格文字', () => {
    const doc = readWord(openZip(word));
    const para = doc.sections[0].blocks[0];
    expect(para.kind).toBe('p');
    if (para.kind !== 'p') return;
    expect(para.para.look.align).toBe('center');
    expect(para.para.runs[0].look.bold).toBe(true);
    expect(para.para.runs[0].look.color).toBe('#C00000');
    expect(para.para.runs[0].look.size).toBe(28);
    const view = paintWord(doc);
    expect(view.textContent).toContain('标题');
    expect(view.textContent).toContain('格子');
    expect(view.querySelector('td')?.style.borderTop).toContain('solid');
  });

  it('Excel 显示百分比、字体和合并单元格', () => {
    expect(formatExcel(0.256, 10, '')).toBe('25.60%');
    const book = readExcel(openZip(excel));
    expect(book.sheets[0].name).toBe('销售');
    expect(book.sheets[0].cells[0].xf.font.bold).toBe(true);
    expect(book.sheets[0].cells[0].xf.fill.fg).toBe('#FFF2CC');
    expect(book.sheets[0].merges[0].c2).toBe(2);
    const view = paintExcel(book);
    expect(view.textContent).toContain('25.60%');
    expect(view.textContent).toContain('合计');
    expect(view.querySelector('td[colspan="2"]')).toBeTruthy();
  });

  it('Word 显示简单域里的结果文字', () => {
    const packed = pack({
      '[Content_Types].xml': '<Types></Types>',
      'word/document.xml': `<?xml version="1.0"?>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p><w:fldSimple w:instr=" PAGE "><w:r><w:t>3</w:t></w:r></w:fldSimple></w:p>
            <w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>
          </w:body>
        </w:document>`,
    });
    const view = paintWord(readWord(openZip(packed)));
    expect(view.textContent).toContain('3');
  });

  it('PPT 画出版式上的装饰形状', () => {
    const packed = pack({
      'ppt/presentation.xml': `<?xml version="1.0"?>
        <p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
          <p:sldSz cx="12192000" cy="6858000"/>
          <p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
        </p:presentation>`,
      'ppt/_rels/presentation.xml.rels': `<?xml version="1.0"?>
        <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
        </Relationships>`,
      'ppt/slides/slide1.xml': `<?xml version="1.0"?>
        <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
          <p:cSld><p:spTree></p:spTree></p:cSld>
        </p:sld>`,
      'ppt/slides/_rels/slide1.xml.rels': `<?xml version="1.0"?>
        <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
          <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
        </Relationships>`,
      'ppt/slideLayouts/slideLayout1.xml': `<?xml version="1.0"?>
        <p:sldLayout xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
          <p:cSld>
            <p:spTree>
              <p:sp>
                <p:nvSpPr><p:cNvPr id="2" name="条"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
                <p:spPr>
                  <a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="200000"/></a:xfrm>
                  <a:solidFill><a:srgbClr val="C00000"/></a:solidFill>
                </p:spPr>
              </p:sp>
            </p:spTree>
          </p:cSld>
        </p:sldLayout>`,
    });
    const deck = readPpt(openZip(packed));
    expect(deck.slides[0].shapes[0].fill).toBe('#C00000');
    const view = paintPpt(deck);
    const shape = view.querySelector('.oe-shape') as HTMLElement;
    expect(shape.style.background.toLowerCase()).toContain('c00000');
  });

  it('PPT 按形状位置和文字样式绘制', () => {
    const deck = readPpt(openZip(ppt));
    expect(deck.slides).toHaveLength(1);
    expect(deck.slides[0].shapes[0].fill).toBe('#1F4E79');
    expect(deck.slides[0].shapes[0].paras[0].runs[0].bold).toBe(true);
    expect(deck.slides[0].shapes[0].paras[0].runs[0].color).toBe('#FFFFFF');
    const view = paintPpt(deck);
    expect(view.textContent).toContain('封面');
    const shape = view.querySelector('.oe-shape') as HTMLElement;
    expect(shape.style.background.toLowerCase()).toContain('1f4e79');
  });

  it('挂到页面后可以缩放', async () => {
    const host = document.createElement('div');
    await mountPreview(host, word, '样例.docx');
    expect(host.textContent).toContain('标题');
    expect(host.textContent).toContain('样例.docx');
  });
});
