import { excelColor } from '../theme.ts';
import { attr, child, children, dirOf, first, num, parseXml, readRels, relId, relsPath, resolvePath } from '../xml.ts';
import { zipText, type Zip } from '../zip.ts';
import { readExcelStyles, type ExcelStyles, type ExcelXf } from './style.ts';

export type ExcelRich = { text: string; bold: boolean; italic: boolean; color: string; size: number };
export type ExcelCell = {
  ref: string;
  col: number;
  row: number;
  value: number | string | boolean | null;
  xf: ExcelXf;
  rich: ExcelRich[];
};
export type ExcelMerge = { c1: number; r1: number; c2: number; r2: number };
export type ExcelPicture = {
  image: string;
  col: number;
  row: number;
  colOff: number;
  rowOff: number;
  toCol: number;
  toRow: number;
  toColOff: number;
  toRowOff: number;
};
export type ExcelSheet = {
  name: string;
  cells: ExcelCell[];
  cols: { min: number; max: number; width: number; hidden: boolean }[];
  rows: Map<number, { height: number; hidden: boolean }>;
  merges: ExcelMerge[];
  freeze: { cols: number; rows: number };
  pictures: ExcelPicture[];
  tab: string;
};
export type ExcelBook = { sheets: ExcelSheet[]; styles: ExcelStyles };

export function readExcel(zip: Zip): ExcelBook {
  const bookXml = zipText(zip, 'xl/workbook.xml');
  if (!bookXml) throw new Error('不是有效的 Excel 文档');
  const styles = readExcelStyles(zipText(zip, 'xl/styles.xml'), zipText(zip, 'xl/theme/theme1.xml'));
  const strings = readStrings(zipText(zip, 'xl/sharedStrings.xml'), styles);
  const rels = readRels(zipText(zip, 'xl/_rels/workbook.xml.rels'), 'xl');
  const root = parseXml(bookXml).documentElement;
  const sheets: ExcelSheet[] = [];
  for (const node of children(child(root, 'sheets'), 'sheet')) {
    const rel = rels.get(relId(node));
    const target = rel ? rel.target : resolvePath('xl', relId(node));
    const path = target.startsWith('xl/') ? target : `xl/${target.replace(/^\//, '')}`;
    const xml = zipText(zip, path);
    sheets.push(
      readSheet(zip, path, attr(node, 'name') || 'Sheet', xml, strings, styles, attr(node, 'state') === 'hidden'),
    );
  }
  return { sheets: sheets.filter((sheet) => sheet.name), styles };
}

function readStrings(xml: string, styles: ExcelStyles): ExcelRich[][] {
  if (!xml) return [];
  const root = parseXml(xml).documentElement;
  const items: ExcelRich[][] = [];
  for (const si of children(root, 'si')) {
    const runs = children(si, 'r');
    if (!runs.length) {
      items.push([{ text: child(si, 't')?.textContent ?? '', bold: false, italic: false, color: '', size: 0 }]);
      continue;
    }
    items.push(
      runs.map((run) => {
        const rPr = child(run, 'rPr');
        return {
          text: child(run, 't')?.textContent ?? '',
          bold: Boolean(child(rPr, 'b')),
          italic: Boolean(child(rPr, 'i')),
          color: excelColor(child(rPr, 'color'), styles.theme),
          size: Number(attr(child(rPr, 'sz'), 'val') || '0'),
        };
      }),
    );
  }
  return items;
}

function readSheet(
  zip: Zip,
  path: string,
  name: string,
  xml: string,
  strings: ExcelRich[][],
  styles: ExcelStyles,
  hidden: boolean,
): ExcelSheet {
  const sheet: ExcelSheet = {
    name: hidden ? '' : name,
    cells: [],
    cols: [],
    rows: new Map(),
    merges: [],
    freeze: { cols: 0, rows: 0 },
    pictures: [],
    tab: '',
  };
  if (!xml || hidden) return sheet;
  const root = parseXml(xml).documentElement;
  sheet.pictures = readPictures(zip, path, root);
  const pane = child(child(child(root, 'sheetViews'), 'sheetView'), 'pane');
  if (pane && attr(pane, 'state') === 'frozen') {
    sheet.freeze = { cols: num(pane, 'xSplit'), rows: num(pane, 'ySplit') };
  }
  for (const col of children(child(root, 'cols'), 'col')) {
    sheet.cols.push({
      min: num(col, 'min'),
      max: num(col, 'max'),
      width: Number(attr(col, 'width') || '8.43'),
      hidden: attr(col, 'hidden') === '1',
    });
  }
  for (const row of children(child(root, 'sheetData'), 'row')) {
    const index = num(row, 'r');
    if (attr(row, 'ht'))
      sheet.rows.set(index, { height: Number(attr(row, 'ht')), hidden: attr(row, 'hidden') === '1' });
    else if (attr(row, 'hidden') === '1') sheet.rows.set(index, { height: 0, hidden: true });
    let cursor = 0;
    for (const cell of [...row.children].filter((node) => node.localName === 'c')) {
      const ref = attr(cell, 'r');
      const at = ref ? a1(ref) : { col: cursor, row: index - 1 };
      cursor = at.col + 1;
      const xf = styles.xfs[num(cell, 's')] ?? styles.xfs[0];
      const kind = attr(cell, 't');
      const raw = child(cell, 'v')?.textContent ?? child(child(cell, 'is'), 't')?.textContent ?? '';
      let value: ExcelCell['value'] = null;
      let rich: ExcelRich[] = [];
      if (kind === 's') {
        rich = strings[Number(raw)] ?? [];
        value = rich.map((part) => part.text).join('');
      } else if (kind === 'b') value = raw === '1';
      else if (kind === 'e') value = raw || '#VALUE!';
      else if (kind === 'inlineStr' || kind === 'str') value = raw;
      else if (raw) value = Number.isFinite(Number(raw)) ? Number(raw) : raw;
      else if (child(cell, 'f')) value = '';
      if (value === null && !rich.length) continue;
      sheet.cells.push({ ref: ref || colName(at.col) + (at.row + 1), col: at.col, row: at.row, value, xf, rich });
    }
  }
  for (const merge of children(child(root, 'mergeCells'), 'mergeCell')) {
    const ref = attr(merge, 'ref');
    const [start, end] = ref.split(':');
    const a = a1(start);
    const b = a1(end || start);
    sheet.merges.push({ c1: a.col, r1: a.row, c2: b.col, r2: b.row });
  }
  return sheet;
}

function readPictures(zip: Zip, path: string, root: Element): ExcelPicture[] {
  const drawing = child(root, 'drawing');
  if (!drawing) return [];
  const rels = readRels(zipText(zip, relsPath(path)), dirOf(path));
  const rel = rels.get(relId(drawing));
  if (!rel) return [];
  const xml = zipText(zip, rel.target);
  if (!xml) return [];
  const drawRels = readRels(zipText(zip, relsPath(rel.target)), dirOf(rel.target));
  const pictures: ExcelPicture[] = [];
  const tree = parseXml(xml).documentElement;
  for (const anchor of [...tree.children]) {
    const name = anchor.localName;
    if (name !== 'twoCellAnchor' && name !== 'oneCellAnchor' && name !== 'absoluteAnchor') continue;
    const blip = first(anchor, 'blip');
    const imageRel = drawRels.get(attr(blip, 'embed'));
    if (!imageRel) continue;
    const bytes = zip.get(imageRel.target);
    if (!bytes) continue;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const type = imageRel.target.endsWith('.png')
      ? 'image/png'
      : imageRel.target.endsWith('.gif')
        ? 'image/gif'
        : 'image/jpeg';
    const from = child(anchor, 'from');
    const to = child(anchor, 'to');
    pictures.push({
      image: URL.createObjectURL(new Blob([copy], { type })),
      col: num(from, 'col'),
      row: num(from, 'row'),
      colOff: num(from, 'colOff'),
      rowOff: num(from, 'rowOff'),
      toCol: to ? num(to, 'col') : num(from, 'col') + 1,
      toRow: to ? num(to, 'row') : num(from, 'row') + 1,
      toColOff: to ? num(to, 'colOff') : 0,
      toRowOff: to ? num(to, 'rowOff') : 0,
    });
  }
  return pictures;
}

export function a1(ref: string): { col: number; row: number } {
  const match = /^\$?([A-Z]+)\$?(\d+)$/i.exec(ref.trim());
  if (!match) return { col: 0, row: 0 };
  let col = 0;
  for (const ch of match[1].toUpperCase()) col = col * 26 + (ch.charCodeAt(0) - 64);
  return { col: col - 1, row: Number(match[2]) - 1 };
}

export function colName(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}
