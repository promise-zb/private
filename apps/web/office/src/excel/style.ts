import { excelColor, readTheme, type Theme } from '../theme.ts';
import { attr, child, children, num, parseXml } from '../xml.ts';

export type ExcelFont = {
  name: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  color: string;
};

export type ExcelFill = { pattern: string; fg: string; bg: string };
export type ExcelBorder = { style: string; color: string };
export type ExcelBorders = { left: ExcelBorder; right: ExcelBorder; top: ExcelBorder; bottom: ExcelBorder };

export type ExcelXf = {
  font: ExcelFont;
  fill: ExcelFill;
  border: ExcelBorders;
  numFmtId: number;
  format: string;
  align: string;
  valign: string;
  wrap: boolean;
  indent: number;
  shrink: boolean;
  rotation: number;
};

export type ExcelStyles = {
  theme: Theme;
  formats: Map<number, string>;
  xfs: ExcelXf[];
};

const NONE: ExcelBorder = { style: '', color: '' };

export function readExcelStyles(stylesXml: string, themeXml: string): ExcelStyles {
  const theme = readTheme(themeXml);
  const formats = new Map<number, string>();
  const fonts: ExcelFont[] = [];
  const fills: ExcelFill[] = [];
  const borders: ExcelBorders[] = [];
  const xfs: ExcelXf[] = [];
  if (!stylesXml) return { theme, formats, xfs: [fallbackXf()] };
  const root = parseXml(stylesXml).documentElement;
  for (const node of children(child(root, 'numFmts'), 'numFmt')) {
    formats.set(num(node, 'numFmtId'), attr(node, 'formatCode'));
  }
  for (const node of children(child(root, 'fonts'), 'font')) fonts.push(readFont(node, theme));
  for (const node of children(child(root, 'fills'), 'fill')) fills.push(readFill(node, theme));
  for (const node of children(child(root, 'borders'), 'border')) borders.push(readBorders(node, theme));
  for (const node of children(child(root, 'cellXfs'), 'xf')) {
    const font = fonts[num(node, 'fontId')] ?? fonts[0] ?? fallbackXf().font;
    const fill = fills[num(node, 'fillId')] ?? fills[0] ?? fallbackXf().fill;
    const border = borders[num(node, 'borderId')] ?? borders[0] ?? fallbackXf().border;
    const numFmtId = num(node, 'numFmtId');
    const alignment = child(node, 'alignment');
    xfs.push({
      font,
      fill,
      border,
      numFmtId,
      format: formats.get(numFmtId) ?? '',
      align: attr(alignment, 'horizontal') || 'general',
      valign: attr(alignment, 'vertical') || 'bottom',
      wrap: attr(alignment, 'wrapText') === '1',
      indent: num(alignment, 'indent'),
      shrink: attr(alignment, 'shrinkToFit') === '1',
      rotation: num(alignment, 'textRotation'),
    });
  }
  if (!xfs.length) xfs.push(fallbackXf());
  return { theme, formats, xfs };
}

function readFont(node: Element, theme: Theme): ExcelFont {
  return {
    name: attr(child(node, 'name'), 'val') || 'Calibri',
    size: Number(attr(child(node, 'sz'), 'val') || '11'),
    bold: Boolean(child(node, 'b')),
    italic: Boolean(child(node, 'i')),
    underline: Boolean(child(node, 'u')),
    strike: Boolean(child(node, 'strike')),
    color: excelColor(child(node, 'color'), theme) || '#000000',
  };
}

function readFill(node: Element, theme: Theme): ExcelFill {
  const pattern = child(node, 'patternFill');
  const gradient = child(node, 'gradientFill');
  if (gradient) {
    const stop = child(children(gradient, 'stop')[0] ?? null, 'color');
    return { pattern: 'solid', fg: excelColor(stop, theme), bg: '' };
  }
  return {
    pattern: attr(pattern, 'patternType') || 'none',
    fg: excelColor(child(pattern, 'fgColor'), theme),
    bg: excelColor(child(pattern, 'bgColor'), theme),
  };
}

function readBorders(node: Element, theme: Theme): ExcelBorders {
  return {
    left: readBorder(child(node, 'left'), theme),
    right: readBorder(child(node, 'right'), theme),
    top: readBorder(child(node, 'top'), theme),
    bottom: readBorder(child(node, 'bottom'), theme),
  };
}

function readBorder(node: Element | null, theme: Theme): ExcelBorder {
  if (!node) return { ...NONE };
  return { style: attr(node, 'style'), color: excelColor(child(node, 'color'), theme) || '#000000' };
}

function fallbackXf(): ExcelXf {
  return {
    font: { name: 'Calibri', size: 11, bold: false, italic: false, underline: false, strike: false, color: '#000000' },
    fill: { pattern: 'none', fg: '', bg: '' },
    border: { left: { ...NONE }, right: { ...NONE }, top: { ...NONE }, bottom: { ...NONE } },
    numFmtId: 0,
    format: '',
    align: 'general',
    valign: 'bottom',
    wrap: false,
    indent: 0,
    shrink: false,
    rotation: 0,
  };
}
