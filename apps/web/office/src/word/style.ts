import { normalizeHex, themeFont, wordColor, wordTint, schemeColor, type Theme } from '../theme.ts';
import { attr, child, children, flag, num, parseXml } from '../xml.ts';

export type Border = { style: string; size: number; color: string };
export type Borders = { top: Border; right: Border; bottom: Border; left: Border };

export type RunLook = {
  ascii: string;
  ea: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: string;
  strike: boolean;
  color: string;
  highlight: string;
  shade: string;
  vert: string;
  spacing: number;
  caps: boolean;
  smallCaps: boolean;
  vanish: boolean;
};

export type ParaLook = {
  align: string;
  before: number;
  after: number;
  line: number;
  lineRule: string;
  left: number;
  right: number;
  first: number;
  hanging: number;
  shade: string;
  borders: Borders;
  pageBreakBefore: boolean;
  numId: string;
  ilvl: number;
  run: RunLook;
};

export type Level = {
  start: number;
  format: string;
  text: string;
  left: number;
  hanging: number;
  font: string;
};

export type StyleBook = {
  para: (styleId: string) => ParaLook;
  run: (styleId: string) => RunLook;
  level: (numId: string, ilvl: number) => Level | null;
  defaults: ParaLook;
};

const NONE: Border = { style: 'none', size: 0, color: '' };

export function emptyBorders(): Borders {
  return { top: { ...NONE }, right: { ...NONE }, bottom: { ...NONE }, left: { ...NONE } };
}

export function emptyRun(): RunLook {
  return {
    ascii: '',
    ea: '',
    size: 0,
    bold: false,
    italic: false,
    underline: '',
    strike: false,
    color: '',
    highlight: '',
    shade: '',
    vert: '',
    spacing: 0,
    caps: false,
    smallCaps: false,
    vanish: false,
  };
}

export function emptyPara(): ParaLook {
  return {
    align: 'left',
    before: 0,
    after: 0,
    line: 0,
    lineRule: 'auto',
    left: 0,
    right: 0,
    first: 0,
    hanging: 0,
    shade: '',
    borders: emptyBorders(),
    pageBreakBefore: false,
    numId: '',
    ilvl: 0,
    run: emptyRun(),
  };
}

type RawStyle = {
  id: string;
  type: string;
  basedOn: string;
  pPr: Element | null;
  rPr: Element | null;
};

export function readStyles(xml: string, theme: Theme): StyleBook {
  const defaults = emptyPara();
  defaults.run.size = 21;
  defaults.run.ascii = theme.minorLatin;
  defaults.run.ea = theme.minorEa;
  const styles = new Map<string, RawStyle>();
  if (xml) {
    const root = parseXml(xml).documentElement;
    const docDefaults = child(root, 'docDefaults');
    applyRun(defaults.run, child(child(docDefaults, 'rPrDefault'), 'rPr'), theme);
    applyPara(defaults, child(child(docDefaults, 'pPrDefault'), 'pPr'), theme);
    for (const node of children(root, 'style')) {
      const id = attr(node, 'styleId');
      if (!id) continue;
      styles.set(id, {
        id,
        type: attr(node, 'type'),
        basedOn: attr(child(node, 'basedOn'), 'val'),
        pPr: child(node, 'pPr'),
        rPr: child(node, 'rPr'),
      });
    }
  }
  const numbering = { nums: new Map<string, string>(), abstracts: new Map<string, Map<number, Level>>() };

  const resolvePara = (styleId: string): ParaLook => {
    const look = clonePara(defaults);
    const chain = styleChain(styles, styleId || 'Normal');
    for (const style of chain) {
      applyPara(look, style.pPr, theme);
      applyRun(look.run, style.rPr, theme);
    }
    return look;
  };

  return {
    defaults,
    para: resolvePara,
    run: (styleId) => {
      const look = emptyRun();
      for (const style of styleChain(styles, styleId)) applyRun(look, style.rPr, theme);
      return look;
    },
    level: (numId, ilvl) => {
      const abs = numbering.nums.get(numId);
      if (!abs) return null;
      return numbering.abstracts.get(abs)?.get(ilvl) ?? null;
    },
    attachNumbering(numberingXml: string) {
      readNumbering(numberingXml, numbering);
    },
  } as StyleBook & { attachNumbering: (xml: string) => void };
}

export function attachNumbering(book: StyleBook, xml: string): void {
  const extra = book as StyleBook & { attachNumbering?: (xml: string) => void };
  extra.attachNumbering?.(xml);
}

function styleChain(styles: Map<string, RawStyle>, id: string): RawStyle[] {
  const chain: RawStyle[] = [];
  const seen = new Set<string>();
  let current = id;
  while (current && !seen.has(current)) {
    seen.add(current);
    const style = styles.get(current);
    if (!style) break;
    chain.push(style);
    current = style.basedOn;
  }
  return chain.reverse();
}

export function applyPara(look: ParaLook, pPr: Element | null, theme: Theme): void {
  if (!pPr) return;
  const jc = attr(child(pPr, 'jc'), 'val');
  if (jc) look.align = alignOf(jc);
  const spacing = child(pPr, 'spacing');
  if (spacing) {
    if (attr(spacing, 'before')) look.before = num(spacing, 'before');
    if (attr(spacing, 'after')) look.after = num(spacing, 'after');
    if (attr(spacing, 'line')) look.line = num(spacing, 'line');
    if (attr(spacing, 'lineRule')) look.lineRule = attr(spacing, 'lineRule');
  }
  const ind = child(pPr, 'ind');
  if (ind) {
    if (attr(ind, 'left') || attr(ind, 'start')) look.left = num(ind, 'left', num(ind, 'start'));
    if (attr(ind, 'right') || attr(ind, 'end')) look.right = num(ind, 'right', num(ind, 'end'));
    if (attr(ind, 'firstLine')) look.first = num(ind, 'firstLine');
    if (attr(ind, 'hanging')) look.hanging = num(ind, 'hanging');
  }
  const shd = child(pPr, 'shd');
  if (shd) look.shade = fillOf(shd, theme);
  const borders = child(pPr, 'pBdr');
  if (borders) look.borders = readBorders(borders, theme);
  const pageBreak = flag(pPr, 'pageBreakBefore');
  if (pageBreak !== undefined) look.pageBreakBefore = pageBreak;
  const numPr = child(pPr, 'numPr');
  if (numPr) {
    const numId = attr(child(numPr, 'numId'), 'val');
    if (numId) look.numId = numId;
    if (attr(child(numPr, 'ilvl'), 'val')) look.ilvl = num(child(numPr, 'ilvl'), 'val');
  }
  applyRun(look.run, child(pPr, 'rPr'), theme);
}

export function applyRun(look: RunLook, rPr: Element | null, theme: Theme): void {
  if (!rPr) return;
  const fonts = child(rPr, 'rFonts');
  if (fonts) {
    const ascii =
      attr(fonts, 'ascii') ||
      attr(fonts, 'hAnsi') ||
      themeFont(theme, attr(fonts, 'asciiTheme') || attr(fonts, 'hAnsiTheme'));
    const ea = attr(fonts, 'eastAsia') || themeFont(theme, attr(fonts, 'eastAsiaTheme'));
    if (ascii) look.ascii = ascii;
    if (ea) look.ea = ea;
  }
  const size = attr(child(rPr, 'sz'), 'val') || attr(child(rPr, 'szCs'), 'val');
  if (size) look.size = Number(size);
  const bold = flag(rPr, 'b') ?? flag(rPr, 'bCs');
  if (bold !== undefined) look.bold = bold;
  const italic = flag(rPr, 'i') ?? flag(rPr, 'iCs');
  if (italic !== undefined) look.italic = italic;
  const underline = child(rPr, 'u');
  if (underline) {
    const val = attr(underline, 'val') || 'single';
    look.underline = val === 'none' ? '' : val;
  }
  const strike = flag(rPr, 'strike');
  if (strike !== undefined) look.strike = strike;
  if (flag(rPr, 'dstrike')) look.strike = true;
  const color = wordColor(child(rPr, 'color'), theme);
  if (color) look.color = color;
  const highlight = attr(child(rPr, 'highlight'), 'val');
  if (highlight) look.highlight = highlight === 'none' ? '' : highlight;
  const shd = child(rPr, 'shd');
  if (shd) look.shade = fillOf(shd, theme);
  const vert = attr(child(rPr, 'vertAlign'), 'val');
  if (vert) look.vert = vert;
  if (attr(child(rPr, 'spacing'), 'val')) look.spacing = num(child(rPr, 'spacing'), 'val');
  const caps = flag(rPr, 'caps');
  if (caps !== undefined) look.caps = caps;
  const small = flag(rPr, 'smallCaps');
  if (small !== undefined) look.smallCaps = small;
  const vanish = flag(rPr, 'vanish');
  if (vanish !== undefined) look.vanish = vanish;
}

export function readBorders(el: Element, theme: Theme): Borders {
  return {
    top: readBorder(child(el, 'top'), theme),
    right: readBorder(child(el, 'right'), theme),
    bottom: readBorder(child(el, 'bottom'), theme),
    left: readBorder(child(el, 'left'), theme),
  };
}

export function readBorder(el: Element | null, theme: Theme): Border {
  if (!el) return { ...NONE };
  const style = attr(el, 'val') || 'single';
  if (style === 'nil' || style === 'none') return { ...NONE };
  return { style, size: num(el, 'sz', 4), color: borderColor(el, theme) };
}

function borderColor(el: Element, theme: Theme): string {
  const themeName = attr(el, 'themeColor');
  if (themeName) return wordTint(schemeColor(theme, themeName), attr(el, 'themeTint'), attr(el, 'themeShade'));
  const color = attr(el, 'color');
  if (!color || color === 'auto') return '#000000';
  return normalizeHex(color);
}

export function fillOf(el: Element, theme: Theme): string {
  const fill = attr(el, 'fill');
  if (fill && fill !== 'auto') return wordColor(el, theme) || `#${fill.replace('#', '')}`;
  return wordColor(el, theme);
}

export function clonePara(look: ParaLook): ParaLook {
  return {
    ...look,
    borders: {
      top: { ...look.borders.top },
      right: { ...look.borders.right },
      bottom: { ...look.borders.bottom },
      left: { ...look.borders.left },
    },
    run: { ...look.run },
  };
}

export function cloneRun(look: RunLook): RunLook {
  return { ...look };
}

function alignOf(value: string): string {
  if (value === 'center') return 'center';
  if (value === 'right' || value === 'end') return 'right';
  if (value === 'both' || value === 'distribute') return 'justify';
  return 'left';
}

function readNumbering(
  xml: string,
  store: { nums: Map<string, string>; abstracts: Map<string, Map<number, Level>> },
): void {
  if (!xml) return;
  const root = parseXml(xml).documentElement;
  for (const abs of children(root, 'abstractNum')) {
    const id = attr(abs, 'abstractNumId');
    const levels = new Map<number, Level>();
    for (const lvl of children(abs, 'lvl')) {
      const ilvl = num(lvl, 'ilvl');
      const pPr = child(lvl, 'pPr');
      const ind = child(pPr, 'ind');
      levels.set(ilvl, {
        start: num(child(lvl, 'start'), 'val', 1),
        format: attr(child(lvl, 'numFmt'), 'val') || 'decimal',
        text: attr(child(lvl, 'lvlText'), 'val') || `%${ilvl + 1}.`,
        left: num(ind, 'left', num(ind, 'start')),
        hanging: num(ind, 'hanging'),
        font: attr(child(child(lvl, 'rPr'), 'rFonts'), 'ascii'),
      });
    }
    store.abstracts.set(id, levels);
  }
  for (const numNode of children(root, 'num')) {
    store.nums.set(attr(numNode, 'numId'), attr(child(numNode, 'abstractNumId'), 'val'));
  }
}

const HIGHLIGHT: Record<string, string> = {
  yellow: '#ffff00',
  green: '#00ff00',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  blue: '#0000ff',
  red: '#ff0000',
  darkBlue: '#000080',
  darkCyan: '#008080',
  darkGreen: '#008000',
  darkMagenta: '#800080',
  darkRed: '#800000',
  darkYellow: '#808000',
  darkGray: '#808080',
  lightGray: '#c0c0c0',
  black: '#000000',
  white: '#ffffff',
};

export function highlightColor(name: string): string {
  return HIGHLIGHT[name] ?? '';
}

export function formatNumber(value: number, format: string): string {
  if (format === 'bullet') return '';
  if (format === 'lowerLetter') return letter(value, false);
  if (format === 'upperLetter') return letter(value, true);
  if (format === 'lowerRoman') return roman(value).toLowerCase();
  if (format === 'upperRoman') return roman(value);
  if (format === 'chineseCounting' || format === 'chineseCountingThousand' || format === 'ideographTraditional') {
    return chinese(value);
  }
  if (format === 'decimalEnclosedCircle' || format === 'decimalEnclosedCircleChinese') return circled(value);
  return String(value);
}

function letter(value: number, upper: boolean): string {
  let n = Math.max(1, value);
  let out = '';
  while (n > 0) {
    n -= 1;
    out = String.fromCharCode((upper ? 65 : 97) + (n % 26)) + out;
    n = Math.floor(n / 26);
  }
  return out;
}

function roman(value: number): string {
  const pairs: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, value);
  let out = '';
  for (const [unit, glyph] of pairs) {
    while (n >= unit) {
      out += glyph;
      n -= unit;
    }
  }
  return out;
}

function chinese(value: number): string {
  const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (value <= 10) return value === 10 ? '十' : (digits[value] ?? String(value));
  if (value < 20) return `十${digits[value - 10]}`;
  if (value < 100) {
    const ten = Math.floor(value / 10);
    const one = value % 10;
    return `${digits[ten]}十${one ? digits[one] : ''}`;
  }
  return String(value);
}

function circled(value: number): string {
  if (value >= 1 && value <= 20) return String.fromCharCode(0x2460 + value - 1);
  return String(value);
}

export function bulletChar(text: string): string {
  const code = text.charCodeAt(0);
  if (code === 0xf0b7 || text === '') return '•';
  if (code === 0xf06e || text === '') return '■';
  if (code === 0xf0a7) return '▪';
  if (text === 'o' || code === 0xf06f) return '○';
  return text || '•';
}
