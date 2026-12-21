import { readTheme, type Theme } from '../theme.ts';
import {
  attr,
  child,
  children,
  dirOf,
  first,
  num,
  parseXml,
  parts,
  readRels,
  relId,
  relsPath,
  type Rel,
} from '../xml.ts';
import { zipText, type Zip } from '../zip.ts';
import {
  applyPara,
  applyRun,
  attachNumbering,
  bulletChar,
  clonePara,
  cloneRun,
  emptyBorders,
  fillOf,
  formatNumber,
  readBorders,
  readStyles,
  type Borders,
  type ParaLook,
  type RunLook,
  type StyleBook,
} from './style.ts';

export type WordRun = {
  text: string;
  look: RunLook;
  href: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
  float: boolean;
  floatX: number;
  floatY: number;
  br: '' | 'line' | 'page';
  tab: boolean;
};

export type WordPara = {
  look: ParaLook;
  marker: string;
  runs: WordRun[];
};

export type WordCell = {
  paras: WordBlock[];
  span: number;
  vMerge: string;
  width: number;
  shade: string;
  borders: Borders;
  valign: string;
};

export type WordTable = {
  width: number;
  indent: number;
  align: string;
  borders: Borders;
  rows: { height: number; cells: WordCell[] }[];
};

export type WordBlock = { kind: 'p'; para: WordPara } | { kind: 'table'; table: WordTable };

export type WordSection = {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number; header: number; footer: number };
  columns: number;
  columnGap: number;
  blocks: WordBlock[];
  header: WordBlock[];
  footer: WordBlock[];
};

export type WordDoc = { sections: WordSection[]; theme: Theme };

export function readWord(zip: Zip): WordDoc {
  const theme = readTheme(zipText(zip, 'word/theme/theme1.xml'));
  const book = readStyles(zipText(zip, 'word/styles.xml'), theme);
  attachNumbering(book, zipText(zip, 'word/numbering.xml'));
  const rels = readRels(zipText(zip, 'word/_rels/document.xml.rels'), 'word');
  const xml = zipText(zip, 'word/document.xml');
  if (!xml) throw new Error('不是有效的 Word 文档');
  const body = child(parseXml(xml).documentElement, 'body');
  if (!body) throw new Error('Word 文档没有正文');
  const counters = new Map<string, number[]>();
  const sections: WordSection[] = [];
  let current = emptySection();
  for (const node of parts(body)) {
    if (node.localName === 'p') {
      const para = readPara(node, book, theme, zip, rels, counters);
      if (para.look.pageBreakBefore && current.blocks.length) {
        sections.push(current);
        current = emptySection();
      }
      current.blocks.push({ kind: 'p', para });
      const sect = child(child(node, 'pPr'), 'sectPr');
      if (sect) {
        applySect(current, sect, zip, rels, book, theme, counters);
        sections.push(current);
        current = emptySection();
      }
    } else if (node.localName === 'tbl') {
      current.blocks.push({ kind: 'table', table: readTable(node, book, theme, zip, rels, counters) });
    } else if (node.localName === 'sectPr') {
      applySect(current, node, zip, rels, book, theme, counters);
    }
  }
  if (current.blocks.length || !sections.length) sections.push(current);
  return { sections, theme };
}

function emptySection(): WordSection {
  return {
    width: 11906,
    height: 16838,
    margin: { top: 1440, right: 1440, bottom: 1440, left: 1440, header: 720, footer: 720 },
    columns: 1,
    columnGap: 720,
    blocks: [],
    header: [],
    footer: [],
  };
}

function applySect(
  section: WordSection,
  sect: Element,
  zip: Zip,
  rels: Map<string, Rel>,
  book: StyleBook,
  theme: Theme,
  counters: Map<string, number[]>,
): void {
  const size = child(sect, 'pgSz');
  if (size) {
    section.width = num(size, 'w', section.width);
    section.height = num(size, 'h', section.height);
  }
  const mar = child(sect, 'pgMar');
  if (mar) {
    section.margin = {
      top: num(mar, 'top', section.margin.top),
      right: num(mar, 'right', section.margin.right),
      bottom: num(mar, 'bottom', section.margin.bottom),
      left: num(mar, 'left', section.margin.left),
      header: num(mar, 'header', section.margin.header),
      footer: num(mar, 'footer', section.margin.footer),
    };
  }
  const cols = child(sect, 'cols');
  if (cols) {
    section.columns = Math.max(1, num(cols, 'num', 1));
    section.columnGap = num(cols, 'space', 720);
  }
  section.header = readPart(zip, rels, relId(child(sect, 'headerReference')), book, theme, counters);
  section.footer = readPart(zip, rels, relId(child(sect, 'footerReference')), book, theme, counters);
}

function readPart(
  zip: Zip,
  rels: Map<string, Rel>,
  id: string,
  book: StyleBook,
  theme: Theme,
  counters: Map<string, number[]>,
): WordBlock[] {
  const rel = rels.get(id);
  if (!rel) return [];
  const xml = zipText(zip, rel.target);
  if (!xml) return [];
  const partRels = readRels(zipText(zip, relsPath(rel.target)), dirOf(rel.target));
  const root = parseXml(xml).documentElement;
  const blocks: WordBlock[] = [];
  for (const node of parts(root)) {
    if (node.localName === 'p') blocks.push({ kind: 'p', para: readPara(node, book, theme, zip, partRels, counters) });
    if (node.localName === 'tbl')
      blocks.push({ kind: 'table', table: readTable(node, book, theme, zip, partRels, counters) });
  }
  return blocks;
}

function readPara(
  node: Element,
  book: StyleBook,
  theme: Theme,
  zip: Zip,
  rels: Map<string, Rel>,
  counters: Map<string, number[]>,
): WordPara {
  const pPr = child(node, 'pPr');
  const styleId = attr(child(pPr, 'pStyle'), 'val');
  const look = clonePara(book.para(styleId));
  applyPara(look, pPr, theme);
  const marker = listMarker(look, book, counters);
  const runs: WordRun[] = [];
  collectRuns(node, look.run, '', book, theme, zip, rels, runs);
  return { look, marker, runs };
}

function collectRuns(
  node: Element,
  base: RunLook,
  href: string,
  book: StyleBook,
  theme: Theme,
  zip: Zip,
  rels: Map<string, Rel>,
  runs: WordRun[],
): void {
  for (const item of parts(node)) {
    if (item.localName === 'hyperlink') {
      const rel = rels.get(relId(item));
      const next = rel?.mode === 'External' ? rel.target : attr(item, 'anchor') ? `#${attr(item, 'anchor')}` : href;
      collectRuns(item, base, next, book, theme, zip, rels, runs);
      continue;
    }
    if (item.localName === 'del' || item.localName === 'moveFrom') continue;
    if (item.localName === 'fldSimple') {
      collectRuns(item, base, href, book, theme, zip, rels, runs);
      continue;
    }
    if (
      item.localName === 'ins' ||
      item.localName === 'moveTo' ||
      item.localName === 'smartTag' ||
      item.localName === 'customXml'
    ) {
      collectRuns(item, base, href, book, theme, zip, rels, runs);
      continue;
    }
    if (item.localName !== 'r') continue;
    const rPr = child(item, 'rPr');
    const look = cloneRun(base);
    const rStyle = attr(child(rPr, 'rStyle'), 'val');
    if (rStyle) Object.assign(look, book.run(rStyle));
    applyRun(look, rPr, theme);
    if (look.vanish) continue;
    if (href && !look.color) look.color = '#0563c1';
    if (href && !look.underline) look.underline = 'single';
    for (const piece of item.children) {
      if (piece.localName === 't') {
        runs.push(runOf(piece.textContent ?? '', look, href));
      } else if (piece.localName === 'tab') {
        runs.push({ ...runOf('', look, href), tab: true });
      } else if (piece.localName === 'br' || piece.localName === 'cr') {
        runs.push({ ...runOf('', look, href), br: attr(piece, 'type') === 'page' ? 'page' : 'line' });
      } else if (piece.localName === 'lastRenderedPageBreak') {
        runs.push({ ...runOf('', look, href), br: 'page' });
      } else if (piece.localName === 'drawing' || piece.localName === 'pict' || piece.localName === 'object') {
        const image = readImage(piece, zip, rels);
        if (image) runs.push({ ...runOf('', look, href), ...image });
        const box = first(piece, 'txbxContent');
        if (box) {
          for (const para of children(box, 'p')) {
            const nested = readPara(para, book, theme, zip, rels, new Map());
            for (const run of nested.runs) runs.push(run);
          }
        }
      } else if (piece.localName === 'sym') {
        runs.push(runOf(symbolChar(attr(piece, 'char')), look, href));
      }
    }
  }
}

function runOf(text: string, look: RunLook, href: string): WordRun {
  return {
    text,
    look,
    href,
    image: '',
    imageWidth: 0,
    imageHeight: 0,
    float: false,
    floatX: 0,
    floatY: 0,
    br: '',
    tab: false,
  };
}

function readImage(
  node: Element,
  zip: Zip,
  rels: Map<string, Rel>,
): { image: string; imageWidth: number; imageHeight: number; float: boolean; floatX: number; floatY: number } | null {
  const blip = first(node, 'blip');
  const id = attr(blip, 'embed') || relId(first(node, 'imagedata'));
  const rel = rels.get(id);
  if (!rel) return null;
  const bytes = zip.get(rel.target);
  if (!bytes) return null;
  const extent = first(node, 'extent');
  const width = extent ? Number(attr(extent, 'cx') || '0') : 0;
  const height = extent ? Number(attr(extent, 'cy') || '0') : 0;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const type = rel.target.endsWith('.png')
    ? 'image/png'
    : rel.target.endsWith('.gif')
      ? 'image/gif'
      : rel.target.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
  const url = URL.createObjectURL(new Blob([copy], { type }));
  const anchor = first(node, 'anchor');
  const floatX = anchor ? Number(child(child(anchor, 'positionH'), 'posOffset')?.textContent || '0') : 0;
  const floatY = anchor ? Number(child(child(anchor, 'positionV'), 'posOffset')?.textContent || '0') : 0;
  return { image: url, imageWidth: width, imageHeight: height, float: Boolean(anchor), floatX, floatY };
}

function readTable(
  node: Element,
  book: StyleBook,
  theme: Theme,
  zip: Zip,
  rels: Map<string, Rel>,
  counters: Map<string, number[]>,
): WordTable {
  const tblPr = child(node, 'tblPr');
  const widthNode = child(tblPr, 'tblW');
  const width = attr(widthNode, 'type') === 'dxa' || !attr(widthNode, 'type') ? num(widthNode, 'w') : 0;
  const borders = child(tblPr, 'tblBorders') ? readBorders(child(tblPr, 'tblBorders')!, theme) : emptyBorders();
  const rows: WordTable['rows'] = [];
  for (const tr of children(node, 'tr')) {
    const height = num(child(child(tr, 'trPr'), 'trHeight'), 'val');
    const cells: WordCell[] = [];
    for (const tc of children(tr, 'tc')) {
      const tcPr = child(tc, 'tcPr');
      const paras: WordBlock[] = [];
      for (const item of parts(tc)) {
        if (item.localName === 'p') paras.push({ kind: 'p', para: readPara(item, book, theme, zip, rels, counters) });
        if (item.localName === 'tbl')
          paras.push({ kind: 'table', table: readTable(item, book, theme, zip, rels, counters) });
      }
      const cellBorders = child(tcPr, 'tcBorders') ? readBorders(child(tcPr, 'tcBorders')!, theme) : borders;
      cells.push({
        paras,
        span: Math.max(1, num(child(tcPr, 'gridSpan'), 'val', 1)),
        vMerge: attr(child(tcPr, 'vMerge'), 'val') || (child(tcPr, 'vMerge') ? 'continue' : ''),
        width: num(child(tcPr, 'tcW'), 'w'),
        shade: child(tcPr, 'shd') ? fillOf(child(tcPr, 'shd')!, theme) : '',
        borders: cellBorders,
        valign: attr(child(tcPr, 'vAlign'), 'val') || 'top',
      });
    }
    rows.push({ height, cells });
  }
  return {
    width,
    indent: num(child(tblPr, 'tblInd'), 'w'),
    align: attr(child(tblPr, 'jc'), 'val'),
    borders,
    rows,
  };
}

function listMarker(look: ParaLook, book: StyleBook, counters: Map<string, number[]>): string {
  if (!look.numId || look.numId === '0') return '';
  const level = book.level(look.numId, look.ilvl);
  if (!level) return '';
  const counts = counters.get(look.numId) ?? [];
  while (counts.length <= look.ilvl) counts.push(0);
  counts[look.ilvl] = (counts[look.ilvl] || level.start - 1) + 1;
  for (let i = look.ilvl + 1; i < counts.length; i++) counts[i] = 0;
  counters.set(look.numId, counts);
  if (level.format === 'bullet') return bulletChar(level.text);
  return level.text.replace(/%(\d)/g, (_, digit: string) => {
    const index = Number(digit) - 1;
    const item = book.level(look.numId, index);
    const value = counts[index] || item?.start || 1;
    return formatNumber(value, item?.format || 'decimal');
  });
}

function symbolChar(hex: string): string {
  const code = parseInt(hex, 16);
  if (!Number.isFinite(code)) return '';
  return String.fromCharCode(code);
}
