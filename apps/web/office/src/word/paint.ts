import { emuToPx, halfPointToPx, px, twipToPx } from '../units.ts';
import { highlightColor, type Border, type ParaLook, type RunLook } from './style.ts';
import type { WordBlock, WordDoc, WordPara, WordRun, WordTable } from './read.ts';

export function paintWord(doc: WordDoc): HTMLElement {
  const root = document.createElement('div');
  root.className = 'oe-word';
  for (const section of doc.sections) {
    const pages = splitPages(section.blocks);
    for (const blocks of pages) {
      const page = document.createElement('article');
      page.className = 'oe-page';
      page.style.width = px(twipToPx(section.width));
      page.style.minHeight = px(twipToPx(section.height));
      page.style.padding = `${px(twipToPx(section.margin.top))} ${px(twipToPx(section.margin.right))} ${px(twipToPx(section.margin.bottom))} ${px(twipToPx(section.margin.left))}`;
      if (section.header.length) page.append(band(section.header, 'oe-header', section.margin.header));
      const body = document.createElement('div');
      body.className = 'oe-body';
      if (section.columns > 1) {
        body.style.columnCount = String(section.columns);
        body.style.columnGap = px(twipToPx(section.columnGap));
      }
      for (const block of blocks) body.append(paintBlock(block));
      page.append(body);
      if (section.footer.length) page.append(band(section.footer, 'oe-footer', section.margin.footer));
      root.append(page);
    }
  }
  return root;
}

function band(blocks: WordBlock[], className: string, offset: number): HTMLElement {
  const el = document.createElement('div');
  el.className = className;
  el.style.marginTop = className === 'oe-footer' ? px(twipToPx(Math.max(0, offset))) : '0';
  for (const block of blocks) el.append(paintBlock(block));
  return el;
}

function splitPages(blocks: WordBlock[]): WordBlock[][] {
  const pages: WordBlock[][] = [[]];
  for (const block of blocks) {
    if (block.kind === 'p') {
      const chunks = splitPara(block.para);
      chunks.forEach((para, index) => {
        if (index > 0) pages.push([]);
        pages[pages.length - 1].push({ kind: 'p', para });
      });
    } else {
      pages[pages.length - 1].push(block);
    }
  }
  return pages.filter((page) => page.length);
}

function splitPara(para: WordPara): WordPara[] {
  const chunks: WordPara[] = [{ ...para, runs: [] }];
  for (const run of para.runs) {
    if (run.br === 'page') {
      chunks.push({ ...para, marker: '', runs: [] });
      continue;
    }
    chunks[chunks.length - 1].runs.push(run);
  }
  return chunks;
}

function paintBlock(block: WordBlock): HTMLElement {
  return block.kind === 'table' ? paintTable(block.table) : paintPara(block.para);
}

function paintPara(para: WordPara): HTMLElement {
  const el = document.createElement('p');
  el.className = 'oe-p';
  applyPara(el, para.look);
  if (para.marker) {
    const mark = document.createElement('span');
    mark.className = 'oe-mark';
    mark.textContent = para.marker;
    el.append(mark);
  }
  for (const run of para.runs) el.append(paintRun(run));
  return el;
}

function applyPara(el: HTMLElement, look: ParaLook): void {
  el.style.textAlign = look.align;
  el.style.marginTop = px(twipToPx(look.before));
  el.style.marginBottom = px(twipToPx(look.after));
  el.style.marginLeft = px(twipToPx(look.left));
  el.style.marginRight = px(twipToPx(look.right));
  const indent = look.hanging ? -look.hanging : look.first;
  if (indent) el.style.textIndent = px(twipToPx(indent));
  if (look.line) {
    if (look.lineRule === 'exact' || look.lineRule === 'atLeast') el.style.lineHeight = px(twipToPx(look.line));
    else el.style.lineHeight = String(look.line / 240);
  }
  if (look.shade) el.style.background = look.shade;
  applyBorder(el, 'borderTop', look.borders.top);
  applyBorder(el, 'borderRight', look.borders.right);
  applyBorder(el, 'borderBottom', look.borders.bottom);
  applyBorder(el, 'borderLeft', look.borders.left);
}

function paintRun(run: WordRun): HTMLElement {
  if (run.image) {
    const img = document.createElement('img');
    img.src = run.image;
    img.alt = '';
    if (run.imageWidth) img.style.width = px(emuToPx(run.imageWidth));
    if (run.imageHeight) img.style.height = px(emuToPx(run.imageHeight));
    if (run.float) {
      img.style.position = 'absolute';
      img.style.left = px(emuToPx(run.floatX));
      img.style.top = px(emuToPx(run.floatY));
      img.style.zIndex = '1';
    }
    return img;
  }
  if (run.br === 'line') return document.createElement('br');
  const el = run.href ? document.createElement('a') : document.createElement('span');
  if (run.href && el instanceof HTMLAnchorElement) {
    el.href = run.href;
    el.target = '_blank';
    el.rel = 'noreferrer';
  }
  el.textContent = run.tab ? '\t' : run.text;
  applyRun(el, run.look, run.text);
  return el;
}

function applyRun(el: HTMLElement, look: RunLook, text: string): void {
  const cjk = /[\u3400-\u9fff]/.test(text);
  const primary = cjk ? look.ea || look.ascii : look.ascii || look.ea;
  const secondary = cjk ? look.ascii : look.ea;
  const family = [primary, secondary]
    .filter(Boolean)
    .map((name) => `"${name}"`)
    .join(', ');
  if (family) el.style.fontFamily = `${family}, sans-serif`;
  if (look.size) el.style.fontSize = px(halfPointToPx(look.size));
  el.style.fontWeight = look.bold ? '700' : '400';
  el.style.fontStyle = look.italic ? 'italic' : 'normal';
  const deco = [look.underline ? 'underline' : '', look.strike ? 'line-through' : ''].filter(Boolean).join(' ');
  if (deco) el.style.textDecoration = deco;
  if (look.underline === 'double') el.style.textDecorationStyle = 'double';
  if (look.underline === 'dotted') el.style.textDecorationStyle = 'dotted';
  if (look.underline === 'dash' || look.underline === 'dashed') el.style.textDecorationStyle = 'dashed';
  if (look.underline === 'wave') el.style.textDecorationStyle = 'wavy';
  if (look.color) el.style.color = look.color;
  const back = look.highlight ? highlightColor(look.highlight) : look.shade;
  if (back) el.style.background = back;
  if (look.vert === 'superscript') el.style.verticalAlign = 'super';
  if (look.vert === 'subscript') el.style.verticalAlign = 'sub';
  if (look.spacing) el.style.letterSpacing = px(twipToPx(look.spacing));
  if (look.caps) el.style.textTransform = 'uppercase';
  if (look.smallCaps) el.style.fontVariant = 'small-caps';
  if (runTab(el)) el.style.whiteSpace = 'pre';
}

function runTab(el: HTMLElement): boolean {
  return el.textContent === '\t';
}

function paintTable(table: WordTable): HTMLElement {
  const el = document.createElement('table');
  el.className = 'oe-table';
  if (table.width) el.style.width = px(twipToPx(table.width));
  if (table.indent) el.style.marginLeft = px(twipToPx(table.indent));
  if (table.align === 'center') el.style.marginLeft = el.style.marginRight = 'auto';
  if (table.align === 'right') el.style.marginLeft = 'auto';
  const body = document.createElement('tbody');
  const occupied: number[][] = table.rows.map(() => []);
  table.rows.forEach((row, rowIndex) => {
    const tr = document.createElement('tr');
    if (row.height) tr.style.height = px(twipToPx(row.height));
    let col = 0;
    for (const cell of row.cells) {
      while (occupied[rowIndex][col]) col += 1;
      if (cell.vMerge === 'continue') {
        col += cell.span;
        continue;
      }
      const td = document.createElement('td');
      td.colSpan = cell.span;
      let rowspan = 1;
      if (cell.vMerge === 'restart') {
        for (let next = rowIndex + 1; next < table.rows.length; next++) {
          const below = table.rows[next].cells.find((_, index) => cellIndex(table.rows[next].cells, index) === col);
          if (!below || below.vMerge !== 'continue') break;
          rowspan += 1;
        }
      }
      td.rowSpan = rowspan;
      for (let r = 0; r < rowspan; r++) {
        for (let c = 0; c < cell.span; c++) occupied[rowIndex + r][col + c] = 1;
      }
      if (cell.width) td.style.width = px(twipToPx(cell.width));
      if (cell.shade) td.style.background = cell.shade;
      td.style.verticalAlign = cell.valign === 'center' ? 'middle' : cell.valign === 'bottom' ? 'bottom' : 'top';
      applyBorder(td, 'borderTop', cell.borders.top);
      applyBorder(td, 'borderRight', cell.borders.right);
      applyBorder(td, 'borderBottom', cell.borders.bottom);
      applyBorder(td, 'borderLeft', cell.borders.left);
      for (const block of cell.paras) td.append(paintBlock(block));
      tr.append(td);
      col += cell.span;
    }
    body.append(tr);
  });
  el.append(body);
  return el;
}

function cellIndex(cells: { span: number }[], index: number): number {
  let col = 0;
  for (let i = 0; i < index; i++) col += cells[i].span;
  return col;
}

function applyBorder(
  el: HTMLElement,
  prop: 'borderTop' | 'borderRight' | 'borderBottom' | 'borderLeft',
  border: Border,
): void {
  if (!border.style || border.style === 'none') return;
  const width = Math.max(1, Math.round((border.size / 8) * (96 / 72)));
  const style =
    border.style === 'double'
      ? 'double'
      : border.style.includes('dash') || border.style.includes('dot')
        ? 'dashed'
        : 'solid';
  el.style[prop] = `${width}px ${style} ${border.color || '#000'}`;
}
