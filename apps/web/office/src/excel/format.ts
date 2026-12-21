const BUILTIN: Record<number, string> = {
  1: '0',
  2: '0.00',
  3: '#,##0',
  4: '#,##0.00',
  9: '0%',
  10: '0.00%',
  11: '0.00E+00',
  12: '#,##0',
  13: '#,##0',
  14: 'm/d/yyyy',
  15: 'd-mmm-yy',
  16: 'd-mmm',
  17: 'mmm-yy',
  18: 'h:mm AM/PM',
  19: 'h:mm:ss AM/PM',
  20: 'h:mm',
  21: 'h:mm:ss',
  22: 'm/d/yyyy h:mm',
  37: '#,##0_);(#,##0)',
  38: '#,##0_);[Red](#,##0)',
  39: '#,##0.00_);(#,##0.00)',
  40: '#,##0.00_);[Red](#,##0.00)',
  45: 'mm:ss',
  46: '[h]:mm:ss',
  47: 'mm:ss.0',
  48: '##0.0E+0',
  49: '@',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatExcel(value: number | string | boolean, numFmtId: number, custom: string): string {
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'string') return value;
  const code = custom || BUILTIN[numFmtId] || 'General';
  if (!code || code === 'General') return general(value);
  const sections = splitSections(code);
  const section = pickSection(sections, value);
  if (section === undefined) return '';
  const color = section.match(/^\[(Red|Green|Blue|Yellow|Black|White)\]/i)?.[1];
  const body = section.replace(/^\[[^\]]+\]/g, '').replace(/^\[[^\]]+\]/, '');
  const text = paintFormat(body, value);
  return color ? `${text}` : text;
}

export function formatColor(value: number | string | boolean, numFmtId: number, custom: string): string {
  if (typeof value !== 'number') return '';
  const code = custom || BUILTIN[numFmtId] || '';
  const sections = splitSections(code);
  const section = pickSection(sections, value) ?? '';
  const color = section.match(/^\[(Red|Green|Blue|Yellow|Black|White)\]/i)?.[1];
  if (!color) return '';
  return color.toLowerCase() === 'red' ? '#ff0000' : color.toLowerCase();
}

function general(value: number): string {
  if (!Number.isFinite(value)) return '';
  const abs = Math.abs(value);
  if (abs !== 0 && (abs >= 1e11 || abs < 1e-9)) return value.toExponential(5).replace(/\.?0+e/, 'e');
  const text = String(Math.round(value * 1e10) / 1e10);
  return text;
}

function splitSections(code: string): string[] {
  const out: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch === '"') quoted = !quoted;
    if (ch === ';' && !quoted) {
      out.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  out.push(current);
  return out;
}

function pickSection(sections: string[], value: number): string | undefined {
  if (sections.length === 1) return sections[0];
  if (sections.length === 2) return value < 0 ? sections[1] : sections[0];
  if (value > 0) return sections[0];
  if (value < 0) return sections[1];
  return sections[2];
}

function paintFormat(format: string, value: number): string {
  if (isDate(format)) return paintDate(format, value);
  let pattern = format;
  let negative = false;
  if (pattern.includes('E+') || pattern.includes('E-') || pattern.includes('e+') || pattern.includes('e-')) {
    return scientific(pattern, value);
  }
  let number = value;
  if (pattern.includes('%')) {
    number *= 100;
    pattern = pattern.replaceAll('%', '"%"');
  }
  const commaScale = (pattern.split('.').at(0) ?? pattern).match(/,+$/)?.[0].length ?? 0;
  if (commaScale) number /= 1000 ** commaScale;
  pattern = pattern.replace(/,+$/g, '');
  if (number < 0) negative = true;
  const abs = Math.abs(number);
  const [intPat, fracPat = ''] = stripLiterals(pattern);
  const grouped = intPat.includes(',');
  const intDigits = (intPat.match(/0/g) ?? []).length;
  const fracDigits = (fracPat.match(/[0#?]/g) ?? []).length;
  let text = abs.toFixed(fracDigits);
  if (!fracDigits) text = String(Math.round(abs));
  let [int, frac = ''] = text.split('.');
  int = int.padStart(intDigits, '0');
  if (grouped) int = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const numeric = fracPat ? `${int}.${frac}` : int;
  return restore(format, numeric, negative);
}

function stripLiterals(format: string): [string, string] {
  const cleaned = format
    .replace(/"[^"]*"/g, '')
    .replace(/\\./g, '')
    .replace(/\[[^\]]+\]/g, '');
  const [int = '', frac = ''] = cleaned.split('.');
  return [int, frac];
}

function restore(format: string, numeric: string, negative: boolean): string {
  let out = '';
  let used = false;
  for (let i = 0; i < format.length; i++) {
    const ch = format[i];
    if (ch === '"') {
      const end = format.indexOf('"', i + 1);
      out += end < 0 ? '' : format.slice(i + 1, end);
      i = end < 0 ? format.length : end;
      continue;
    }
    if (ch === '\\') {
      out += format[i + 1] ?? '';
      i += 1;
      continue;
    }
    if (ch === '[') {
      const end = format.indexOf(']', i);
      i = end < 0 ? format.length : end;
      continue;
    }
    if (ch === '_' || ch === '*') {
      i += 1;
      continue;
    }
    if ('0#?,.'.includes(ch)) {
      if (!used) {
        out += negative ? `-${numeric}` : numeric;
        used = true;
      }
      continue;
    }
    if (ch === '%') {
      out += '%';
      continue;
    }
  }
  return used ? out : numeric;
}

function scientific(format: string, value: number): string {
  const frac = (format.split(/[eE]/)[0].split('.')[1] ?? '').replace(/[^0#?]/g, '').length;
  return value.toExponential(frac).replace('e', format.includes('E') ? 'E' : 'e');
}

function isDate(format: string): boolean {
  const bare = format.replace(/"[^"]*"/g, '').replace(/\[[^\]]+\]/g, '');
  return /[ydhs]/i.test(bare) || /AM\/PM|A\/P/i.test(bare);
}

function paintDate(format: string, serial: number): string {
  const date = excelDate(serial);
  let out = '';
  for (let i = 0; i < format.length; i++) {
    const ch = format[i];
    if (ch === '"') {
      const end = format.indexOf('"', i + 1);
      out += end < 0 ? '' : format.slice(i + 1, end);
      i = end < 0 ? format.length : end;
      continue;
    }
    if (ch === '\\') {
      out += format[i + 1] ?? '';
      i += 1;
      continue;
    }
    if (ch === '[') {
      const end = format.indexOf(']', i);
      const token = format.slice(i + 1, end < 0 ? format.length : end);
      if (token.toLowerCase() === 'h') out += String(Math.floor(serial * 24));
      else if (token.toLowerCase() === 'm') out += String(Math.floor(serial * 24 * 60));
      else if (token.toLowerCase() === 's') out += String(Math.floor(serial * 24 * 3600));
      i = end < 0 ? format.length : end;
      continue;
    }
    const token = take(format, i, ch);
    i += token.length - 1;
    out += dateToken(token, date, format, i);
  }
  return out;
}

function take(format: string, index: number, ch: string): string {
  let end = index;
  while (format[end] === ch) end += 1;
  return format.slice(index, end);
}

function dateToken(token: string, date: Date, format: string, index: number): string {
  const lower = token.toLowerCase();
  if (lower[0] === 'y') {
    const year = date.getFullYear();
    return token.length >= 3 ? String(year) : String(year).slice(-2);
  }
  if (lower[0] === 'd') {
    const day = date.getDate();
    if (token.length >= 3) {
      const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const name = names[date.getDay()];
      return token.length === 3 ? name.slice(0, 3) : name;
    }
    return token.length === 2 ? String(day).padStart(2, '0') : String(day);
  }
  if (lower[0] === 'h') {
    const hours = date.getHours();
    const am = /AM\/PM|A\/P/i.test(format);
    const shown = am ? hours % 12 || 12 : hours;
    return token.length >= 2 ? String(shown).padStart(2, '0') : String(shown);
  }
  if (lower[0] === 's') {
    return token.length >= 2 ? String(date.getSeconds()).padStart(2, '0') : String(date.getSeconds());
  }
  if (lower[0] === 'm') {
    const prev = format.slice(0, index).replace(/"[^"]*"/g, '');
    const next = format.slice(index + token.length).replace(/"[^"]*"/g, '');
    const minute = /h[^md]*$/i.test(prev) || /^[^md]*s/i.test(next);
    if (minute) return token.length >= 2 ? String(date.getMinutes()).padStart(2, '0') : String(date.getMinutes());
    const month = date.getMonth();
    if (token.length === 1) return String(month + 1);
    if (token.length === 2) return String(month + 1).padStart(2, '0');
    if (token.length === 3) return MONTHS[month];
    return [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ][month];
  }
  if (/^AM\/PM$/i.test(token)) return date.getHours() < 12 ? 'AM' : 'PM';
  if (/^A\/P$/i.test(token)) return date.getHours() < 12 ? 'A' : 'P';
  return token;
}

function excelDate(serial: number): Date {
  const whole = Math.floor(serial);
  const fraction = serial - whole;
  const utc = Date.UTC(1899, 11, 30) + whole * 86400000 + Math.round(fraction * 86400000);
  return new Date(utc + new Date().getTimezoneOffset() * 60000);
}
