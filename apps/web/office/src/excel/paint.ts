import { emuToPx, ptToPx, px } from '../units.ts';
import { formatColor, formatExcel } from './format.ts';
import type { ExcelBook, ExcelCell, ExcelMerge, ExcelSheet } from './read.ts';
import type { ExcelBorder, ExcelXf } from './style.ts';

const ROW_CAP = 20000;
const COL_CAP = 512;

export function paintExcel(book: ExcelBook): HTMLElement {
  const root = document.createElement('div');
  root.className = 'oe-book';
  const tabs = document.createElement('div');
  tabs.className = 'oe-tabs';
  const stage = document.createElement('div');
  stage.className = 'oe-grid-wrap';
  const sheets = book.sheets.filter((sheet) => sheet.name);
  const show = (index: number) => {
    stage.replaceChildren(paintSheet(sheets[index]));
    for (const [i, button] of [...tabs.children].entries()) {
      button.classList.toggle('is-on', i === index);
    }
  };
  sheets.forEach((sheet, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = sheet.name;
    button.addEventListener('click', () => show(index));
    tabs.append(button);
  });
  root.append(stage, tabs);
  if (sheets.length) show(0);
  return root;
}

function paintSheet(sheet: ExcelSheet): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'oe-grid';
  const cells = sheet.cells.filter((cell) => cell.row < ROW_CAP && cell.col < COL_CAP);
  if (sheet.cells.length !== cells.length) {
    const note = document.createElement('p');
    note.className = 'oe-note';
    note.textContent = `表格较大，只显示前 ${ROW_CAP} 行、${COL_CAP} 列。`;
    wrap.append(note);
  }
  let maxRow = 0;
  let maxCol = 0;
  for (const cell of cells) {
    maxRow = Math.max(maxRow, cell.row);
    maxCol = Math.max(maxCol, cell.col);
  }
  for (const merge of sheet.merges) {
    maxRow = Math.max(maxRow, Math.min(merge.r2, ROW_CAP - 1));
    maxCol = Math.max(maxCol, Math.min(merge.c2, COL_CAP - 1));
  }
  const table = document.createElement('table');
  table.className = 'oe-sheet';
  const colgroup = document.createElement('colgroup');
  const corner = document.createElement('col');
  corner.style.width = '42px';
  colgroup.append(corner);
  for (let col = 0; col <= maxCol; col++) {
    const item = document.createElement('col');
    const spec = sheet.cols.find((entry) => col + 1 >= entry.min && col + 1 <= entry.max);
    if (spec?.hidden) item.style.visibility = 'collapse';
    item.style.width = px(spec ? spec.width * 7 + 5 : 64);
    colgroup.append(item);
  }
  table.append(colgroup);
  const head = document.createElement('tr');
  head.append(document.createElement('th'));
  for (let col = 0; col <= maxCol; col++) {
    const th = document.createElement('th');
    th.textContent = columnLabel(col);
    head.append(th);
  }
  table.append(head);
  const byPos = new Map<string, ExcelCell>();
  for (const cell of cells) byPos.set(`${cell.col},${cell.row}`, cell);
  const skip = new Set<string>();
  const mergeAt = new Map<string, ExcelMerge>();
  for (const merge of sheet.merges) {
    mergeAt.set(`${merge.c1},${merge.r1}`, merge);
    for (let r = merge.r1; r <= merge.r2; r++) {
      for (let c = merge.c1; c <= merge.c2; c++) {
        if (r !== merge.r1 || c !== merge.c1) skip.add(`${c},${r}`);
      }
    }
  }
  for (let row = 0; row <= maxRow; row++) {
    const meta = sheet.rows.get(row + 1);
    if (meta?.hidden) continue;
    const tr = document.createElement('tr');
    if (meta?.height) tr.style.height = px(ptToPx(meta.height));
    if (row < sheet.freeze.rows) tr.classList.add('is-frozen-row');
    const label = document.createElement('th');
    label.textContent = String(row + 1);
    tr.append(label);
    for (let col = 0; col <= maxCol; col++) {
      if (skip.has(`${col},${row}`)) continue;
      const td = document.createElement('td');
      const merge = mergeAt.get(`${col},${row}`);
      if (merge) {
        td.colSpan = merge.c2 - merge.c1 + 1;
        td.rowSpan = merge.r2 - merge.r1 + 1;
      }
      const cell = byPos.get(`${col},${row}`);
      if (cell) paintCell(td, cell);
      if (col < sheet.freeze.cols) td.classList.add('is-frozen-col');
      tr.append(td);
    }
    table.append(tr);
  }
  wrap.append(table);
  paintPictures(wrap, sheet, maxCol, maxRow);
  return wrap;
}

function paintPictures(wrap: HTMLElement, sheet: ExcelSheet, maxCol: number, maxRow: number): void {
  if (!sheet.pictures.length) return;
  wrap.style.position = 'relative';
  const colWidth = (col: number) => {
    const spec = sheet.cols.find((entry) => col + 1 >= entry.min && col + 1 <= entry.max);
    return spec ? spec.width * 7 + 5 : 64;
  };
  const rowHeight = (row: number) => {
    const meta = sheet.rows.get(row + 1);
    return meta?.height ? ptToPx(meta.height) : 20;
  };
  const xOf = (col: number, off: number) => {
    let x = 42;
    for (let i = 0; i < col; i++) x += colWidth(i);
    return x + emuToPx(off);
  };
  const yOf = (row: number, off: number) => {
    let y = 22;
    for (let i = 0; i < row && i <= maxRow; i++) y += rowHeight(i);
    return y + emuToPx(off);
  };
  for (const picture of sheet.pictures) {
    if (picture.col > maxCol && picture.row > maxRow) continue;
    const img = document.createElement('img');
    img.src = picture.image;
    img.alt = '';
    img.className = 'oe-sheet-pic';
    const left = xOf(picture.col, picture.colOff);
    const top = yOf(picture.row, picture.rowOff);
    img.style.left = px(left);
    img.style.top = px(top);
    img.style.width = px(Math.max(8, xOf(picture.toCol, picture.toColOff) - left));
    img.style.height = px(Math.max(8, yOf(picture.toRow, picture.toRowOff) - top));
    wrap.append(img);
  }
}

function paintCell(td: HTMLElement, cell: ExcelCell): void {
  const xf = cell.xf;
  applyXf(td, xf);
  const color = formatColor(cell.value ?? '', xf.numFmtId, xf.format);
  if (color) td.style.color = color;
  if (cell.rich.some((part) => part.bold || part.italic || part.color || part.size) || cell.rich.length > 1) {
    for (const part of cell.rich) {
      const span = document.createElement('span');
      span.textContent = part.text;
      if (part.bold) span.style.fontWeight = '700';
      if (part.italic) span.style.fontStyle = 'italic';
      if (part.color) span.style.color = part.color;
      if (part.size) span.style.fontSize = px(ptToPx(part.size));
      td.append(span);
    }
    return;
  }
  td.textContent = cell.value === null ? '' : formatExcel(cell.value, xf.numFmtId, xf.format);
}

function applyXf(td: HTMLElement, xf: ExcelXf): void {
  td.style.fontFamily = `"${xf.font.name}", "Calibri", sans-serif`;
  td.style.fontSize = px(ptToPx(xf.font.size || 11));
  td.style.fontWeight = xf.font.bold ? '700' : '400';
  td.style.fontStyle = xf.font.italic ? 'italic' : 'normal';
  td.style.color = xf.font.color || '#000';
  if (xf.font.underline) td.style.textDecoration = 'underline';
  if (xf.font.strike) td.style.textDecoration = 'line-through';
  const fill =
    xf.fill.pattern === 'solid'
      ? xf.fill.fg
      : xf.fill.pattern && xf.fill.pattern !== 'none'
        ? xf.fill.fg || xf.fill.bg
        : '';
  if (fill) td.style.background = fill;
  side(td, 'borderLeft', xf.border.left);
  side(td, 'borderRight', xf.border.right);
  side(td, 'borderTop', xf.border.top);
  side(td, 'borderBottom', xf.border.bottom);
  td.style.textAlign = xf.align === 'general' ? 'left' : xf.align === 'centerContinuous' ? 'center' : xf.align;
  td.style.verticalAlign = xf.valign === 'center' ? 'middle' : xf.valign;
  if (xf.wrap) td.style.whiteSpace = 'pre-wrap';
  if (xf.indent) td.style.paddingLeft = px(xf.indent * 8);
  if (xf.rotation) td.style.writingMode = xf.rotation === 255 ? 'vertical-rl' : 'horizontal-tb';
}

function side(
  td: HTMLElement,
  prop: 'borderLeft' | 'borderRight' | 'borderTop' | 'borderBottom',
  border: ExcelBorder,
): void {
  if (!border.style) return;
  const width = border.style.includes('medium') ? 2 : border.style.includes('thick') ? 3 : 1;
  const style = border.style.includes('double')
    ? 'double'
    : border.style.includes('dash') || border.style.includes('dot') || border.style === 'hair'
      ? 'dashed'
      : 'solid';
  td.style[prop] = `${width}px ${style} ${border.color || '#000'}`;
}

function columnLabel(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}
