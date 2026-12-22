import { emuToPx, hundredthPtToPx, px } from '../units.ts';
import type { PptDeck, PptPara, PptShape } from './read.ts';

export function paintPpt(deck: PptDeck): HTMLElement {
  const root = document.createElement('div');
  root.className = 'oe-deck';
  const stage = document.createElement('div');
  stage.className = 'oe-slides';
  const nav = document.createElement('div');
  nav.className = 'oe-tabs';
  const show = (index: number) => {
    stage.replaceChildren(paintSlide(deck, index));
    for (const [i, button] of [...nav.children].entries()) button.classList.toggle('is-on', i === index);
  };
  deck.slides.forEach((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(index + 1);
    button.addEventListener('click', () => show(index));
    nav.append(button);
  });
  root.append(stage, nav);
  if (deck.slides.length) show(0);
  return root;
}

function paintSlide(deck: PptDeck, index: number): HTMLElement {
  const slide = deck.slides[index];
  const el = document.createElement('div');
  el.className = 'oe-slide';
  el.style.width = px(emuToPx(deck.width));
  el.style.height = px(emuToPx(deck.height));
  el.style.background = slide.background || '#fff';
  if (slide.backgroundImage) {
    el.style.backgroundImage = `url(${slide.backgroundImage})`;
    el.style.backgroundSize = '100% 100%';
    el.style.backgroundRepeat = 'no-repeat';
  }
  for (const shape of slide.shapes) paintShape(el, shape);
  return el;
}

function paintShape(parent: HTMLElement, shape: PptShape): void {
  if (shape.children.length) {
    for (const child of shape.children) paintShape(parent, child);
    return;
  }
  const el = document.createElement('div');
  el.className = 'oe-shape';
  el.style.left = px(emuToPx(shape.box.x));
  el.style.top = px(emuToPx(shape.box.y));
  el.style.width = px(emuToPx(shape.box.w));
  el.style.height = px(emuToPx(shape.box.h));
  const rotate = shape.box.rot ? shape.box.rot / 60000 : 0;
  const flip = `${shape.box.flipH ? 'scaleX(-1)' : ''} ${shape.box.flipV ? 'scaleY(-1)' : ''}`.trim();
  if (rotate || flip) el.style.transform = `rotate(${rotate}deg) ${flip}`.trim();
  if (shape.gradient) el.style.background = shape.gradient;
  else if (shape.fill) el.style.background = shape.fill;
  if (shape.line && shape.lineWidth) el.style.border = `${Math.max(1, emuToPx(shape.lineWidth))}px solid ${shape.line}`;
  if (shape.geom === 'ellipse') el.style.borderRadius = '50%';
  if (shape.geom === 'roundRect') el.style.borderRadius = '12px';
  if (shape.image) {
    const img = document.createElement('img');
    img.src = shape.image;
    img.alt = '';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'fill';
    el.append(img);
  }
  if (shape.table) el.append(paintTable(shape));
  if (shape.paras.length) {
    const body = document.createElement('div');
    body.className = 'oe-tx';
    body.style.justifyContent = shape.anchor === 'ctr' ? 'center' : shape.anchor === 'b' ? 'flex-end' : 'flex-start';
    for (const para of shape.paras) body.append(paintPara(para));
    el.append(body);
  }
  parent.append(el);
}

function paintPara(para: PptPara): HTMLElement {
  const el = document.createElement('p');
  el.style.textAlign = para.align;
  el.style.marginTop = para.before ? px((para.before / 100) * (96 / 72)) : '0';
  el.style.marginBottom = para.after ? px((para.after / 100) * (96 / 72)) : '0';
  if (para.line > 0 && para.line < 10) el.style.lineHeight = String(para.line);
  else if (para.line >= 10) el.style.lineHeight = px(para.line * (96 / 72));
  if (para.left) el.style.paddingLeft = px(emuToPx(para.left));
  if (para.indent) el.style.textIndent = px(emuToPx(para.indent));
  if (para.bullet) {
    const mark = document.createElement('span');
    mark.className = 'oe-mark';
    mark.textContent = para.bullet;
    el.append(mark);
  }
  for (const run of para.runs) {
    if (run.text === '\n') {
      el.append(document.createElement('br'));
      continue;
    }
    const span = document.createElement('span');
    span.textContent = run.text;
    const cjk = /[\u3400-\u9fff]/.test(run.text);
    const primary = cjk ? run.ea || run.latin : run.latin || run.ea;
    if (primary) span.style.fontFamily = `"${primary}", sans-serif`;
    span.style.fontSize = px(hundredthPtToPx(run.size || 1800));
    span.style.fontWeight = run.bold ? '700' : '400';
    span.style.fontStyle = run.italic ? 'italic' : 'normal';
    span.style.color = run.color;
    const deco = [run.underline ? 'underline' : '', run.strike ? 'line-through' : ''].filter(Boolean).join(' ');
    if (deco) span.style.textDecoration = deco;
    el.append(span);
  }
  return el;
}

function paintTable(shape: PptShape): HTMLElement {
  const table = document.createElement('table');
  table.className = 'oe-ptable';
  const model = shape.table;
  if (!model) return table;
  if (model.cols.length) {
    const group = document.createElement('colgroup');
    for (const width of model.cols) {
      const col = document.createElement('col');
      if (width) col.style.width = px(emuToPx(width));
      group.append(col);
    }
    table.append(group);
  }
  for (const row of model.rows) {
    const tr = document.createElement('tr');
    if (row.height) tr.style.height = px(emuToPx(row.height));
    for (const cell of row.cells) {
      const td = document.createElement('td');
      td.colSpan = cell.span;
      if (cell.fill) td.style.background = cell.fill;
      for (const para of cell.paras) td.append(paintPara(para));
      tr.append(td);
    }
    table.append(tr);
  }
  return table;
}
