import { strFromU8 as e, unzipSync as t } from 'fflate';
//#region src/units.ts
var n = 96;
function r(e) {
  return (e / 1440) * n;
}
function i(e) {
  return (e / 914400) * n;
}
function a(e) {
  return (e * n) / 72;
}
function o(e) {
  return a(e / 2);
}
function s(e) {
  return a(e / 100);
}
function c(e) {
  return `${Math.round(e * 100) / 100}px`;
}
//#endregion
//#region src/excel/format.ts
var l = {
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
  },
  u = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function d(e, t, n) {
  if (typeof e == 'boolean') return e ? 'TRUE' : 'FALSE';
  if (typeof e == 'string') return e;
  let r = n || l[t] || 'General';
  if (!r || r === 'General') return p(e);
  let i = h(m(r), e);
  if (i === void 0) return '';
  let a = i.match(/^\[(Red|Green|Blue|Yellow|Black|White)\]/i)?.[1],
    o = ee(i.replace(/^\[[^\]]+\]/g, '').replace(/^\[[^\]]+\]/, ''), e);
  return a ? `${o}` : o;
}
function f(e, t, n) {
  if (typeof e != 'number') return '';
  let r = (h(m(n || l[t] || ''), e) ?? '').match(/^\[(Red|Green|Blue|Yellow|Black|White)\]/i)?.[1];
  return r ? (r.toLowerCase() === 'red' ? '#ff0000' : r.toLowerCase()) : '';
}
function p(e) {
  if (!Number.isFinite(e)) return '';
  let t = Math.abs(e);
  return t !== 0 && (t >= 1e11 || t < 1e-9)
    ? e.toExponential(5).replace(/\.?0+e/, 'e')
    : String(Math.round(e * 1e10) / 1e10);
}
function m(e) {
  let t = [],
    n = '',
    r = !1;
  for (let i = 0; i < e.length; i++) {
    let a = e[i];
    if ((a === '"' && (r = !r), a === ';' && !r)) {
      (t.push(n), (n = ''));
      continue;
    }
    n += a;
  }
  return (t.push(n), t);
}
function h(e, t) {
  return e.length === 1 ? e[0] : e.length === 2 ? (t < 0 ? e[1] : e[0]) : t > 0 ? e[0] : t < 0 ? e[1] : e[2];
}
function ee(e, t) {
  if (te(e)) return ne(e, t);
  let n = e,
    r = !1;
  if (n.includes('E+') || n.includes('E-') || n.includes('e+') || n.includes('e-')) return v(n, t);
  let i = t;
  n.includes('%') && ((i *= 100), (n = n.replaceAll('%', '"%"')));
  let a = (n.split('.').at(0) ?? n).match(/,+$/)?.[0].length ?? 0;
  (a && (i /= 1e3 ** a), (n = n.replace(/,+$/g, '')), i < 0 && (r = !0));
  let o = Math.abs(i),
    [s, c = ''] = g(n),
    l = s.includes(','),
    u = (s.match(/0/g) ?? []).length,
    d = (c.match(/[0#?]/g) ?? []).length,
    f = o.toFixed(d);
  d || (f = String(Math.round(o)));
  let [p, m = ''] = f.split('.');
  return ((p = p.padStart(u, '0')), l && (p = p.replace(/\B(?=(\d{3})+(?!\d))/g, ',')), _(e, c ? `${p}.${m}` : p, r));
}
function g(e) {
  let [t = '', n = ''] = e
    .replace(/"[^"]*"/g, '')
    .replace(/\\./g, '')
    .replace(/\[[^\]]+\]/g, '')
    .split('.');
  return [t, n];
}
function _(e, t, n) {
  let r = '',
    i = !1;
  for (let a = 0; a < e.length; a++) {
    let o = e[a];
    if (o === '"') {
      let t = e.indexOf('"', a + 1);
      ((r += t < 0 ? '' : e.slice(a + 1, t)), (a = t < 0 ? e.length : t));
      continue;
    }
    if (o === '\\') {
      ((r += e[a + 1] ?? ''), (a += 1));
      continue;
    }
    if (o === '[') {
      let t = e.indexOf(']', a);
      a = t < 0 ? e.length : t;
      continue;
    }
    if (o === '_' || o === '*') {
      a += 1;
      continue;
    }
    if ('0#?,.'.includes(o)) {
      i ||= ((r += n ? `-${t}` : t), !0);
      continue;
    }
    if (o === '%') {
      r += '%';
      continue;
    }
  }
  return i ? r : t;
}
function v(e, t) {
  let n = (e.split(/[eE]/)[0].split('.')[1] ?? '').replace(/[^0#?]/g, '').length;
  return t.toExponential(n).replace('e', e.includes('E') ? 'E' : 'e');
}
function te(e) {
  let t = e.replace(/"[^"]*"/g, '').replace(/\[[^\]]+\]/g, '');
  return /[ydhs]/i.test(t) || /AM\/PM|A\/P/i.test(t);
}
function ne(e, t) {
  let n = ae(t),
    r = '';
  for (let i = 0; i < e.length; i++) {
    let a = e[i];
    if (a === '"') {
      let t = e.indexOf('"', i + 1);
      ((r += t < 0 ? '' : e.slice(i + 1, t)), (i = t < 0 ? e.length : t));
      continue;
    }
    if (a === '\\') {
      ((r += e[i + 1] ?? ''), (i += 1));
      continue;
    }
    if (a === '[') {
      let n = e.indexOf(']', i),
        a = e.slice(i + 1, n < 0 ? e.length : n);
      (a.toLowerCase() === 'h'
        ? (r += String(Math.floor(t * 24)))
        : a.toLowerCase() === 'm'
          ? (r += String(Math.floor(t * 24 * 60)))
          : a.toLowerCase() === 's' && (r += String(Math.floor(t * 24 * 3600))),
        (i = n < 0 ? e.length : n));
      continue;
    }
    let o = re(e, i, a);
    ((i += o.length - 1), (r += ie(o, n, e, i)));
  }
  return r;
}
function re(e, t, n) {
  let r = t;
  for (; e[r] === n; ) r += 1;
  return e.slice(t, r);
}
function ie(e, t, n, r) {
  let i = e.toLowerCase();
  if (i[0] === 'y') {
    let n = t.getFullYear();
    return e.length >= 3 ? String(n) : String(n).slice(-2);
  }
  if (i[0] === 'd') {
    let n = t.getDate();
    if (e.length >= 3) {
      let n = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][t.getDay()];
      return e.length === 3 ? n.slice(0, 3) : n;
    }
    return e.length === 2 ? String(n).padStart(2, '0') : String(n);
  }
  if (i[0] === 'h') {
    let r = t.getHours(),
      i = /AM\/PM|A\/P/i.test(n) ? r % 12 || 12 : r;
    return e.length >= 2 ? String(i).padStart(2, '0') : String(i);
  }
  if (i[0] === 's') return e.length >= 2 ? String(t.getSeconds()).padStart(2, '0') : String(t.getSeconds());
  if (i[0] === 'm') {
    let i = n.slice(0, r).replace(/"[^"]*"/g, ''),
      a = n.slice(r + e.length).replace(/"[^"]*"/g, '');
    if (/h[^md]*$/i.test(i) || /^[^md]*s/i.test(a))
      return e.length >= 2 ? String(t.getMinutes()).padStart(2, '0') : String(t.getMinutes());
    let o = t.getMonth();
    return e.length === 1
      ? String(o + 1)
      : e.length === 2
        ? String(o + 1).padStart(2, '0')
        : e.length === 3
          ? u[o]
          : [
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
            ][o];
  }
  return /^AM\/PM$/i.test(e)
    ? t.getHours() < 12
      ? 'AM'
      : 'PM'
    : /^A\/P$/i.test(e)
      ? t.getHours() < 12
        ? 'A'
        : 'P'
      : e;
}
function ae(e) {
  let t = Math.floor(e),
    n = e - t,
    r = Date.UTC(1899, 11, 30) + t * 864e5 + Math.round(n * 864e5);
  return new Date(r + /* @__PURE__ */ new Date().getTimezoneOffset() * 6e4);
}
//#endregion
//#region src/excel/paint.ts
var y = 2e4,
  oe = 512;
function se(e) {
  let t = document.createElement('div');
  t.className = 'oe-book';
  let n = document.createElement('div');
  n.className = 'oe-tabs';
  let r = document.createElement('div');
  r.className = 'oe-grid-wrap';
  let i = e.sheets.filter((e) => e.name),
    a = (e) => {
      r.replaceChildren(ce(i[e]));
      for (let [t, r] of [...n.children].entries()) r.classList.toggle('is-on', t === e);
    };
  return (
    i.forEach((e, t) => {
      let r = document.createElement('button');
      ((r.type = 'button'), (r.textContent = e.name), r.addEventListener('click', () => a(t)), n.append(r));
    }),
    t.append(r, n),
    i.length && a(0),
    t
  );
}
function ce(e) {
  let t = document.createElement('div');
  t.className = 'oe-grid';
  let n = e.cells.filter((e) => e.row < y && e.col < oe);
  if (e.cells.length !== n.length) {
    let e = document.createElement('p');
    ((e.className = 'oe-note'), (e.textContent = `表格较大，只显示前 ${y} 行、${oe} 列。`), t.append(e));
  }
  let r = 0,
    i = 0;
  for (let e of n) ((r = Math.max(r, e.row)), (i = Math.max(i, e.col)));
  for (let t of e.merges) ((r = Math.max(r, Math.min(t.r2, y - 1))), (i = Math.max(i, Math.min(t.c2, oe - 1))));
  let o = document.createElement('table');
  o.className = 'oe-sheet';
  let s = document.createElement('colgroup'),
    l = document.createElement('col');
  ((l.style.width = '42px'), s.append(l));
  for (let t = 0; t <= i; t++) {
    let n = document.createElement('col'),
      r = e.cols.find((e) => t + 1 >= e.min && t + 1 <= e.max);
    (r?.hidden && (n.style.visibility = 'collapse'), (n.style.width = c(r ? r.width * 7 + 5 : 64)), s.append(n));
  }
  o.append(s);
  let u = document.createElement('tr');
  u.append(document.createElement('th'));
  for (let e = 0; e <= i; e++) {
    let t = document.createElement('th');
    ((t.textContent = fe(e)), u.append(t));
  }
  o.append(u);
  let d = /* @__PURE__ */ new Map();
  for (let e of n) d.set(`${e.col},${e.row}`, e);
  let f = /* @__PURE__ */ new Set(),
    p = /* @__PURE__ */ new Map();
  for (let t of e.merges) {
    p.set(`${t.c1},${t.r1}`, t);
    for (let e = t.r1; e <= t.r2; e++)
      for (let n = t.c1; n <= t.c2; n++) (e !== t.r1 || n !== t.c1) && f.add(`${n},${e}`);
  }
  for (let t = 0; t <= r; t++) {
    let n = e.rows.get(t + 1);
    if (n?.hidden) continue;
    let r = document.createElement('tr');
    (n?.height && (r.style.height = c(a(n.height))), t < e.freeze.rows && r.classList.add('is-frozen-row'));
    let s = document.createElement('th');
    ((s.textContent = String(t + 1)), r.append(s));
    for (let n = 0; n <= i; n++) {
      if (f.has(`${n},${t}`)) continue;
      let i = document.createElement('td'),
        a = p.get(`${n},${t}`);
      a && ((i.colSpan = a.c2 - a.c1 + 1), (i.rowSpan = a.r2 - a.r1 + 1));
      let o = d.get(`${n},${t}`);
      (o && ue(i, o), n < e.freeze.cols && i.classList.add('is-frozen-col'), r.append(i));
    }
    o.append(r);
  }
  return (t.append(o), le(t, e, i, r), t);
}
function le(e, t, n, r) {
  if (!t.pictures.length) return;
  e.style.position = 'relative';
  let o = (e) => {
      let n = t.cols.find((t) => e + 1 >= t.min && e + 1 <= t.max);
      return n ? n.width * 7 + 5 : 64;
    },
    s = (e) => {
      let n = t.rows.get(e + 1);
      return n?.height ? a(n.height) : 20;
    },
    l = (e, t) => {
      let n = 42;
      for (let t = 0; t < e; t++) n += o(t);
      return n + i(t);
    },
    u = (e, t) => {
      let n = 22;
      for (let t = 0; t < e && t <= r; t++) n += s(t);
      return n + i(t);
    };
  for (let i of t.pictures) {
    if (i.col > n && i.row > r) continue;
    let t = document.createElement('img');
    ((t.src = i.image), (t.alt = ''), (t.className = 'oe-sheet-pic'));
    let a = l(i.col, i.colOff),
      o = u(i.row, i.rowOff);
    ((t.style.left = c(a)),
      (t.style.top = c(o)),
      (t.style.width = c(Math.max(8, l(i.toCol, i.toColOff) - a))),
      (t.style.height = c(Math.max(8, u(i.toRow, i.toRowOff) - o))),
      e.append(t));
  }
}
function ue(e, t) {
  let n = t.xf;
  de(e, n);
  let r = f(t.value ?? '', n.numFmtId, n.format);
  if ((r && (e.style.color = r), t.rich.some((e) => e.bold || e.italic || e.color || e.size) || t.rich.length > 1)) {
    for (let n of t.rich) {
      let t = document.createElement('span');
      ((t.textContent = n.text),
        n.bold && (t.style.fontWeight = '700'),
        n.italic && (t.style.fontStyle = 'italic'),
        n.color && (t.style.color = n.color),
        n.size && (t.style.fontSize = c(a(n.size))),
        e.append(t));
    }
    return;
  }
  e.textContent = t.value === null ? '' : d(t.value, n.numFmtId, n.format);
}
function de(e, t) {
  ((e.style.fontFamily = `"${t.font.name}", "Calibri", sans-serif`),
    (e.style.fontSize = c(a(t.font.size || 11))),
    (e.style.fontWeight = t.font.bold ? '700' : '400'),
    (e.style.fontStyle = t.font.italic ? 'italic' : 'normal'),
    (e.style.color = t.font.color || '#000'),
    t.font.underline && (e.style.textDecoration = 'underline'),
    t.font.strike && (e.style.textDecoration = 'line-through'));
  let n =
    t.fill.pattern === 'solid' ? t.fill.fg : t.fill.pattern && t.fill.pattern !== 'none' ? t.fill.fg || t.fill.bg : '';
  (n && (e.style.background = n),
    b(e, 'borderLeft', t.border.left),
    b(e, 'borderRight', t.border.right),
    b(e, 'borderTop', t.border.top),
    b(e, 'borderBottom', t.border.bottom),
    (e.style.textAlign = t.align === 'general' ? 'left' : t.align === 'centerContinuous' ? 'center' : t.align),
    (e.style.verticalAlign = t.valign === 'center' ? 'middle' : t.valign),
    t.wrap && (e.style.whiteSpace = 'pre-wrap'),
    t.indent && (e.style.paddingLeft = c(t.indent * 8)),
    t.rotation && (e.style.writingMode = t.rotation === 255 ? 'vertical-rl' : 'horizontal-tb'));
}
function b(e, t, n) {
  if (!n.style) return;
  let r = n.style.includes('medium') ? 2 : n.style.includes('thick') ? 3 : 1,
    i = n.style.includes('double')
      ? 'double'
      : n.style.includes('dash') || n.style.includes('dot') || n.style === 'hair'
        ? 'dashed'
        : 'solid';
  e.style[t] = `${r}px ${i} ${n.color || '#000'}`;
}
function fe(e) {
  let t = e + 1,
    n = '';
  for (; t > 0; ) {
    let e = (t - 1) % 26;
    ((n = String.fromCharCode(65 + e) + n), (t = Math.floor((t - 1) / 26)));
  }
  return n;
}
//#endregion
//#region src/xml.ts
function x(e) {
  let t = e.replace(/(\s)r:id=/g, '$1relId=');
  return new DOMParser().parseFromString(t, 'application/xml');
}
function S(e) {
  return w(e, 'relId') || w(e, 'r:id');
}
function C(e) {
  let t = e.indexOf(':');
  return t >= 0 ? e.slice(t + 1) : e;
}
function w(e, t) {
  if (!e) return '';
  for (let n of e.attributes) if (C(n.localName) === t || C(n.name) === t) return n.value;
  return '';
}
function T(e, t) {
  if (!e) return null;
  for (let n of e.children) if (C(n.localName) === t) return n;
  return null;
}
function E(e, t) {
  return e ? [...e.children].filter((e) => C(e.localName) === t) : [];
}
function D(e, t) {
  if (!e) return null;
  if (C(e.localName) === t) return e;
  for (let n of e.children) {
    let e = D(n, t);
    if (e) return e;
  }
  return null;
}
function O(e, t, n = 0) {
  let r = w(e, t);
  if (!r) return n;
  let i = Number(r);
  return Number.isFinite(i) ? i : n;
}
function k(e, t) {
  let n = T(e, t);
  if (!n) return;
  let r = w(n, 'val');
  return r ? r !== '0' && r !== 'false' && r !== 'off' : !0;
}
function A(e) {
  let t = [];
  for (let n of e.children) {
    let e = n.localName;
    if (C(e) === 'AlternateContent') {
      let e = T(n, 'Fallback') ?? T(n, 'Choice');
      e && t.push(...A(e));
      continue;
    }
    if (e === 'sdt') {
      let e = T(n, 'sdtContent');
      e && t.push(...A(e));
      continue;
    }
    if (
      e === 'smartTag' ||
      e === 'customXml' ||
      e === 'hyperlink' ||
      e === 'ins' ||
      e === 'del' ||
      e === 'moveFrom' ||
      e === 'moveTo'
    ) {
      t.push(n);
      continue;
    }
    t.push(n);
  }
  return t;
}
function j(e, t) {
  let n = /* @__PURE__ */ new Map();
  if (!e) return n;
  let r = x(e).documentElement;
  for (let e of E(r, 'Relationship')) {
    let r = w(e, 'Id'),
      i = w(e, 'Target');
    !r ||
      !i ||
      n.set(r, {
        target: pe(t, i),
        type: w(e, 'Type'),
        mode: w(e, 'TargetMode'),
      });
  }
  return n;
}
function pe(e, t) {
  if (t.startsWith('/')) return t.slice(1);
  let n = `${e}/${t}`.split('/'),
    r = [];
  for (let e of n) !e || e === '.' || (e === '..' ? r.pop() : r.push(e));
  return r.join('/');
}
function M(e) {
  let t = e.lastIndexOf('/'),
    n = t >= 0 ? e.slice(0, t) : '',
    r = t >= 0 ? e.slice(t + 1) : e;
  return `${n ? `${n}/` : ''}_rels/${r}.rels`;
}
function N(e) {
  let t = e.lastIndexOf('/');
  return t >= 0 ? e.slice(0, t) : '';
}
//#endregion
//#region src/theme.ts
var me = {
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
function he() {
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
function ge(e) {
  let t = he();
  if (!e) return t;
  let n = x(e).documentElement,
    r = T(T(n, 'themeElements'), 'clrScheme');
  if (r)
    for (let e of r.children) {
      let n = T(e, 'srgbClr'),
        r = T(e, 'sysClr'),
        i = w(n, 'val') || w(r, 'lastClr');
      i && (t.colors[e.localName] = F(i));
    }
  let i = T(T(n, 'themeElements'), 'fontScheme'),
    a = T(i, 'minorFont'),
    o = T(i, 'majorFont');
  return (
    (t.minorLatin = P(a, 'latin') || t.minorLatin),
    (t.minorEa = P(a, 'ea') || t.minorEa),
    (t.majorLatin = P(o, 'latin') || t.majorLatin),
    (t.majorEa = P(o, 'ea') || t.majorEa),
    t
  );
}
function P(e, t) {
  return w(T(e, t), 'typeface');
}
function _e(e, t) {
  return t
    ? t.startsWith('major')
      ? t.includes('EastAsia') || t.endsWith('Ea')
        ? e.majorEa
        : e.majorLatin
      : t.startsWith('minor')
        ? t.includes('EastAsia') || t.endsWith('Ea')
          ? e.minorEa
          : e.minorLatin
        : ''
    : '';
}
function ve(e, t, n) {
  let r = n?.[t] ?? t,
    i = me[r] ?? r;
  return e.colors[i] ?? e.colors[r] ?? '#000000';
}
function F(e) {
  let t = e.replace('#', '').toUpperCase();
  return t.length === 8
    ? `#${t.slice(2)}`
    : t.length === 6
      ? `#${t}`
      : t.length === 3
        ? `#${t[0]}${t[0]}${t[1]}${t[1]}${t[2]}${t[2]}`
        : '#000000';
}
function ye(e) {
  let t = F(e).slice(1);
  return [parseInt(t.slice(0, 2), 16), parseInt(t.slice(2, 4), 16), parseInt(t.slice(4, 6), 16)];
}
function I(e, t, n) {
  let r = (e) =>
    Math.max(0, Math.min(255, Math.round(e)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${r(e)}${r(t)}${r(n)}`;
}
function be(e, t, n) {
  let [r, i, a] = ye(e);
  if (n) {
    let e = parseInt(n, 16) / 255;
    ((r *= e), (i *= e), (a *= e));
  }
  if (t) {
    let e = parseInt(t, 16) / 255;
    ((r = r * e + 255 * (1 - e)), (i = i * e + 255 * (1 - e)), (a = a * e + 255 * (1 - e)));
  }
  return I(r, i, a);
}
function xe(e, t) {
  let [n, r, i] = ye(e);
  if (!t) return F(e);
  if (t < 0) {
    let e = 1 + t;
    return I(n * e, r * e, i * e);
  }
  return I(n * (1 - t) + 255 * t, r * (1 - t) + 255 * t, i * (1 - t) + 255 * t);
}
function Se(e, t) {
  if (!t) return F(e);
  let [n, r, i] = ye(e);
  for (let e of t.children) {
    let t = Number(w(e, 'val') || '0') / 1e5;
    e.localName === 'lumMod'
      ? ((n *= t), (r *= t), (i *= t))
      : e.localName === 'lumOff'
        ? ((n += 255 * t), (r += 255 * t), (i += 255 * t))
        : e.localName === 'shade'
          ? ((n *= t), (r *= t), (i *= t))
          : e.localName === 'tint'
            ? ((n = n * t + 255 * (1 - t)), (r = r * t + 255 * (1 - t)), (i = i * t + 255 * (1 - t)))
            : e.localName;
  }
  return I(n, r, i);
}
function L(e, t, n) {
  if (!e) return '';
  let r = T(e, 'srgbClr') ?? (e.localName === 'srgbClr' ? e : null);
  if (r) return Se(F(w(r, 'val')), r);
  let i = T(e, 'schemeClr') ?? (e.localName === 'schemeClr' ? e : null);
  if (i) return Se(ve(t, w(i, 'val'), n), i);
  let a = T(e, 'sysClr') ?? (e.localName === 'sysClr' ? e : null);
  if (a) return Se(F(w(a, 'lastClr') || '000000'), a);
  let o = T(e, 'prstClr');
  return o ? we(w(o, 'val')) : '';
}
function R(e, t) {
  if (!e) return '';
  let n = w(e, 'themeColor');
  if (n) return be(ve(t, n), w(e, 'themeTint'), w(e, 'themeShade'));
  let r = w(e, 'val');
  return !r || r === 'auto' ? '' : F(r);
}
function z(e, t) {
  if (!e) return '';
  let n = w(e, 'rgb');
  if (n) return F(n);
  let r = w(e, 'theme');
  if (r)
    return xe(
      t.colors[
        [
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
        ][Number(r)] ?? ''
      ] ?? '#000000',
      Number(w(e, 'tint') || '0'),
    );
  let i = w(e, 'indexed');
  return i ? (Ce[Number(i)] ?? '#000000') : '';
}
var Ce =
  /* @__PURE__ */ '#000000.#ffffff.#ff0000.#00ff00.#0000ff.#ffff00.#ff00ff.#00ffff.#000000.#ffffff.#ff0000.#00ff00.#0000ff.#ffff00.#ff00ff.#00ffff.#800000.#008000.#000080.#808000.#800080.#008080.#c0c0c0.#808080.#9999ff.#993366.#ffffcc.#ccffff.#660066.#ff8080.#0066cc.#ccccff.#000080.#ff00ff.#ffff00.#00ffff.#800080.#800000.#008080.#0000ff.#00ccff.#ccffff.#ccffcc.#ffff99.#99ccff.#ff99cc.#cc99ff.#ffcc99.#3366ff.#33cccc.#99cc00.#ffcc00.#ff9900.#ff6600.#666699.#969696.#003366.#339966.#003300.#333300.#993300.#993366.#333399.#333333'.split(
    '.',
  );
function we(e) {
  return (
    {
      black: '#000000',
      white: '#ffffff',
      red: '#ff0000',
      green: '#008000',
      blue: '#0000ff',
      yellow: '#ffff00',
      gray: '#808080',
      grey: '#808080',
    }[e] ?? '#000000'
  );
}
function Te(e) {
  let t = {};
  if (!e) return t;
  for (let n of e.attributes) t[n.localName] = n.value;
  return t;
}
//#endregion
//#region src/zip.ts
function B(e) {
  let n = t(new Uint8Array(e)),
    r = /* @__PURE__ */ new Map();
  for (let [e, t] of Object.entries(n)) r.set(e.replaceAll('\\', '/').replace(/^\//, ''), t);
  return r;
}
function V(t, n) {
  let r = t.get(n);
  return r ? e(r) : '';
}
function H(e, t) {
  return e.has(t);
}
//#endregion
//#region src/excel/style.ts
var U = {
  style: '',
  color: '',
};
function Ee(e, t) {
  let n = ge(t),
    r = /* @__PURE__ */ new Map(),
    i = [],
    a = [],
    o = [],
    s = [];
  if (!e)
    return {
      theme: n,
      formats: r,
      xfs: [G()],
    };
  let c = x(e).documentElement;
  for (let e of E(T(c, 'numFmts'), 'numFmt')) r.set(O(e, 'numFmtId'), w(e, 'formatCode'));
  for (let e of E(T(c, 'fonts'), 'font')) i.push(De(e, n));
  for (let e of E(T(c, 'fills'), 'fill')) a.push(Oe(e, n));
  for (let e of E(T(c, 'borders'), 'border')) o.push(ke(e, n));
  for (let e of E(T(c, 'cellXfs'), 'xf')) {
    let t = i[O(e, 'fontId')] ?? i[0] ?? G().font,
      n = a[O(e, 'fillId')] ?? a[0] ?? G().fill,
      c = o[O(e, 'borderId')] ?? o[0] ?? G().border,
      l = O(e, 'numFmtId'),
      u = T(e, 'alignment');
    s.push({
      font: t,
      fill: n,
      border: c,
      numFmtId: l,
      format: r.get(l) ?? '',
      align: w(u, 'horizontal') || 'general',
      valign: w(u, 'vertical') || 'bottom',
      wrap: w(u, 'wrapText') === '1',
      indent: O(u, 'indent'),
      shrink: w(u, 'shrinkToFit') === '1',
      rotation: O(u, 'textRotation'),
    });
  }
  return (
    s.length || s.push(G()),
    {
      theme: n,
      formats: r,
      xfs: s,
    }
  );
}
function De(e, t) {
  return {
    name: w(T(e, 'name'), 'val') || 'Calibri',
    size: Number(w(T(e, 'sz'), 'val') || '11'),
    bold: !!T(e, 'b'),
    italic: !!T(e, 'i'),
    underline: !!T(e, 'u'),
    strike: !!T(e, 'strike'),
    color: z(T(e, 'color'), t) || '#000000',
  };
}
function Oe(e, t) {
  let n = T(e, 'patternFill'),
    r = T(e, 'gradientFill');
  return r
    ? {
        pattern: 'solid',
        fg: z(T(E(r, 'stop')[0] ?? null, 'color'), t),
        bg: '',
      }
    : {
        pattern: w(n, 'patternType') || 'none',
        fg: z(T(n, 'fgColor'), t),
        bg: z(T(n, 'bgColor'), t),
      };
}
function ke(e, t) {
  return {
    left: W(T(e, 'left'), t),
    right: W(T(e, 'right'), t),
    top: W(T(e, 'top'), t),
    bottom: W(T(e, 'bottom'), t),
  };
}
function W(e, t) {
  return e
    ? {
        style: w(e, 'style'),
        color: z(T(e, 'color'), t) || '#000000',
      }
    : { ...U };
}
function G() {
  return {
    font: {
      name: 'Calibri',
      size: 11,
      bold: !1,
      italic: !1,
      underline: !1,
      strike: !1,
      color: '#000000',
    },
    fill: {
      pattern: 'none',
      fg: '',
      bg: '',
    },
    border: {
      left: { ...U },
      right: { ...U },
      top: { ...U },
      bottom: { ...U },
    },
    numFmtId: 0,
    format: '',
    align: 'general',
    valign: 'bottom',
    wrap: !1,
    indent: 0,
    shrink: !1,
    rotation: 0,
  };
}
//#endregion
//#region src/excel/read.ts
function Ae(e) {
  let t = V(e, 'xl/workbook.xml');
  if (!t) throw Error('不是有效的 Excel 文档');
  let n = Ee(V(e, 'xl/styles.xml'), V(e, 'xl/theme/theme1.xml')),
    r = je(V(e, 'xl/sharedStrings.xml'), n),
    i = j(V(e, 'xl/_rels/workbook.xml.rels'), 'xl'),
    a = x(t).documentElement,
    o = [];
  for (let t of E(T(a, 'sheets'), 'sheet')) {
    let a = i.get(S(t)),
      s = a ? a.target : pe('xl', S(t)),
      c = s.startsWith('xl/') ? s : `xl/${s.replace(/^\//, '')}`,
      l = V(e, c);
    o.push(Me(e, c, w(t, 'name') || 'Sheet', l, r, n, w(t, 'state') === 'hidden'));
  }
  return {
    sheets: o.filter((e) => e.name),
    styles: n,
  };
}
function je(e, t) {
  if (!e) return [];
  let n = x(e).documentElement,
    r = [];
  for (let e of E(n, 'si')) {
    let n = E(e, 'r');
    if (!n.length) {
      r.push([
        {
          text: T(e, 't')?.textContent ?? '',
          bold: !1,
          italic: !1,
          color: '',
          size: 0,
        },
      ]);
      continue;
    }
    r.push(
      n.map((e) => {
        let n = T(e, 'rPr');
        return {
          text: T(e, 't')?.textContent ?? '',
          bold: !!T(n, 'b'),
          italic: !!T(n, 'i'),
          color: z(T(n, 'color'), t.theme),
          size: Number(w(T(n, 'sz'), 'val') || '0'),
        };
      }),
    );
  }
  return r;
}
function Me(e, t, n, r, i, a, o) {
  let s = {
    name: o ? '' : n,
    cells: [],
    cols: [],
    rows: /* @__PURE__ */ new Map(),
    merges: [],
    freeze: {
      cols: 0,
      rows: 0,
    },
    pictures: [],
    tab: '',
  };
  if (!r || o) return s;
  let c = x(r).documentElement;
  s.pictures = Ne(e, t, c);
  let l = T(T(T(c, 'sheetViews'), 'sheetView'), 'pane');
  l &&
    w(l, 'state') === 'frozen' &&
    (s.freeze = {
      cols: O(l, 'xSplit'),
      rows: O(l, 'ySplit'),
    });
  for (let e of E(T(c, 'cols'), 'col'))
    s.cols.push({
      min: O(e, 'min'),
      max: O(e, 'max'),
      width: Number(w(e, 'width') || '8.43'),
      hidden: w(e, 'hidden') === '1',
    });
  for (let e of E(T(c, 'sheetData'), 'row')) {
    let t = O(e, 'r');
    w(e, 'ht')
      ? s.rows.set(t, {
          height: Number(w(e, 'ht')),
          hidden: w(e, 'hidden') === '1',
        })
      : w(e, 'hidden') === '1' &&
        s.rows.set(t, {
          height: 0,
          hidden: !0,
        });
    let n = 0;
    for (let r of [...e.children].filter((e) => e.localName === 'c')) {
      let e = w(r, 'r'),
        o = e
          ? Pe(e)
          : {
              col: n,
              row: t - 1,
            };
      n = o.col + 1;
      let c = a.xfs[O(r, 's')] ?? a.xfs[0],
        l = w(r, 't'),
        u = T(r, 'v')?.textContent ?? T(T(r, 'is'), 't')?.textContent ?? '',
        d = null,
        f = [];
      (l === 's'
        ? ((f = i[Number(u)] ?? []), (d = f.map((e) => e.text).join('')))
        : l === 'b'
          ? (d = u === '1')
          : l === 'e'
            ? (d = u || '#VALUE!')
            : l === 'inlineStr' || l === 'str'
              ? (d = u)
              : u
                ? (d = Number.isFinite(Number(u)) ? Number(u) : u)
                : T(r, 'f') && (d = ''),
        !(d === null && !f.length) &&
          s.cells.push({
            ref: e || Fe(o.col) + (o.row + 1),
            col: o.col,
            row: o.row,
            value: d,
            xf: c,
            rich: f,
          }));
    }
  }
  for (let e of E(T(c, 'mergeCells'), 'mergeCell')) {
    let [t, n] = w(e, 'ref').split(':'),
      r = Pe(t),
      i = Pe(n || t);
    s.merges.push({
      c1: r.col,
      r1: r.row,
      c2: i.col,
      r2: i.row,
    });
  }
  return s;
}
function Ne(e, t, n) {
  let r = T(n, 'drawing');
  if (!r) return [];
  let i = j(V(e, M(t)), N(t)).get(S(r));
  if (!i) return [];
  let a = V(e, i.target);
  if (!a) return [];
  let o = j(V(e, M(i.target)), N(i.target)),
    s = [],
    c = x(a).documentElement;
  for (let t of [...c.children]) {
    let n = t.localName;
    if (n !== 'twoCellAnchor' && n !== 'oneCellAnchor' && n !== 'absoluteAnchor') continue;
    let r = D(t, 'blip'),
      i = o.get(w(r, 'embed'));
    if (!i) continue;
    let a = e.get(i.target);
    if (!a) continue;
    let c = new Uint8Array(a.byteLength);
    c.set(a);
    let l = i.target.endsWith('.png') ? 'image/png' : i.target.endsWith('.gif') ? 'image/gif' : 'image/jpeg',
      u = T(t, 'from'),
      d = T(t, 'to');
    s.push({
      image: URL.createObjectURL(new Blob([c], { type: l })),
      col: O(u, 'col'),
      row: O(u, 'row'),
      colOff: O(u, 'colOff'),
      rowOff: O(u, 'rowOff'),
      toCol: d ? O(d, 'col') : O(u, 'col') + 1,
      toRow: d ? O(d, 'row') : O(u, 'row') + 1,
      toColOff: d ? O(d, 'colOff') : 0,
      toRowOff: d ? O(d, 'rowOff') : 0,
    });
  }
  return s;
}
function Pe(e) {
  let t = /^\$?([A-Z]+)\$?(\d+)$/i.exec(e.trim());
  if (!t)
    return {
      col: 0,
      row: 0,
    };
  let n = 0;
  for (let e of t[1].toUpperCase()) n = n * 26 + (e.charCodeAt(0) - 64);
  return {
    col: n - 1,
    row: Number(t[2]) - 1,
  };
}
function Fe(e) {
  let t = e + 1,
    n = '';
  for (; t > 0; ) {
    let e = (t - 1) % 26;
    ((n = String.fromCharCode(65 + e) + n), (t = Math.floor((t - 1) / 26)));
  }
  return n;
}
//#endregion
//#region src/ppt/paint.ts
function Ie(e) {
  let t = document.createElement('div');
  t.className = 'oe-deck';
  let n = document.createElement('div');
  n.className = 'oe-slides';
  let r = document.createElement('div');
  r.className = 'oe-tabs';
  let i = (t) => {
    n.replaceChildren(Le(e, t));
    for (let [e, n] of [...r.children].entries()) n.classList.toggle('is-on', e === t);
  };
  return (
    e.slides.forEach((e, t) => {
      let n = document.createElement('button');
      ((n.type = 'button'), (n.textContent = String(t + 1)), n.addEventListener('click', () => i(t)), r.append(n));
    }),
    t.append(n, r),
    e.slides.length && i(0),
    t
  );
}
function Le(e, t) {
  let n = e.slides[t],
    r = document.createElement('div');
  ((r.className = 'oe-slide'),
    (r.style.width = c(i(e.width))),
    (r.style.height = c(i(e.height))),
    (r.style.background = n.background || '#fff'),
    n.backgroundImage &&
      ((r.style.backgroundImage = `url(${n.backgroundImage})`),
      (r.style.backgroundSize = '100% 100%'),
      (r.style.backgroundRepeat = 'no-repeat')));
  for (let e of n.shapes) Re(r, e);
  return r;
}
function Re(e, t) {
  if (t.children.length) {
    for (let n of t.children) Re(e, n);
    return;
  }
  let n = document.createElement('div');
  ((n.className = 'oe-shape'),
    (n.style.left = c(i(t.box.x))),
    (n.style.top = c(i(t.box.y))),
    (n.style.width = c(i(t.box.w))),
    (n.style.height = c(i(t.box.h))));
  let r = t.box.rot ? t.box.rot / 6e4 : 0,
    a = `${t.box.flipH ? 'scaleX(-1)' : ''} ${t.box.flipV ? 'scaleY(-1)' : ''}`.trim();
  if (
    ((r || a) && (n.style.transform = `rotate(${r}deg) ${a}`.trim()),
    t.gradient ? (n.style.background = t.gradient) : t.fill && (n.style.background = t.fill),
    t.line && t.lineWidth && (n.style.border = `${Math.max(1, i(t.lineWidth))}px solid ${t.line}`),
    t.geom === 'ellipse' && (n.style.borderRadius = '50%'),
    t.geom === 'roundRect' && (n.style.borderRadius = '12px'),
    t.image)
  ) {
    let e = document.createElement('img');
    ((e.src = t.image),
      (e.alt = ''),
      (e.style.width = '100%'),
      (e.style.height = '100%'),
      (e.style.objectFit = 'fill'),
      n.append(e));
  }
  if ((t.table && n.append(Be(t)), t.paras.length)) {
    let e = document.createElement('div');
    ((e.className = 'oe-tx'),
      (e.style.justifyContent = t.anchor === 'ctr' ? 'center' : t.anchor === 'b' ? 'flex-end' : 'flex-start'));
    for (let n of t.paras) e.append(ze(n));
    n.append(e);
  }
  e.append(n);
}
function ze(e) {
  let t = document.createElement('p');
  if (
    ((t.style.textAlign = e.align),
    (t.style.marginTop = e.before ? c((e.before / 100) * (96 / 72)) : '0'),
    (t.style.marginBottom = e.after ? c((e.after / 100) * (96 / 72)) : '0'),
    e.line > 0 && e.line < 10
      ? (t.style.lineHeight = String(e.line))
      : e.line >= 10 && (t.style.lineHeight = c(e.line * (96 / 72))),
    e.left && (t.style.paddingLeft = c(i(e.left))),
    e.indent && (t.style.textIndent = c(i(e.indent))),
    e.bullet)
  ) {
    let n = document.createElement('span');
    ((n.className = 'oe-mark'), (n.textContent = e.bullet), t.append(n));
  }
  for (let n of e.runs) {
    if (n.text === '\n') {
      t.append(document.createElement('br'));
      continue;
    }
    let e = document.createElement('span');
    e.textContent = n.text;
    let r = /[\u3400-\u9fff]/.test(n.text) ? n.ea || n.latin : n.latin || n.ea;
    (r && (e.style.fontFamily = `"${r}", sans-serif`),
      (e.style.fontSize = c(s(n.size || 1800))),
      (e.style.fontWeight = n.bold ? '700' : '400'),
      (e.style.fontStyle = n.italic ? 'italic' : 'normal'),
      (e.style.color = n.color));
    let i = [n.underline ? 'underline' : '', n.strike ? 'line-through' : ''].filter(Boolean).join(' ');
    (i && (e.style.textDecoration = i), t.append(e));
  }
  return t;
}
function Be(e) {
  let t = document.createElement('table');
  t.className = 'oe-ptable';
  let n = e.table;
  if (!n) return t;
  if (n.cols.length) {
    let e = document.createElement('colgroup');
    for (let t of n.cols) {
      let n = document.createElement('col');
      (t && (n.style.width = c(i(t))), e.append(n));
    }
    t.append(e);
  }
  for (let e of n.rows) {
    let n = document.createElement('tr');
    e.height && (n.style.height = c(i(e.height)));
    for (let t of e.cells) {
      let e = document.createElement('td');
      ((e.colSpan = t.span), t.fill && (e.style.background = t.fill));
      for (let n of t.paras) e.append(ze(n));
      n.append(e);
    }
    t.append(n);
  }
  return t;
}
//#endregion
//#region src/ppt/read.ts
function Ve(e) {
  let t = V(e, 'ppt/presentation.xml');
  if (!t) throw Error('不是有效的 PPT 文档');
  let n = ge(V(e, 'ppt/theme/theme1.xml')),
    r = x(t).documentElement,
    i = T(r, 'sldSz'),
    a = O(i, 'cx', 12192e3),
    o = O(i, 'cy', 6858e3),
    s = j(V(e, 'ppt/_rels/presentation.xml.rels'), 'ppt'),
    c = [];
  for (let t of E(T(r, 'sldIdLst'), 'sldId')) {
    let r = s.get(S(t));
    r && c.push(He(e, n, r.target));
  }
  return {
    width: a,
    height: o,
    slides: c,
    theme: n,
  };
}
function He(e, t, n) {
  let r = x(V(e, n)).documentElement,
    i = j(V(e, M(n)), N(n)),
    a = [...i.values()].find((e) => e.type.includes('slideLayout'))?.target ?? '',
    o = a ? x(V(e, a)).documentElement : null,
    s = a ? j(V(e, M(a)), N(a)) : /* @__PURE__ */ new Map(),
    c = [...s.values()].find((e) => e.type.includes('slideMaster'))?.target ?? '',
    l = c ? x(V(e, c)).documentElement : null,
    u = c ? j(V(e, M(c)), N(c)) : /* @__PURE__ */ new Map(),
    d = Te(T(l, 'clrMap')),
    f = {
      zip: e,
      theme: t,
      map: d,
      rels: i,
    },
    p = {
      zip: e,
      theme: t,
      map: d,
      rels: s,
    },
    m = {
      zip: e,
      theme: t,
      map: d,
      rels: u,
    },
    h = Ue(T(r, 'cSld'), f) || Ue(T(o, 'cSld'), p) || Ue(T(l, 'cSld'), m) || '#ffffff',
    ee = We(T(r, 'cSld'), f) || We(T(o, 'cSld'), p) || We(T(l, 'cSld'), m),
    g = [],
    _ = w(r, 'showMasterSp') !== '0';
  (_ && l && Ke(T(T(l, 'cSld'), 'spTree'), m, g), _ && o && Ke(T(T(o, 'cSld'), 'spTree'), p, g));
  let v = T(T(r, 'cSld'), 'spTree');
  return (
    v && Ge(v, f, o, g),
    {
      background: h,
      backgroundImage: ee,
      shapes: g,
    }
  );
}
function Ue(e, t) {
  let n = T(e, 'bg');
  if (!n) return '';
  let r = L(T(T(n, 'bgPr'), 'solidFill'), t.theme, t.map);
  if (r) return r;
  let i = T(n, 'bgRef');
  return i ? L(i, t.theme, t.map) || '#ffffff' : '';
}
function We(e, t) {
  return at(D(T(T(e, 'bg'), 'bgPr'), 'blip'), t);
}
function Ge(e, t, n, r) {
  for (let i of e.children)
    i.localName === 'sp' || i.localName === 'cxnSp'
      ? r.push(qe(i, t, n))
      : i.localName === 'pic'
        ? r.push(Je(i, t))
        : i.localName === 'graphicFrame'
          ? r.push(Ye(i, t))
          : i.localName === 'grpSp' && r.push(Xe(i, t, n));
}
function Ke(e, t, n) {
  if (e) {
    for (let r of e.children)
      if (r.localName === 'sp' || r.localName === 'cxnSp') {
        if (T(T(T(r, 'nvSpPr'), 'nvPr'), 'ph')) continue;
        n.push(qe(r, t, null));
      } else if (r.localName === 'pic') n.push(Je(r, t));
      else if (r.localName === 'graphicFrame') n.push(Ye(r, t));
      else if (r.localName === 'grpSp') {
        let e = Xe(r, t, null);
        ((e.children = e.children.filter((e) => e.box.w > 0 || e.image || e.paras.length)), n.push(e));
      }
  }
}
function qe(e, t, n) {
  let r = T(e, 'spPr'),
    i = T(T(T(e, 'nvSpPr'), 'nvPr'), 'ph'),
    a = i ? it(n, w(i, 'type'), w(i, 'idx')) : null,
    o = K(T(r, 'xfrm') ?? T(T(a, 'spPr'), 'xfrm')),
    s = T(e, 'style'),
    c = L(T(r, 'solidFill'), t.theme, t.map) || ot(s, t),
    l = ct(T(r, 'gradFill'), t),
    u = T(r, 'ln'),
    d = L(T(u, 'solidFill'), t.theme, t.map) || st(s, t);
  return {
    box: o,
    geom: w(T(r, 'prstGeom'), 'prst') || 'rect',
    fill: T(r, 'noFill') ? '' : c,
    gradient: l,
    line: T(u, 'noFill') ? '' : d,
    lineWidth: O(u, 'w', d ? 12700 : 0),
    image: '',
    anchor: w(T(T(e, 'txBody'), 'bodyPr'), 'anchor') || 't',
    paras: Qe(T(e, 'txBody'), t, s),
    table: null,
    children: [],
  };
}
function Je(e, t) {
  let n = T(e, 'spPr'),
    r = at(D(e, 'blip'), t);
  return {
    box: K(T(n, 'xfrm')),
    geom: 'rect',
    fill: '',
    gradient: '',
    line: '',
    lineWidth: 0,
    image: r,
    anchor: 't',
    paras: [],
    table: null,
    children: [],
  };
}
function Ye(e, t) {
  let n = T(e, 'xfrm'),
    r = D(e, 'tbl'),
    i = r ? Ze(r, t) : null;
  return {
    box: K(n),
    geom: 'rect',
    fill: '',
    gradient: '',
    line: '',
    lineWidth: 0,
    image: '',
    anchor: 't',
    paras: [],
    table: i,
    children: [],
  };
}
function Xe(e, t, n) {
  let r = T(T(e, 'grpSpPr'), 'xfrm'),
    i = K(r),
    a = T(r, 'chOff'),
    o = T(r, 'chExt'),
    s = [];
  Ge(e, t, n, s);
  let c = O(o, 'cx') ? i.w / O(o, 'cx') : 1,
    l = O(o, 'cy') ? i.h / O(o, 'cy') : 1;
  for (let e of s)
    ((e.box.x = i.x + (e.box.x - O(a, 'x')) * c),
      (e.box.y = i.y + (e.box.y - O(a, 'y')) * l),
      (e.box.w *= c),
      (e.box.h *= l));
  return {
    box: i,
    geom: 'rect',
    fill: '',
    gradient: '',
    line: '',
    lineWidth: 0,
    image: '',
    anchor: 't',
    paras: [],
    table: null,
    children: s,
  };
}
function Ze(e, t) {
  let n = E(T(e, 'tblGrid'), 'gridCol').map((e) => O(e, 'w')),
    r = [];
  for (let n of E(e, 'tr')) {
    let e = [];
    for (let r of E(n, 'tc'))
      w(r, 'hMerge') === '1' ||
        w(r, 'vMerge') === '1' ||
        e.push({
          paras: Qe(T(r, 'txBody'), t, null),
          fill: L(T(T(r, 'tcPr'), 'solidFill'), t.theme, t.map),
          span: Math.max(1, O(r, 'gridSpan', 1)),
        });
    r.push({
      height: O(n, 'h'),
      cells: e,
    });
  }
  return {
    cols: n,
    rows: r,
  };
}
function Qe(e, t, n) {
  if (!e) return [];
  let r = w(T(n, 'fontRef'), 'idx'),
    i = [],
    a = 1;
  for (let n of E(e, 'p')) {
    let e = T(n, 'pPr'),
      o = T(e, 'defRPr'),
      s = et(e, a);
    s ? (a += 1) : (a = 1);
    let c = [];
    for (let e of n.children) {
      if (e.localName === 'br' || e.localName.endsWith(':br')) {
        c.push($e());
        continue;
      }
      if (e.localName !== 'r' && e.localName !== 'fld' && !e.localName.endsWith(':r') && !e.localName.endsWith(':fld'))
        continue;
      let n = T(e, 'rPr') ?? o;
      c.push({
        text: T(e, 't')?.textContent ?? '',
        size: O(n, 'sz', O(o, 'sz', 1800)),
        bold: w(n, 'b') === '1' || w(o, 'b') === '1',
        italic: w(n, 'i') === '1' || w(o, 'i') === '1',
        underline: !!(w(n, 'u') && w(n, 'u') !== 'none'),
        strike: w(n, 'strike') === 'sngStrike' || w(n, 'strike') === 'dblStrike',
        color: L(T(n, 'solidFill'), t.theme, t.map) || L(T(o, 'solidFill'), t.theme, t.map) || '#000000',
        latin: w(T(n, 'latin'), 'typeface') || (r === 'major' ? t.theme.majorLatin : t.theme.minorLatin),
        ea: w(T(n, 'ea'), 'typeface') || (r === 'major' ? t.theme.majorEa : t.theme.minorEa),
      });
    }
    i.push({
      align: rt(w(e, 'algn')),
      before: tt(T(e, 'spcBef')),
      after: tt(T(e, 'spcAft')),
      line: nt(T(e, 'lnSpc')),
      left: O(e, 'marL'),
      indent: O(e, 'indent'),
      bullet: s,
      runs: c,
    });
  }
  return i;
}
function $e() {
  return {
    text: '\n',
    size: 1800,
    bold: !1,
    italic: !1,
    underline: !1,
    strike: !1,
    color: '#000',
    latin: '',
    ea: '',
  };
}
function et(e, t) {
  if (!e || T(e, 'buNone')) return '';
  let n = w(T(e, 'buChar'), 'char');
  if (n) return n;
  let r = w(T(e, 'buAutoNum'), 'type');
  return r
    ? r.includes('AlphaLc')
      ? `${String.fromCharCode(96 + ((t - 1) % 26) + 1)}.`
      : r.includes('AlphaUc')
        ? `${String.fromCharCode(64 + ((t - 1) % 26) + 1)}.`
        : `${t}.`
    : '';
}
function tt(e) {
  if (!e) return 0;
  let t = T(e, 'spcPts');
  return t ? O(t, 'val') : 0;
}
function nt(e) {
  if (!e) return 0;
  let t = T(e, 'spcPct');
  if (t) return O(t, 'val') / 1e5;
  let n = T(e, 'spcPts');
  return n ? O(n, 'val') / 100 : 0;
}
function rt(e) {
  return e === 'ctr' ? 'center' : e === 'r' ? 'right' : e === 'just' ? 'justify' : 'left';
}
function K(e) {
  let t = T(e, 'off'),
    n = T(e, 'ext');
  return {
    x: O(t, 'x'),
    y: O(t, 'y'),
    w: O(n, 'cx'),
    h: O(n, 'cy'),
    rot: O(e, 'rot'),
    flipH: w(e, 'flipH') === '1',
    flipV: w(e, 'flipV') === '1',
  };
}
function it(e, t, n) {
  if (!e) return null;
  let r = T(T(e, 'cSld'), 'spTree');
  if (!r) return null;
  for (let e of E(r, 'sp')) {
    let r = T(T(T(e, 'nvSpPr'), 'nvPr'), 'ph');
    if (r && ((n && w(r, 'idx') === n) || (!n && w(r, 'type') === t) || (t && w(r, 'type') === t && w(r, 'idx') === n)))
      return e;
  }
  return null;
}
function at(e, t) {
  let n = t.rels.get(w(e, 'embed'));
  if (!n) return '';
  let r = t.zip.get(n.target);
  if (!r) return '';
  let i = new Uint8Array(r.byteLength);
  i.set(r);
  let a = n.target.endsWith('.png')
    ? 'image/png'
    : n.target.endsWith('.gif')
      ? 'image/gif'
      : n.target.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
  return URL.createObjectURL(new Blob([i], { type: a }));
}
function ot(e, t) {
  let n = T(e, 'fillRef');
  return !n || w(n, 'idx') === '0' ? '' : L(n, t.theme, t.map);
}
function st(e, t) {
  let n = T(e, 'lnRef');
  return !n || w(n, 'idx') === '0' ? '' : L(n, t.theme, t.map);
}
function ct(e, t) {
  if (!e) return '';
  let n = E(T(e, 'gsLst'), 'gs').map((e) => `${L(e, t.theme, t.map)} ${Math.round(O(e, 'pos') / 1e3)}%`);
  return n.length < 2
    ? (n[0]?.split(' ')[0] ?? '')
    : `linear-gradient(${O(T(e, 'lin'), 'ang') / 6e4 + 90}deg, ${n.join(', ')})`;
}
//#endregion
//#region src/word/style.ts
var q = {
  style: 'none',
  size: 0,
  color: '',
};
function lt() {
  return {
    top: { ...q },
    right: { ...q },
    bottom: { ...q },
    left: { ...q },
  };
}
function ut() {
  return {
    ascii: '',
    ea: '',
    size: 0,
    bold: !1,
    italic: !1,
    underline: '',
    strike: !1,
    color: '',
    highlight: '',
    shade: '',
    vert: '',
    spacing: 0,
    caps: !1,
    smallCaps: !1,
    vanish: !1,
  };
}
function dt() {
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
    borders: lt(),
    pageBreakBefore: !1,
    numId: '',
    ilvl: 0,
    run: ut(),
  };
}
function ft(e, t) {
  let n = dt();
  ((n.run.size = 21), (n.run.ascii = t.minorLatin), (n.run.ea = t.minorEa));
  let r = /* @__PURE__ */ new Map();
  if (e) {
    let i = x(e).documentElement,
      a = T(i, 'docDefaults');
    (J(n.run, T(T(a, 'rPrDefault'), 'rPr'), t), ht(n, T(T(a, 'pPrDefault'), 'pPr'), t));
    for (let e of E(i, 'style')) {
      let t = w(e, 'styleId');
      t &&
        r.set(t, {
          id: t,
          type: w(e, 'type'),
          basedOn: w(T(e, 'basedOn'), 'val'),
          pPr: T(e, 'pPr'),
          rPr: T(e, 'rPr'),
        });
    }
  }
  let i = {
    nums: /* @__PURE__ */ new Map(),
    abstracts: /* @__PURE__ */ new Map(),
  };
  return {
    defaults: n,
    para: (e) => {
      let i = yt(n),
        a = mt(r, e || 'Normal');
      for (let e of a) (ht(i, e.pPr, t), J(i.run, e.rPr, t));
      return i;
    },
    run: (e) => {
      let n = ut();
      for (let i of mt(r, e)) J(n, i.rPr, t);
      return n;
    },
    level: (e, t) => {
      let n = i.nums.get(e);
      return n ? (i.abstracts.get(n)?.get(t) ?? null) : null;
    },
    attachNumbering(e) {
      St(e, i);
    },
  };
}
function pt(e, t) {
  e.attachNumbering?.(t);
}
function mt(e, t) {
  let n = [],
    r = /* @__PURE__ */ new Set(),
    i = t;
  for (; i && !r.has(i); ) {
    r.add(i);
    let t = e.get(i);
    if (!t) break;
    (n.push(t), (i = t.basedOn));
  }
  return n.reverse();
}
function ht(e, t, n) {
  if (!t) return;
  let r = w(T(t, 'jc'), 'val');
  r && (e.align = xt(r));
  let i = T(t, 'spacing');
  i &&
    (w(i, 'before') && (e.before = O(i, 'before')),
    w(i, 'after') && (e.after = O(i, 'after')),
    w(i, 'line') && (e.line = O(i, 'line')),
    w(i, 'lineRule') && (e.lineRule = w(i, 'lineRule')));
  let a = T(t, 'ind');
  a &&
    ((w(a, 'left') || w(a, 'start')) && (e.left = O(a, 'left', O(a, 'start'))),
    (w(a, 'right') || w(a, 'end')) && (e.right = O(a, 'right', O(a, 'end'))),
    w(a, 'firstLine') && (e.first = O(a, 'firstLine')),
    w(a, 'hanging') && (e.hanging = O(a, 'hanging')));
  let o = T(t, 'shd');
  o && (e.shade = vt(o, n));
  let s = T(t, 'pBdr');
  s && (e.borders = gt(s, n));
  let c = k(t, 'pageBreakBefore');
  c !== void 0 && (e.pageBreakBefore = c);
  let l = T(t, 'numPr');
  if (l) {
    let t = w(T(l, 'numId'), 'val');
    (t && (e.numId = t), w(T(l, 'ilvl'), 'val') && (e.ilvl = O(T(l, 'ilvl'), 'val')));
  }
  J(e.run, T(t, 'rPr'), n);
}
function J(e, t, n) {
  if (!t) return;
  let r = T(t, 'rFonts');
  if (r) {
    let t = w(r, 'ascii') || w(r, 'hAnsi') || _e(n, w(r, 'asciiTheme') || w(r, 'hAnsiTheme')),
      i = w(r, 'eastAsia') || _e(n, w(r, 'eastAsiaTheme'));
    (t && (e.ascii = t), i && (e.ea = i));
  }
  let i = w(T(t, 'sz'), 'val') || w(T(t, 'szCs'), 'val');
  i && (e.size = Number(i));
  let a = k(t, 'b') ?? k(t, 'bCs');
  a !== void 0 && (e.bold = a);
  let o = k(t, 'i') ?? k(t, 'iCs');
  o !== void 0 && (e.italic = o);
  let s = T(t, 'u');
  if (s) {
    let t = w(s, 'val') || 'single';
    e.underline = t === 'none' ? '' : t;
  }
  let c = k(t, 'strike');
  (c !== void 0 && (e.strike = c), k(t, 'dstrike') && (e.strike = !0));
  let l = R(T(t, 'color'), n);
  l && (e.color = l);
  let u = w(T(t, 'highlight'), 'val');
  u && (e.highlight = u === 'none' ? '' : u);
  let d = T(t, 'shd');
  d && (e.shade = vt(d, n));
  let f = w(T(t, 'vertAlign'), 'val');
  (f && (e.vert = f), w(T(t, 'spacing'), 'val') && (e.spacing = O(T(t, 'spacing'), 'val')));
  let p = k(t, 'caps');
  p !== void 0 && (e.caps = p);
  let m = k(t, 'smallCaps');
  m !== void 0 && (e.smallCaps = m);
  let h = k(t, 'vanish');
  h !== void 0 && (e.vanish = h);
}
function gt(e, t) {
  return {
    top: Y(T(e, 'top'), t),
    right: Y(T(e, 'right'), t),
    bottom: Y(T(e, 'bottom'), t),
    left: Y(T(e, 'left'), t),
  };
}
function Y(e, t) {
  if (!e) return { ...q };
  let n = w(e, 'val') || 'single';
  return n === 'nil' || n === 'none'
    ? { ...q }
    : {
        style: n,
        size: O(e, 'sz', 4),
        color: _t(e, t),
      };
}
function _t(e, t) {
  let n = w(e, 'themeColor');
  if (n) return be(ve(t, n), w(e, 'themeTint'), w(e, 'themeShade'));
  let r = w(e, 'color');
  return !r || r === 'auto' ? '#000000' : F(r);
}
function vt(e, t) {
  let n = w(e, 'fill');
  return n && n !== 'auto' ? R(e, t) || `#${n.replace('#', '')}` : R(e, t);
}
function yt(e) {
  return {
    ...e,
    borders: {
      top: { ...e.borders.top },
      right: { ...e.borders.right },
      bottom: { ...e.borders.bottom },
      left: { ...e.borders.left },
    },
    run: { ...e.run },
  };
}
function bt(e) {
  return { ...e };
}
function xt(e) {
  return e === 'center'
    ? 'center'
    : e === 'right' || e === 'end'
      ? 'right'
      : e === 'both' || e === 'distribute'
        ? 'justify'
        : 'left';
}
function St(e, t) {
  if (!e) return;
  let n = x(e).documentElement;
  for (let e of E(n, 'abstractNum')) {
    let n = w(e, 'abstractNumId'),
      r = /* @__PURE__ */ new Map();
    for (let t of E(e, 'lvl')) {
      let e = O(t, 'ilvl'),
        n = T(T(t, 'pPr'), 'ind');
      r.set(e, {
        start: O(T(t, 'start'), 'val', 1),
        format: w(T(t, 'numFmt'), 'val') || 'decimal',
        text: w(T(t, 'lvlText'), 'val') || `%${e + 1}.`,
        left: O(n, 'left', O(n, 'start')),
        hanging: O(n, 'hanging'),
        font: w(T(T(t, 'rPr'), 'rFonts'), 'ascii'),
      });
    }
    t.abstracts.set(n, r);
  }
  for (let e of E(n, 'num')) t.nums.set(w(e, 'numId'), w(T(e, 'abstractNumId'), 'val'));
}
var Ct = {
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
function wt(e) {
  return Ct[e] ?? '';
}
function Tt(e, t) {
  return t === 'bullet'
    ? ''
    : t === 'lowerLetter'
      ? Et(e, !1)
      : t === 'upperLetter'
        ? Et(e, !0)
        : t === 'lowerRoman'
          ? Dt(e).toLowerCase()
          : t === 'upperRoman'
            ? Dt(e)
            : t === 'chineseCounting' || t === 'chineseCountingThousand' || t === 'ideographTraditional'
              ? Ot(e)
              : t === 'decimalEnclosedCircle' || t === 'decimalEnclosedCircleChinese'
                ? kt(e)
                : String(e);
}
function Et(e, t) {
  let n = Math.max(1, e),
    r = '';
  for (; n > 0; ) (--n, (r = String.fromCharCode((t ? 65 : 97) + (n % 26)) + r), (n = Math.floor(n / 26)));
  return r;
}
function Dt(e) {
  let t = [
      [1e3, 'M'],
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
    ],
    n = Math.max(1, e),
    r = '';
  for (let [e, i] of t) for (; n >= e; ) ((r += i), (n -= e));
  return r;
}
function Ot(e) {
  let t = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (e <= 10) return e === 10 ? '十' : (t[e] ?? String(e));
  if (e < 20) return `十${t[e - 10]}`;
  if (e < 100) {
    let n = Math.floor(e / 10),
      r = e % 10;
    return `${t[n]}十${r ? t[r] : ''}`;
  }
  return String(e);
}
function kt(e) {
  return e >= 1 && e <= 20 ? String.fromCharCode(9312 + e - 1) : String(e);
}
function At(e) {
  let t = e.charCodeAt(0);
  return t === 61623 || e === ''
    ? '•'
    : t === 61550 || e === ''
      ? '■'
      : t === 61607
        ? '▪'
        : e === 'o' || t === 61551
          ? '○'
          : e || '•';
}
//#endregion
//#region src/word/paint.ts
function jt(e) {
  let t = document.createElement('div');
  t.className = 'oe-word';
  for (let n of e.sections) {
    let e = Nt(n.blocks);
    for (let i of e) {
      let e = document.createElement('article');
      ((e.className = 'oe-page'),
        (e.style.width = c(r(n.width))),
        (e.style.minHeight = c(r(n.height))),
        (e.style.padding = `${c(r(n.margin.top))} ${c(r(n.margin.right))} ${c(r(n.margin.bottom))} ${c(r(n.margin.left))}`),
        n.header.length && e.append(Mt(n.header, 'oe-header', n.margin.header)));
      let a = document.createElement('div');
      ((a.className = 'oe-body'),
        n.columns > 1 && ((a.style.columnCount = String(n.columns)), (a.style.columnGap = c(r(n.columnGap)))));
      for (let e of i) a.append(Ft(e));
      (e.append(a), n.footer.length && e.append(Mt(n.footer, 'oe-footer', n.margin.footer)), t.append(e));
    }
  }
  return t;
}
function Mt(e, t, n) {
  let i = document.createElement('div');
  ((i.className = t), (i.style.marginTop = t === 'oe-footer' ? c(r(Math.max(0, n))) : '0'));
  for (let t of e) i.append(Ft(t));
  return i;
}
function Nt(e) {
  let t = [[]];
  for (let n of e)
    n.kind === 'p'
      ? Pt(n.para).forEach((e, n) => {
          (n > 0 && t.push([]),
            t[t.length - 1].push({
              kind: 'p',
              para: e,
            }));
        })
      : t[t.length - 1].push(n);
  return t.filter((e) => e.length);
}
function Pt(e) {
  let t = [
    {
      ...e,
      runs: [],
    },
  ];
  for (let n of e.runs) {
    if (n.br === 'page') {
      t.push({
        ...e,
        marker: '',
        runs: [],
      });
      continue;
    }
    t[t.length - 1].runs.push(n);
  }
  return t;
}
function Ft(e) {
  return e.kind === 'table' ? Vt(e.table) : It(e.para);
}
function It(e) {
  let t = document.createElement('p');
  if (((t.className = 'oe-p'), Lt(t, e.look), e.marker)) {
    let n = document.createElement('span');
    ((n.className = 'oe-mark'), (n.textContent = e.marker), t.append(n));
  }
  for (let n of e.runs) t.append(Rt(n));
  return t;
}
function Lt(e, t) {
  ((e.style.textAlign = t.align),
    (e.style.marginTop = c(r(t.before))),
    (e.style.marginBottom = c(r(t.after))),
    (e.style.marginLeft = c(r(t.left))),
    (e.style.marginRight = c(r(t.right))));
  let n = t.hanging ? -t.hanging : t.first;
  (n && (e.style.textIndent = c(r(n))),
    t.line &&
      (t.lineRule === 'exact' || t.lineRule === 'atLeast'
        ? (e.style.lineHeight = c(r(t.line)))
        : (e.style.lineHeight = String(t.line / 240))),
    t.shade && (e.style.background = t.shade),
    X(e, 'borderTop', t.borders.top),
    X(e, 'borderRight', t.borders.right),
    X(e, 'borderBottom', t.borders.bottom),
    X(e, 'borderLeft', t.borders.left));
}
function Rt(e) {
  if (e.image) {
    let t = document.createElement('img');
    return (
      (t.src = e.image),
      (t.alt = ''),
      e.imageWidth && (t.style.width = c(i(e.imageWidth))),
      e.imageHeight && (t.style.height = c(i(e.imageHeight))),
      e.float &&
        ((t.style.position = 'absolute'),
        (t.style.left = c(i(e.floatX))),
        (t.style.top = c(i(e.floatY))),
        (t.style.zIndex = '1')),
      t
    );
  }
  if (e.br === 'line') return document.createElement('br');
  let t = e.href ? document.createElement('a') : document.createElement('span');
  return (
    e.href && t instanceof HTMLAnchorElement && ((t.href = e.href), (t.target = '_blank'), (t.rel = 'noreferrer')),
    (t.textContent = e.tab ? '	' : e.text),
    zt(t, e.look, e.text),
    t
  );
}
function zt(e, t, n) {
  let i = /[\u3400-\u9fff]/.test(n),
    a = [i ? t.ea || t.ascii : t.ascii || t.ea, i ? t.ascii : t.ea]
      .filter(Boolean)
      .map((e) => `"${e}"`)
      .join(', ');
  (a && (e.style.fontFamily = `${a}, sans-serif`),
    t.size && (e.style.fontSize = c(o(t.size))),
    (e.style.fontWeight = t.bold ? '700' : '400'),
    (e.style.fontStyle = t.italic ? 'italic' : 'normal'));
  let s = [t.underline ? 'underline' : '', t.strike ? 'line-through' : ''].filter(Boolean).join(' ');
  (s && (e.style.textDecoration = s),
    t.underline === 'double' && (e.style.textDecorationStyle = 'double'),
    t.underline === 'dotted' && (e.style.textDecorationStyle = 'dotted'),
    (t.underline === 'dash' || t.underline === 'dashed') && (e.style.textDecorationStyle = 'dashed'),
    t.underline === 'wave' && (e.style.textDecorationStyle = 'wavy'),
    t.color && (e.style.color = t.color));
  let l = t.highlight ? wt(t.highlight) : t.shade;
  (l && (e.style.background = l),
    t.vert === 'superscript' && (e.style.verticalAlign = 'super'),
    t.vert === 'subscript' && (e.style.verticalAlign = 'sub'),
    t.spacing && (e.style.letterSpacing = c(r(t.spacing))),
    t.caps && (e.style.textTransform = 'uppercase'),
    t.smallCaps && (e.style.fontVariant = 'small-caps'),
    Bt(e) && (e.style.whiteSpace = 'pre'));
}
function Bt(e) {
  return e.textContent === '	';
}
function Vt(e) {
  let t = document.createElement('table');
  ((t.className = 'oe-table'),
    e.width && (t.style.width = c(r(e.width))),
    e.indent && (t.style.marginLeft = c(r(e.indent))),
    e.align === 'center' && (t.style.marginLeft = t.style.marginRight = 'auto'),
    e.align === 'right' && (t.style.marginLeft = 'auto'));
  let n = document.createElement('tbody'),
    i = e.rows.map(() => []);
  return (
    e.rows.forEach((t, a) => {
      let o = document.createElement('tr');
      t.height && (o.style.height = c(r(t.height)));
      let s = 0;
      for (let n of t.cells) {
        for (; i[a][s]; ) s += 1;
        if (n.vMerge === 'continue') {
          s += n.span;
          continue;
        }
        let t = document.createElement('td');
        t.colSpan = n.span;
        let l = 1;
        if (n.vMerge === 'restart')
          for (let t = a + 1; t < e.rows.length; t++) {
            let n = e.rows[t].cells.find((n, r) => Ht(e.rows[t].cells, r) === s);
            if (!n || n.vMerge !== 'continue') break;
            l += 1;
          }
        t.rowSpan = l;
        for (let e = 0; e < l; e++) for (let t = 0; t < n.span; t++) i[a + e][s + t] = 1;
        (n.width && (t.style.width = c(r(n.width))),
          n.shade && (t.style.background = n.shade),
          (t.style.verticalAlign = n.valign === 'center' ? 'middle' : n.valign === 'bottom' ? 'bottom' : 'top'),
          X(t, 'borderTop', n.borders.top),
          X(t, 'borderRight', n.borders.right),
          X(t, 'borderBottom', n.borders.bottom),
          X(t, 'borderLeft', n.borders.left));
        for (let e of n.paras) t.append(Ft(e));
        (o.append(t), (s += n.span));
      }
      n.append(o);
    }),
    t.append(n),
    t
  );
}
function Ht(e, t) {
  let n = 0;
  for (let r = 0; r < t; r++) n += e[r].span;
  return n;
}
function X(e, t, n) {
  if (!n.style || n.style === 'none') return;
  let r = Math.max(1, Math.round((n.size / 8) * (96 / 72))),
    i = n.style === 'double' ? 'double' : n.style.includes('dash') || n.style.includes('dot') ? 'dashed' : 'solid';
  e.style[t] = `${r}px ${i} ${n.color || '#000'}`;
}
//#endregion
//#region src/word/read.ts
function Ut(e) {
  let t = ge(V(e, 'word/theme/theme1.xml')),
    n = ft(V(e, 'word/styles.xml'), t);
  pt(n, V(e, 'word/numbering.xml'));
  let r = j(V(e, 'word/_rels/document.xml.rels'), 'word'),
    i = V(e, 'word/document.xml');
  if (!i) throw Error('不是有效的 Word 文档');
  let a = T(x(i).documentElement, 'body');
  if (!a) throw Error('Word 文档没有正文');
  let o = /* @__PURE__ */ new Map(),
    s = [],
    c = Wt();
  for (let i of A(a))
    if (i.localName === 'p') {
      let a = Z(i, n, t, e, r, o);
      (a.look.pageBreakBefore && c.blocks.length && (s.push(c), (c = Wt())),
        c.blocks.push({
          kind: 'p',
          para: a,
        }));
      let l = T(T(i, 'pPr'), 'sectPr');
      l && (Gt(c, l, e, r, n, t, o), s.push(c), (c = Wt()));
    } else
      i.localName === 'tbl'
        ? c.blocks.push({
            kind: 'table',
            table: Jt(i, n, t, e, r, o),
          })
        : i.localName === 'sectPr' && Gt(c, i, e, r, n, t, o);
  return (
    (c.blocks.length || !s.length) && s.push(c),
    {
      sections: s,
      theme: t,
    }
  );
}
function Wt() {
  return {
    width: 11906,
    height: 16838,
    margin: {
      top: 1440,
      right: 1440,
      bottom: 1440,
      left: 1440,
      header: 720,
      footer: 720,
    },
    columns: 1,
    columnGap: 720,
    blocks: [],
    header: [],
    footer: [],
  };
}
function Gt(e, t, n, r, i, a, o) {
  let s = T(t, 'pgSz');
  s && ((e.width = O(s, 'w', e.width)), (e.height = O(s, 'h', e.height)));
  let c = T(t, 'pgMar');
  c &&
    (e.margin = {
      top: O(c, 'top', e.margin.top),
      right: O(c, 'right', e.margin.right),
      bottom: O(c, 'bottom', e.margin.bottom),
      left: O(c, 'left', e.margin.left),
      header: O(c, 'header', e.margin.header),
      footer: O(c, 'footer', e.margin.footer),
    });
  let l = T(t, 'cols');
  (l && ((e.columns = Math.max(1, O(l, 'num', 1))), (e.columnGap = O(l, 'space', 720))),
    (e.header = Kt(n, r, S(T(t, 'headerReference')), i, a, o)),
    (e.footer = Kt(n, r, S(T(t, 'footerReference')), i, a, o)));
}
function Kt(e, t, n, r, i, a) {
  let o = t.get(n);
  if (!o) return [];
  let s = V(e, o.target);
  if (!s) return [];
  let c = j(V(e, M(o.target)), N(o.target)),
    l = x(s).documentElement,
    u = [];
  for (let t of A(l))
    (t.localName === 'p' &&
      u.push({
        kind: 'p',
        para: Z(t, r, i, e, c, a),
      }),
      t.localName === 'tbl' &&
        u.push({
          kind: 'table',
          table: Jt(t, r, i, e, c, a),
        }));
  return u;
}
function Z(e, t, n, r, i, a) {
  let o = T(e, 'pPr'),
    s = w(T(o, 'pStyle'), 'val'),
    c = yt(t.para(s));
  ht(c, o, n);
  let l = Yt(c, t, a),
    u = [];
  return (
    Q(e, c.run, '', t, n, r, i, u),
    {
      look: c,
      marker: l,
      runs: u,
    }
  );
}
function Q(e, t, n, r, i, a, o, s) {
  for (let c of A(e)) {
    if (c.localName === 'hyperlink') {
      let e = o.get(S(c));
      Q(c, t, e?.mode === 'External' ? e.target : w(c, 'anchor') ? `#${w(c, 'anchor')}` : n, r, i, a, o, s);
      continue;
    }
    if (c.localName === 'del' || c.localName === 'moveFrom') continue;
    if (c.localName === 'fldSimple') {
      Q(c, t, n, r, i, a, o, s);
      continue;
    }
    if (
      c.localName === 'ins' ||
      c.localName === 'moveTo' ||
      c.localName === 'smartTag' ||
      c.localName === 'customXml'
    ) {
      Q(c, t, n, r, i, a, o, s);
      continue;
    }
    if (c.localName !== 'r') continue;
    let e = T(c, 'rPr'),
      l = bt(t),
      u = w(T(e, 'rStyle'), 'val');
    if ((u && Object.assign(l, r.run(u)), J(l, e, i), !l.vanish)) {
      (n && !l.color && (l.color = '#0563c1'), n && !l.underline && (l.underline = 'single'));
      for (let e of c.children)
        if (e.localName === 't') s.push($(e.textContent ?? '', l, n));
        else if (e.localName === 'tab')
          s.push({
            ...$('', l, n),
            tab: !0,
          });
        else if (e.localName === 'br' || e.localName === 'cr')
          s.push({
            ...$('', l, n),
            br: w(e, 'type') === 'page' ? 'page' : 'line',
          });
        else if (e.localName === 'lastRenderedPageBreak')
          s.push({
            ...$('', l, n),
            br: 'page',
          });
        else if (e.localName === 'drawing' || e.localName === 'pict' || e.localName === 'object') {
          let t = qt(e, a, o);
          t &&
            s.push({
              ...$('', l, n),
              ...t,
            });
          let c = D(e, 'txbxContent');
          if (c)
            for (let e of E(c, 'p')) {
              let t = Z(e, r, i, a, o, /* @__PURE__ */ new Map());
              for (let e of t.runs) s.push(e);
            }
        } else e.localName === 'sym' && s.push($(Xt(w(e, 'char')), l, n));
    }
  }
}
function $(e, t, n) {
  return {
    text: e,
    look: t,
    href: n,
    image: '',
    imageWidth: 0,
    imageHeight: 0,
    float: !1,
    floatX: 0,
    floatY: 0,
    br: '',
    tab: !1,
  };
}
function qt(e, t, n) {
  let r = w(D(e, 'blip'), 'embed') || S(D(e, 'imagedata')),
    i = n.get(r);
  if (!i) return null;
  let a = t.get(i.target);
  if (!a) return null;
  let o = D(e, 'extent'),
    s = o ? Number(w(o, 'cx') || '0') : 0,
    c = o ? Number(w(o, 'cy') || '0') : 0,
    l = new Uint8Array(a.byteLength);
  l.set(a);
  let u = i.target.endsWith('.png')
      ? 'image/png'
      : i.target.endsWith('.gif')
        ? 'image/gif'
        : i.target.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg',
    d = URL.createObjectURL(new Blob([l], { type: u })),
    f = D(e, 'anchor'),
    p = f ? Number(T(T(f, 'positionH'), 'posOffset')?.textContent || '0') : 0,
    m = f ? Number(T(T(f, 'positionV'), 'posOffset')?.textContent || '0') : 0;
  return {
    image: d,
    imageWidth: s,
    imageHeight: c,
    float: !!f,
    floatX: p,
    floatY: m,
  };
}
function Jt(e, t, n, r, i, a) {
  let o = T(e, 'tblPr'),
    s = T(o, 'tblW'),
    c = w(s, 'type') === 'dxa' || !w(s, 'type') ? O(s, 'w') : 0,
    l = T(o, 'tblBorders') ? gt(T(o, 'tblBorders'), n) : lt(),
    u = [];
  for (let o of E(e, 'tr')) {
    let e = O(T(T(o, 'trPr'), 'trHeight'), 'val'),
      s = [];
    for (let e of E(o, 'tc')) {
      let o = T(e, 'tcPr'),
        c = [];
      for (let o of A(e))
        (o.localName === 'p' &&
          c.push({
            kind: 'p',
            para: Z(o, t, n, r, i, a),
          }),
          o.localName === 'tbl' &&
            c.push({
              kind: 'table',
              table: Jt(o, t, n, r, i, a),
            }));
      let u = T(o, 'tcBorders') ? gt(T(o, 'tcBorders'), n) : l;
      s.push({
        paras: c,
        span: Math.max(1, O(T(o, 'gridSpan'), 'val', 1)),
        vMerge: w(T(o, 'vMerge'), 'val') || (T(o, 'vMerge') ? 'continue' : ''),
        width: O(T(o, 'tcW'), 'w'),
        shade: T(o, 'shd') ? vt(T(o, 'shd'), n) : '',
        borders: u,
        valign: w(T(o, 'vAlign'), 'val') || 'top',
      });
    }
    u.push({
      height: e,
      cells: s,
    });
  }
  return {
    width: c,
    indent: O(T(o, 'tblInd'), 'w'),
    align: w(T(o, 'jc'), 'val'),
    borders: l,
    rows: u,
  };
}
function Yt(e, t, n) {
  if (!e.numId || e.numId === '0') return '';
  let r = t.level(e.numId, e.ilvl);
  if (!r) return '';
  let i = n.get(e.numId) ?? [];
  for (; i.length <= e.ilvl; ) i.push(0);
  i[e.ilvl] = (i[e.ilvl] || r.start - 1) + 1;
  for (let t = e.ilvl + 1; t < i.length; t++) i[t] = 0;
  return (
    n.set(e.numId, i),
    r.format === 'bullet'
      ? At(r.text)
      : r.text.replace(/%(\d)/g, (n, r) => {
          let a = Number(r) - 1,
            o = t.level(e.numId, a);
          return Tt(i[a] || o?.start || 1, o?.format || 'decimal');
        })
  );
}
function Xt(e) {
  let t = parseInt(e, 16);
  return Number.isFinite(t) ? String.fromCharCode(t) : '';
}
//#endregion
//#region src/index.ts
function Zt(e, t) {
  let n = e.toLowerCase();
  if (n.endsWith('.docx')) return 'docx';
  if (n.endsWith('.xlsx')) return 'xlsx';
  if (n.endsWith('.pptx')) return 'pptx';
  if (n.endsWith('.pdf')) return 'pdf';
  if (!t) return null;
  let r = new Uint8Array(t.slice(0, 5));
  if (r[0] === 37 && r[1] === 80 && r[2] === 68 && r[3] === 70) return 'pdf';
  try {
    let e = B(t);
    if (H(e, 'word/document.xml')) return 'docx';
    if (H(e, 'xl/workbook.xml')) return 'xlsx';
    if (H(e, 'ppt/presentation.xml')) return 'pptx';
  } catch {
    return null;
  }
  return null;
}
async function Qt(e, t, n) {
  e.replaceChildren();
  let r = document.createElement('div');
  r.className = 'oe';
  let i = document.createElement('div');
  i.className = 'oe-bar';
  let a = document.createElement('span');
  ((a.className = 'oe-name'), (a.textContent = n));
  let o = document.createElement('span'),
    s = 1,
    c = document.createElement('div');
  c.className = 'oe-stage';
  let l = (e) => {
    ((s = Math.min(2, Math.max(0.5, Math.round((s + e) * 10) / 10))),
      (c.style.zoom = String(s)),
      (o.textContent = `${Math.round(s * 100)}%`));
  };
  (i.append(
    a,
    $t('缩小', () => l(-0.1)),
    o,
    $t('放大', () => l(0.1)),
  ),
    l(0),
    r.append(i, c),
    e.append(r));
  try {
    let e = Zt(n, t);
    if (!e) throw Error('只支持 docx、xlsx、pptx、pdf');
    if (e === 'docx') c.append(jt(Ut(B(t))));
    else if (e === 'xlsx') c.append(se(Ae(B(t))));
    else if (e === 'pptx') c.append(Ie(Ve(B(t))));
    else {
      let { paintPdf: e } = await import('./pdf-flMovn4J.js');
      c.append(await e(t));
    }
  } catch (e) {
    let t = document.createElement('p');
    ((t.className = 'oe-error'), (t.textContent = e instanceof Error ? e.message : '预览失败'), c.replaceChildren(t));
  }
}
function $t(e, t) {
  let n = document.createElement('button');
  return ((n.type = 'button'), (n.textContent = e), n.addEventListener('click', t), n);
}
//#endregion
export { Zt as kindOf, Qt as mountPreview };
