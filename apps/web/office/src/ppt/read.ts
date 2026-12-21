import { colorFrom, readClrMap, readTheme, type Theme } from '../theme.ts';
import { attr, child, children, dirOf, first, num, parseXml, readRels, relId, relsPath, type Rel } from '../xml.ts';
import { zipText, type Zip } from '../zip.ts';

export type PptRun = {
  text: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  color: string;
  latin: string;
  ea: string;
};

export type PptPara = {
  align: string;
  before: number;
  after: number;
  line: number;
  left: number;
  indent: number;
  bullet: string;
  runs: PptRun[];
};

export type PptBox = { x: number; y: number; w: number; h: number; rot: number; flipH: boolean; flipV: boolean };

export type PptShape = {
  box: PptBox;
  geom: string;
  fill: string;
  gradient: string;
  line: string;
  lineWidth: number;
  image: string;
  anchor: string;
  paras: PptPara[];
  table: PptTable | null;
  children: PptShape[];
};

export type PptTable = {
  cols: number[];
  rows: { height: number; cells: { paras: PptPara[]; fill: string; span: number }[] }[];
};

export type PptSlide = { background: string; backgroundImage: string; shapes: PptShape[] };
export type PptDeck = { width: number; height: number; slides: PptSlide[]; theme: Theme };

type Ctx = {
  zip: Zip;
  theme: Theme;
  map: Record<string, string>;
  rels: Map<string, Rel>;
};

export function readPpt(zip: Zip): PptDeck {
  const xml = zipText(zip, 'ppt/presentation.xml');
  if (!xml) throw new Error('不是有效的 PPT 文档');
  const theme = readTheme(zipText(zip, 'ppt/theme/theme1.xml'));
  const root = parseXml(xml).documentElement;
  const size = child(root, 'sldSz');
  const width = num(size, 'cx', 12192000);
  const height = num(size, 'cy', 6858000);
  const rels = readRels(zipText(zip, 'ppt/_rels/presentation.xml.rels'), 'ppt');
  const slides: PptSlide[] = [];
  for (const id of children(child(root, 'sldIdLst'), 'sldId')) {
    const rel = rels.get(relId(id));
    if (!rel) continue;
    slides.push(readSlide(zip, theme, rel.target));
  }
  return { width, height, slides, theme };
}

function readSlide(zip: Zip, theme: Theme, path: string): PptSlide {
  const xml = zipText(zip, path);
  const root = parseXml(xml).documentElement;
  const rels = readRels(zipText(zip, relsPath(path)), dirOf(path));
  const layoutPath = [...rels.values()].find((rel) => rel.type.includes('slideLayout'))?.target ?? '';
  const layout = layoutPath ? parseXml(zipText(zip, layoutPath)).documentElement : null;
  const layoutRels = layoutPath
    ? readRels(zipText(zip, relsPath(layoutPath)), dirOf(layoutPath))
    : new Map<string, Rel>();
  const masterPath = [...layoutRels.values()].find((rel) => rel.type.includes('slideMaster'))?.target ?? '';
  const master = masterPath ? parseXml(zipText(zip, masterPath)).documentElement : null;
  const masterRels = masterPath
    ? readRels(zipText(zip, relsPath(masterPath)), dirOf(masterPath))
    : new Map<string, Rel>();
  const map = readClrMap(child(master, 'clrMap'));
  const ctx: Ctx = { zip, theme, map, rels };
  const layoutCtx: Ctx = { zip, theme, map, rels: layoutRels };
  const masterCtx: Ctx = { zip, theme, map, rels: masterRels };
  const background =
    backgroundOf(child(root, 'cSld'), ctx) ||
    backgroundOf(child(layout, 'cSld'), layoutCtx) ||
    backgroundOf(child(master, 'cSld'), masterCtx) ||
    '#ffffff';
  const backgroundImage =
    backgroundImageOf(child(root, 'cSld'), ctx) ||
    backgroundImageOf(child(layout, 'cSld'), layoutCtx) ||
    backgroundImageOf(child(master, 'cSld'), masterCtx);
  const shapes: PptShape[] = [];
  const showMaster = attr(root, 'showMasterSp') !== '0';
  if (showMaster && master) collectDecor(child(child(master, 'cSld'), 'spTree'), masterCtx, shapes);
  if (showMaster && layout) collectDecor(child(child(layout, 'cSld'), 'spTree'), layoutCtx, shapes);
  const tree = child(child(root, 'cSld'), 'spTree');
  if (tree) collect(tree, ctx, layout, shapes);
  return { background, backgroundImage, shapes };
}

function backgroundOf(cSld: Element | null, ctx: Ctx): string {
  const bg = child(cSld, 'bg');
  if (!bg) return '';
  const pr = child(bg, 'bgPr');
  const solid = colorFrom(child(pr, 'solidFill'), ctx.theme, ctx.map);
  if (solid) return solid;
  const ref = child(bg, 'bgRef');
  if (ref) return colorFrom(ref, ctx.theme, ctx.map) || '#ffffff';
  return '';
}

function backgroundImageOf(cSld: Element | null, ctx: Ctx): string {
  const blip = first(child(child(cSld, 'bg'), 'bgPr'), 'blip');
  return blipUrl(blip, ctx);
}

function collect(tree: Element, ctx: Ctx, layout: Element | null, out: PptShape[]): void {
  for (const node of tree.children) {
    if (node.localName === 'sp' || node.localName === 'cxnSp') out.push(readShape(node, ctx, layout));
    else if (node.localName === 'pic') out.push(readPic(node, ctx));
    else if (node.localName === 'graphicFrame') out.push(readFrame(node, ctx));
    else if (node.localName === 'grpSp') out.push(readGroup(node, ctx, layout));
  }
}

function collectDecor(tree: Element | null, ctx: Ctx, out: PptShape[]): void {
  if (!tree) return;
  for (const node of tree.children) {
    if (node.localName === 'sp' || node.localName === 'cxnSp') {
      if (child(child(child(node, 'nvSpPr'), 'nvPr'), 'ph')) continue;
      out.push(readShape(node, ctx, null));
    } else if (node.localName === 'pic') out.push(readPic(node, ctx));
    else if (node.localName === 'graphicFrame') out.push(readFrame(node, ctx));
    else if (node.localName === 'grpSp') {
      const group = readGroup(node, ctx, null);
      group.children = group.children.filter((shape) => shape.box.w > 0 || shape.image || shape.paras.length);
      out.push(group);
    }
  }
}

function readShape(node: Element, ctx: Ctx, layout: Element | null): PptShape {
  const spPr = child(node, 'spPr');
  const ph = child(child(child(node, 'nvSpPr'), 'nvPr'), 'ph');
  const layoutShape = ph ? findPlaceholder(layout, attr(ph, 'type'), attr(ph, 'idx')) : null;
  const box = readBox(child(spPr, 'xfrm') ?? child(child(layoutShape, 'spPr'), 'xfrm'));
  const style = child(node, 'style');
  const fill = colorFrom(child(spPr, 'solidFill'), ctx.theme, ctx.map) || fillRef(style, ctx);
  const gradient = gradientOf(child(spPr, 'gradFill'), ctx);
  const ln = child(spPr, 'ln');
  const line = colorFrom(child(ln, 'solidFill'), ctx.theme, ctx.map) || lineRef(style, ctx);
  const shape: PptShape = {
    box,
    geom: attr(child(spPr, 'prstGeom'), 'prst') || 'rect',
    fill: child(spPr, 'noFill') ? '' : fill,
    gradient,
    line: child(ln, 'noFill') ? '' : line,
    lineWidth: num(ln, 'w', line ? 12700 : 0),
    image: '',
    anchor: attr(child(child(node, 'txBody'), 'bodyPr'), 'anchor') || 't',
    paras: readBody(child(node, 'txBody'), ctx, style),
    table: null,
    children: [],
  };
  return shape;
}

function readPic(node: Element, ctx: Ctx): PptShape {
  const spPr = child(node, 'spPr');
  const image = blipUrl(first(node, 'blip'), ctx);
  return {
    box: readBox(child(spPr, 'xfrm')),
    geom: 'rect',
    fill: '',
    gradient: '',
    line: '',
    lineWidth: 0,
    image,
    anchor: 't',
    paras: [],
    table: null,
    children: [],
  };
}

function readFrame(node: Element, ctx: Ctx): PptShape {
  const xfrm = child(node, 'xfrm');
  const tbl = first(node, 'tbl');
  const table = tbl ? readTable(tbl, ctx) : null;
  return {
    box: readBox(xfrm),
    geom: 'rect',
    fill: '',
    gradient: '',
    line: '',
    lineWidth: 0,
    image: '',
    anchor: 't',
    paras: [],
    table,
    children: [],
  };
}

function readGroup(node: Element, ctx: Ctx, layout: Element | null): PptShape {
  const xfrm = child(child(node, 'grpSpPr'), 'xfrm');
  const box = readBox(xfrm);
  const chOff = child(xfrm, 'chOff');
  const chExt = child(xfrm, 'chExt');
  const childrenShapes: PptShape[] = [];
  collect(node, ctx, layout, childrenShapes);
  const sx = num(chExt, 'cx') ? box.w / num(chExt, 'cx') : 1;
  const sy = num(chExt, 'cy') ? box.h / num(chExt, 'cy') : 1;
  for (const shape of childrenShapes) {
    shape.box.x = box.x + (shape.box.x - num(chOff, 'x')) * sx;
    shape.box.y = box.y + (shape.box.y - num(chOff, 'y')) * sy;
    shape.box.w *= sx;
    shape.box.h *= sy;
  }
  return {
    box,
    geom: 'rect',
    fill: '',
    gradient: '',
    line: '',
    lineWidth: 0,
    image: '',
    anchor: 't',
    paras: [],
    table: null,
    children: childrenShapes,
  };
}

function readTable(tbl: Element, ctx: Ctx): PptTable {
  const cols = children(child(tbl, 'tblGrid'), 'gridCol').map((col) => num(col, 'w'));
  const rows: PptTable['rows'] = [];
  for (const tr of children(tbl, 'tr')) {
    const cells: PptTable['rows'][number]['cells'] = [];
    for (const tc of children(tr, 'tc')) {
      if (attr(tc, 'hMerge') === '1' || attr(tc, 'vMerge') === '1') continue;
      cells.push({
        paras: readBody(child(tc, 'txBody'), ctx, null),
        fill: colorFrom(child(child(tc, 'tcPr'), 'solidFill'), ctx.theme, ctx.map),
        span: Math.max(1, num(tc, 'gridSpan', 1)),
      });
    }
    rows.push({ height: num(tr, 'h'), cells });
  }
  return { cols, rows };
}

function readBody(body: Element | null, ctx: Ctx, style: Element | null): PptPara[] {
  if (!body) return [];
  const fontRef = attr(child(style, 'fontRef'), 'idx');
  const paras: PptPara[] = [];
  let index = 1;
  for (const p of children(body, 'p')) {
    const pPr = child(p, 'pPr');
    const def = child(pPr, 'defRPr');
    const bullet = bulletOf(pPr, index);
    if (bullet) index += 1;
    else index = 1;
    const runs: PptRun[] = [];
    for (const node of p.children) {
      if (node.localName === 'br' || node.localName.endsWith(':br')) {
        runs.push(emptyRun());
        continue;
      }
      if (
        node.localName !== 'r' &&
        node.localName !== 'fld' &&
        !node.localName.endsWith(':r') &&
        !node.localName.endsWith(':fld')
      )
        continue;
      const rPr = child(node, 'rPr') ?? def;
      runs.push({
        text: child(node, 't')?.textContent ?? '',
        size: num(rPr, 'sz', num(def, 'sz', 1800)),
        bold: attr(rPr, 'b') === '1' || attr(def, 'b') === '1',
        italic: attr(rPr, 'i') === '1' || attr(def, 'i') === '1',
        underline: Boolean(attr(rPr, 'u') && attr(rPr, 'u') !== 'none'),
        strike: attr(rPr, 'strike') === 'sngStrike' || attr(rPr, 'strike') === 'dblStrike',
        color:
          colorFrom(child(rPr, 'solidFill'), ctx.theme, ctx.map) ||
          colorFrom(child(def, 'solidFill'), ctx.theme, ctx.map) ||
          '#000000',
        latin:
          attr(child(rPr, 'latin'), 'typeface') || (fontRef === 'major' ? ctx.theme.majorLatin : ctx.theme.minorLatin),
        ea: attr(child(rPr, 'ea'), 'typeface') || (fontRef === 'major' ? ctx.theme.majorEa : ctx.theme.minorEa),
      });
    }
    paras.push({
      align: alignOf(attr(pPr, 'algn')),
      before: spacing(child(pPr, 'spcBef')),
      after: spacing(child(pPr, 'spcAft')),
      line: lineOf(child(pPr, 'lnSpc')),
      left: num(pPr, 'marL'),
      indent: num(pPr, 'indent'),
      bullet,
      runs,
    });
  }
  return paras;
}

function emptyRun(): PptRun {
  return {
    text: '\n',
    size: 1800,
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    color: '#000',
    latin: '',
    ea: '',
  };
}

function bulletOf(pPr: Element | null, index: number): string {
  if (!pPr || child(pPr, 'buNone')) return '';
  const ch = attr(child(pPr, 'buChar'), 'char');
  if (ch) return ch;
  const auto = attr(child(pPr, 'buAutoNum'), 'type');
  if (!auto) return '';
  if (auto.includes('AlphaLc')) return `${String.fromCharCode(96 + ((index - 1) % 26) + 1)}.`;
  if (auto.includes('AlphaUc')) return `${String.fromCharCode(64 + ((index - 1) % 26) + 1)}.`;
  return `${index}.`;
}

function spacing(el: Element | null): number {
  if (!el) return 0;
  const pts = child(el, 'spcPts');
  if (pts) return num(pts, 'val');
  return 0;
}

function lineOf(el: Element | null): number {
  if (!el) return 0;
  const pct = child(el, 'spcPct');
  if (pct) return num(pct, 'val') / 100000;
  const pts = child(el, 'spcPts');
  if (pts) return num(pts, 'val') / 100;
  return 0;
}

function alignOf(value: string): string {
  if (value === 'ctr') return 'center';
  if (value === 'r') return 'right';
  if (value === 'just') return 'justify';
  return 'left';
}

function readBox(xfrm: Element | null): PptBox {
  const off = child(xfrm, 'off');
  const ext = child(xfrm, 'ext');
  return {
    x: num(off, 'x'),
    y: num(off, 'y'),
    w: num(ext, 'cx'),
    h: num(ext, 'cy'),
    rot: num(xfrm, 'rot'),
    flipH: attr(xfrm, 'flipH') === '1',
    flipV: attr(xfrm, 'flipV') === '1',
  };
}

function findPlaceholder(layout: Element | null, type: string, idx: string): Element | null {
  if (!layout) return null;
  const tree = child(child(layout, 'cSld'), 'spTree');
  if (!tree) return null;
  for (const sp of children(tree, 'sp')) {
    const ph = child(child(child(sp, 'nvSpPr'), 'nvPr'), 'ph');
    if (!ph) continue;
    if (
      (idx && attr(ph, 'idx') === idx) ||
      (!idx && attr(ph, 'type') === type) ||
      (type && attr(ph, 'type') === type && attr(ph, 'idx') === idx)
    ) {
      return sp;
    }
  }
  return null;
}

function blipUrl(blip: Element | null, ctx: Ctx): string {
  const rel = ctx.rels.get(attr(blip, 'embed'));
  if (!rel) return '';
  const bytes = ctx.zip.get(rel.target);
  if (!bytes) return '';
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const type = rel.target.endsWith('.png')
    ? 'image/png'
    : rel.target.endsWith('.gif')
      ? 'image/gif'
      : rel.target.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
  return URL.createObjectURL(new Blob([copy], { type }));
}

function fillRef(style: Element | null, ctx: Ctx): string {
  const ref = child(style, 'fillRef');
  if (!ref || attr(ref, 'idx') === '0') return '';
  return colorFrom(ref, ctx.theme, ctx.map);
}

function lineRef(style: Element | null, ctx: Ctx): string {
  const ref = child(style, 'lnRef');
  if (!ref || attr(ref, 'idx') === '0') return '';
  return colorFrom(ref, ctx.theme, ctx.map);
}

function gradientOf(el: Element | null, ctx: Ctx): string {
  if (!el) return '';
  const stops = children(child(el, 'gsLst'), 'gs').map((gs) => {
    const color = colorFrom(gs, ctx.theme, ctx.map);
    return `${color} ${Math.round(num(gs, 'pos') / 1000)}%`;
  });
  if (stops.length < 2) return stops[0]?.split(' ')[0] ?? '';
  const angle = num(child(el, 'lin'), 'ang') / 60000;
  return `linear-gradient(${angle + 90}deg, ${stops.join(', ')})`;
}
