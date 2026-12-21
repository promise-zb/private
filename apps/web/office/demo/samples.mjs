import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strToU8, zipSync } from 'fflate';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'public');
mkdirSync(dir, { recursive: true });

function zip(name, files) {
  const out = zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])));
  writeFileSync(join(dir, name), out);
}

zip('sample.docx', {
  '[Content_Types].xml':
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>',
  'word/document.xml': `<?xml version="1.0"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="1F4E79"/></w:rPr><w:t>季度报告</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:firstLine="480"/></w:pPr>
      <w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:t>正文用首行缩进，并保留</w:t></w:r>
      <w:r><w:rPr><w:i/><w:u w:val="single"/><w:color w:val="C00000"/></w:rPr><w:t>红色下划线</w:t></w:r>
      <w:r><w:t>。</w:t></w:r>
    </w:p>
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="8000" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="8" w:color="1F4E79"/>
          <w:left w:val="single" w:sz="8" w:color="1F4E79"/>
          <w:bottom w:val="single" w:sz="8" w:color="1F4E79"/>
          <w:right w:val="single" w:sz="8" w:color="1F4E79"/>
          <w:insideH w:val="single" w:sz="4" w:color="1F4E79"/>
          <w:insideV w:val="single" w:sz="4" w:color="1F4E79"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        <w:tc><w:tcPr><w:shd w:fill="D6E3F0"/></w:tcPr><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>项目</w:t></w:r></w:p></w:tc>
        <w:tc><w:tcPr><w:shd w:fill="D6E3F0"/></w:tcPr><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>金额</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>收入</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>1280</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`,
});

zip('sample.xlsx', {
  'xl/workbook.xml': `<?xml version="1.0"?>
<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="销售" sheetId="1" r:id="rId1"/>
    <sheet name="备注" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`,
  'xl/_rels/workbook.xml.rels': `<?xml version="1.0"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
</Relationships>`,
  'xl/worksheets/sheet1.xml': `<?xml version="1.0"?>
<worksheet>
  <sheetData>
    <row r="1">
      <c r="A1" s="1" t="inlineStr"><is><t>项目</t></is></c>
      <c r="B1" s="1" t="inlineStr"><is><t>完成率</t></is></c>
    </row>
    <row r="2">
      <c r="A2" t="inlineStr"><is><t>华东</t></is></c>
      <c r="B2" s="2"><v>0.86</v></c>
    </row>
  </sheetData>
  <mergeCells><mergeCell ref="A3:B3"/></mergeCells>
</worksheet>`,
  'xl/worksheets/sheet2.xml': `<?xml version="1.0"?>
<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>第二张表</t></is></c></row></sheetData></worksheet>`,
  'xl/styles.xml': `<?xml version="1.0"?>
<styleSheet>
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="微软雅黑"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/></patternFill></fill>
  </fills>
  <borders count="1"><border/></borders>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="10" fontId="0" fillId="0" borderId="0"/>
  </cellXfs>
</styleSheet>`,
});

zip('sample.pptx', {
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
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="F4F7FB"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree>
      <p:sp>
        <p:spPr>
          <a:xfrm><a:off x="685800" y="914400"/><a:ext cx="5486400" cy="1143000"/></a:xfrm>
          <a:prstGeom prst="roundRect"/>
          <a:solidFill><a:srgbClr val="1F4E79"/></a:solidFill>
        </p:spPr>
        <p:txBody>
          <a:bodyPr anchor="ctr"/>
          <a:p>
            <a:pPr algn="ctr"/>
            <a:r><a:rPr sz="3200" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>产品发布</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`,
});

const pdf = `%PDF-1.1
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 420 240]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 52>>stream
BT /F1 28 Tf 48 120 Td (PDF Preview) Tj ET
endstream
endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000246 00000 n 
0000000348 00000 n 
trailer<</Size 6/Root 1 0 R>>
startxref
421
%%EOF
`;
writeFileSync(join(dir, 'sample.pdf'), pdf);
