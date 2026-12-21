import { attr, child, parseXml } from './xml.ts';

export type Theme = {
  colors: Record<string, string>;
  minorLatin: string;
  minorEa: string;
  majorLatin: string;
  majorEa: string;
};

const ALIAS: Record<string, string> = {
  dark1: 'dk1',
  light1: 'lt1',
  dark2: 'dk2',
  light2: 'lt2',
  hyperlink: 'hlink',
  followedHyperlink: 'folHlink',
  bg1: 'lt1',
  tx1: 'dk1',
  bg2: 'lt2',
  tx2: 'dk2',
};

export function emptyTheme(): Theme {
  return {
    colors: {
      dk1: '#000000',
      lt1: '#ffffff',
      dk2: '#1f497d',
      lt2: '#eeece1',
      accent1: '#4f81bd',
      accent2: '#c0504d',
      accent3: '#9bbb59',
      accent4: '#8064a2',
      accent5: '#4bacc6',
      accent6: '#f79646',
      hlink: '#0000ff',
      folHlink: '#800080',
    },
    minorLatin: 'Calibri',
    minorEa: '宋体',
    majorLatin: 'Calibri Light',
    majorEa: '宋体',
  };
}

export function readTheme(xml: string): Theme {
  const theme = emptyTheme();
  if (!xml) return theme;
  const root = parseXml(xml).documentElement;
  const scheme = child(child(root, 'themeElements'), 'clrScheme');
  if (scheme) {
    for (const node of scheme.children) {
      const srgb = child(node, 'srgbClr');
      const sys = child(node, 'sysClr');
      const hex = attr(srgb, 'val') || attr(sys, 'lastClr');
      if (hex) theme.colors[node.localName] = normalizeHex(hex);
    }
  }
  const fonts = child(child(root, 'themeElements'), 'fontScheme');
  const minor = child(fonts, 'minorFont');
  const major = child(fonts, 'majorFont');
  theme.minorLatin = typeface(minor, 'latin') || theme.minorLatin;
  theme.minorEa = typeface(minor, 'ea') || theme.minorEa;
  theme.majorLatin = typeface(major, 'latin') || theme.majorLatin;
  theme.majorEa = typeface(major, 'ea') || theme.majorEa;
  return theme;
}

function typeface(parent: Element | null, name: string): string {
  return attr(child(parent, name), 'typeface');
}

export function themeFont(theme: Theme, token: string): string {
  if (!token) return '';
  if (token.startsWith('major'))
    return token.includes('EastAsia') || token.endsWith('Ea') ? theme.majorEa : theme.majorLatin;
  if (token.startsWith('minor'))
    return token.includes('EastAsia') || token.endsWith('Ea') ? theme.minorEa : theme.minorLatin;
  return '';
}

export function schemeColor(theme: Theme, name: string, map?: Record<string, string>): string {
  const mapped = map?.[name] ?? name;
  const key = ALIAS[mapped] ?? mapped;
  return theme.colors[key] ?? theme.colors[mapped] ?? '#000000';
}

export function normalizeHex(value: string): string {
  const hex = value.replace('#', '').toUpperCase();
  if (hex.length === 8) return `#${hex.slice(2)}`;
  if (hex.length === 6) return `#${hex}`;
  if (hex.length === 3) return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
  return '#000000';
}

export function rgbOf(hex: string): [number, number, number] {
  const value = normalizeHex(hex).slice(1);
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

export function hexOf(r: number, g: number, b: number): string {
  const part = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** Word 的 themeTint / themeShade 是两位十六进制。 */
export function wordTint(hex: string, tint: string, shade: string): string {
  let [r, g, b] = rgbOf(hex);
  if (shade) {
    const s = parseInt(shade, 16) / 255;
    r *= s;
    g *= s;
    b *= s;
  }
  if (tint) {
    const t = parseInt(tint, 16) / 255;
    r = r * t + 255 * (1 - t);
    g = g * t + 255 * (1 - t);
    b = b * t + 255 * (1 - t);
  }
  return hexOf(r, g, b);
}

/** Excel 的 tint 是 -1 到 1。 */
export function excelTint(hex: string, tint: number): string {
  const [r, g, b] = rgbOf(hex);
  if (!tint) return normalizeHex(hex);
  if (tint < 0) {
    const k = 1 + tint;
    return hexOf(r * k, g * k, b * k);
  }
  return hexOf(r * (1 - tint) + 255 * tint, g * (1 - tint) + 255 * tint, b * (1 - tint) + 255 * tint);
}

export function applyMods(hex: string, node: Element | null): string {
  if (!node) return normalizeHex(hex);
  let [r, g, b] = rgbOf(hex);
  for (const mod of node.children) {
    const val = Number(attr(mod, 'val') || '0') / 100000;
    if (mod.localName === 'lumMod') {
      r *= val;
      g *= val;
      b *= val;
    } else if (mod.localName === 'lumOff') {
      r += 255 * val;
      g += 255 * val;
      b += 255 * val;
    } else if (mod.localName === 'shade') {
      r *= val;
      g *= val;
      b *= val;
    } else if (mod.localName === 'tint') {
      r = r * val + 255 * (1 - val);
      g = g * val + 255 * (1 - val);
      b = b * val + 255 * (1 - val);
    } else if (mod.localName === 'alpha') {
      // 透明度留给调用方，这里只改颜色
    }
  }
  return hexOf(r, g, b);
}

export function colorFrom(node: Element | null, theme: Theme, map?: Record<string, string>): string {
  if (!node) return '';
  const srgb = child(node, 'srgbClr') ?? (node.localName === 'srgbClr' ? node : null);
  if (srgb) return applyMods(normalizeHex(attr(srgb, 'val')), srgb);
  const scheme = child(node, 'schemeClr') ?? (node.localName === 'schemeClr' ? node : null);
  if (scheme) return applyMods(schemeColor(theme, attr(scheme, 'val'), map), scheme);
  const sys = child(node, 'sysClr') ?? (node.localName === 'sysClr' ? node : null);
  if (sys) return applyMods(normalizeHex(attr(sys, 'lastClr') || '000000'), sys);
  const prst = child(node, 'prstClr');
  if (prst) return presetColor(attr(prst, 'val'));
  return '';
}

export function wordColor(el: Element | null, theme: Theme): string {
  if (!el) return '';
  const themeName = attr(el, 'themeColor');
  if (themeName) return wordTint(schemeColor(theme, themeName), attr(el, 'themeTint'), attr(el, 'themeShade'));
  const val = attr(el, 'val');
  if (!val || val === 'auto') return '';
  return normalizeHex(val);
}

export function excelColor(el: Element | null, theme: Theme): string {
  if (!el) return '';
  const rgb = attr(el, 'rgb');
  if (rgb) return normalizeHex(rgb);
  const themeIndex = attr(el, 'theme');
  if (themeIndex) {
    const keys = [
      'dk1',
      'lt1',
      'dk2',
      'lt2',
      'accent1',
      'accent2',
      'accent3',
      'accent4',
      'accent5',
      'accent6',
      'hlink',
      'folHlink',
    ];
    const base = theme.colors[keys[Number(themeIndex)] ?? ''] ?? '#000000';
    const tint = Number(attr(el, 'tint') || '0');
    return excelTint(base, tint);
  }
  const indexed = attr(el, 'indexed');
  if (indexed) return INDEXED[Number(indexed)] ?? '#000000';
  return '';
}

const INDEXED = [
  '#000000',
  '#ffffff',
  '#ff0000',
  '#00ff00',
  '#0000ff',
  '#ffff00',
  '#ff00ff',
  '#00ffff',
  '#000000',
  '#ffffff',
  '#ff0000',
  '#00ff00',
  '#0000ff',
  '#ffff00',
  '#ff00ff',
  '#00ffff',
  '#800000',
  '#008000',
  '#000080',
  '#808000',
  '#800080',
  '#008080',
  '#c0c0c0',
  '#808080',
  '#9999ff',
  '#993366',
  '#ffffcc',
  '#ccffff',
  '#660066',
  '#ff8080',
  '#0066cc',
  '#ccccff',
  '#000080',
  '#ff00ff',
  '#ffff00',
  '#00ffff',
  '#800080',
  '#800000',
  '#008080',
  '#0000ff',
  '#00ccff',
  '#ccffff',
  '#ccffcc',
  '#ffff99',
  '#99ccff',
  '#ff99cc',
  '#cc99ff',
  '#ffcc99',
  '#3366ff',
  '#33cccc',
  '#99cc00',
  '#ffcc00',
  '#ff9900',
  '#ff6600',
  '#666699',
  '#969696',
  '#003366',
  '#339966',
  '#003300',
  '#333300',
  '#993300',
  '#993366',
  '#333399',
  '#333333',
];

function presetColor(name: string): string {
  const map: Record<string, string> = {
    black: '#000000',
    white: '#ffffff',
    red: '#ff0000',
    green: '#008000',
    blue: '#0000ff',
    yellow: '#ffff00',
    gray: '#808080',
    grey: '#808080',
  };
  return map[name] ?? '#000000';
}

export function readClrMap(el: Element | null): Record<string, string> {
  const map: Record<string, string> = {};
  if (!el) return map;
  for (const item of el.attributes) map[item.localName] = item.value;
  return map;
}
