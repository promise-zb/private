import { strFromU8 as e, unzipSync as t } from "fflate";
//#region src/units.ts
var n = 96;
function r(e) {
	return e / 1440 * n;
}
function i(e) {
	return e / 914400 * n;
}
function a(e) {
	return e * n / 72;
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
	1: "0",
	2: "0.00",
	3: "#,##0",
	4: "#,##0.00",
	9: "0%",
	10: "0.00%",
	11: "0.00E+00",
	12: "#,##0",
	13: "#,##0",
	14: "m/d/yyyy",
	15: "d-mmm-yy",
	16: "d-mmm",
	17: "mmm-yy",
	18: "h:mm AM/PM",
	19: "h:mm:ss AM/PM",
	20: "h:mm",
	21: "h:mm:ss",
	22: "m/d/yyyy h:mm",
	37: "#,##0_);(#,##0)",
	38: "#,##0_);[Red](#,##0)",
	39: "#,##0.00_);(#,##0.00)",
	40: "#,##0.00_);[Red](#,##0.00)",
	45: "mm:ss",
	46: "[h]:mm:ss",
	47: "mm:ss.0",
	48: "##0.0E+0",
	49: "@"
}, u = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec"
];
function d(e, t, n) {
	if (typeof e == "boolean") return e ? "TRUE" : "FALSE";
	if (typeof e == "string") return e;
	let r = n || l[t] || "General";
	if (!r || r === "General") return p(e);
	let i = h(m(r), e);
	if (i === void 0) return "";
	let a = i.match(/^\[(Red|Green|Blue|Yellow|Black|White)\]/i)?.[1], o = ee(i.replace(/^\[[^\]]+\]/g, "").replace(/^\[[^\]]+\]/, ""), e);
	return a ? `${o}` : o;
}
function f(e, t, n) {
	if (typeof e != "number") return "";
	let r = (h(m(n || l[t] || ""), e) ?? "").match(/^\[(Red|Green|Blue|Yellow|Black|White)\]/i)?.[1];
	return r ? r.toLowerCase() === "red" ? "#ff0000" : r.toLowerCase() : "";
}
function p(e) {
	if (!Number.isFinite(e)) return "";
	let t = Math.abs(e);
	return t !== 0 && (t >= 1e11 || t < 1e-9) ? e.toExponential(5).replace(/\.?0+e/, "e") : String(Math.round(e * 1e10) / 1e10);
}
function m(e) {
	let t = [], n = "", r = !1;
	for (let i = 0; i < e.length; i++) {
		let a = e[i];
		if (a === "\"" && (r = !r), a === ";" && !r) {
			t.push(n), n = "";
			continue;
		}
		n += a;
	}
	return t.push(n), t;
}
function h(e, t) {
	return e.length === 1 ? e[0] : e.length === 2 ? t < 0 ? e[1] : e[0] : t > 0 ? e[0] : t < 0 ? e[1] : e[2];
}
function ee(e, t) {
	if (ie(e)) return ae(e, t);
	let n = e, r = !1;
	if (n.includes("E+") || n.includes("E-") || n.includes("e+") || n.includes("e-")) return re(n, t);
	let i = t;
	n.includes("%") && (i *= 100, n = n.replaceAll("%", "\"%\""));
	let a = (n.split(".").at(0) ?? n).match(/,+$/)?.[0].length ?? 0;
	a && (i /= 1e3 ** a), n = n.replace(/,+$/g, ""), i < 0 && (r = !0);
	let o = Math.abs(i), [s, c = ""] = te(n), l = s.includes(","), u = (s.match(/0/g) ?? []).length, d = (c.match(/[0#?]/g) ?? []).length, f = o.toFixed(d);
	d || (f = String(Math.round(o)));
	let [p, m = ""] = f.split(".");
	return p = p.padStart(u, "0"), l && (p = p.replace(/\B(?=(\d{3})+(?!\d))/g, ",")), ne(e, c ? `${p}.${m}` : p, r);
}
function te(e) {
	let [t = "", n = ""] = e.replace(/"[^"]*"/g, "").replace(/\\./g, "").replace(/\[[^\]]+\]/g, "").split(".");
	return [t, n];
}
function ne(e, t, n) {
	let r = "", i = !1;
	for (let a = 0; a < e.length; a++) {
		let o = e[a];
		if (o === "\"") {
			let t = e.indexOf("\"", a + 1);
			r += t < 0 ? "" : e.slice(a + 1, t), a = t < 0 ? e.length : t;
			continue;
		}
		if (o === "\\") {
			r += e[a + 1] ?? "", a += 1;
			continue;
		}
		if (o === "[") {
			let t = e.indexOf("]", a);
			a = t < 0 ? e.length : t;
			continue;
		}
		if (o === "_" || o === "*") {
			a += 1;
			continue;
		}
		if ("0#?,.".includes(o)) {
			i ||= (r += n ? `-${t}` : t, !0);
			continue;
		}
		if (o === "%") {
			r += "%";
			continue;
		}
	}
	return i ? r : t;
}
function re(e, t) {
	let n = (e.split(/[eE]/)[0].split(".")[1] ?? "").replace(/[^0#?]/g, "").length;
	return t.toExponential(n).replace("e", e.includes("E") ? "E" : "e");
}
function ie(e) {
	let t = e.replace(/"[^"]*"/g, "").replace(/\[[^\]]+\]/g, "");
	return /[ydhs]/i.test(t) || /AM\/PM|A\/P/i.test(t);
}
function ae(e, t) {
	let n = ce(t), r = "";
	for (let i = 0; i < e.length; i++) {
		let a = e[i];
		if (a === "\"") {
			let t = e.indexOf("\"", i + 1);
			r += t < 0 ? "" : e.slice(i + 1, t), i = t < 0 ? e.length : t;
			continue;
		}
		if (a === "\\") {
			r += e[i + 1] ?? "", i += 1;
			continue;
		}
		if (a === "[") {
			let n = e.indexOf("]", i), a = e.slice(i + 1, n < 0 ? e.length : n);
			a.toLowerCase() === "h" ? r += String(Math.floor(t * 24)) : a.toLowerCase() === "m" ? r += String(Math.floor(t * 24 * 60)) : a.toLowerCase() === "s" && (r += String(Math.floor(t * 24 * 3600))), i = n < 0 ? e.length : n;
			continue;
		}
		let o = oe(e, i, a);
		i += o.length - 1, r += se(o, n, e, i);
	}
	return r;
}
function oe(e, t, n) {
	let r = t;
	for (; e[r] === n;) r += 1;
	return e.slice(t, r);
}
function se(e, t, n, r) {
	let i = e.toLowerCase();
	if (i[0] === "y") {
		let n = t.getFullYear();
		return e.length >= 3 ? String(n) : String(n).slice(-2);
	}
	if (i[0] === "d") {
		let n = t.getDate();
		if (e.length >= 3) {
			let n = [
				"Sunday",
				"Monday",
				"Tuesday",
				"Wednesday",
				"Thursday",
				"Friday",
				"Saturday"
			][t.getDay()];
			return e.length === 3 ? n.slice(0, 3) : n;
		}
		return e.length === 2 ? String(n).padStart(2, "0") : String(n);
	}
	if (i[0] === "h") {
		let r = t.getHours(), i = /AM\/PM|A\/P/i.test(n) ? r % 12 || 12 : r;
		return e.length >= 2 ? String(i).padStart(2, "0") : String(i);
	}
	if (i[0] === "s") return e.length >= 2 ? String(t.getSeconds()).padStart(2, "0") : String(t.getSeconds());
	if (i[0] === "m") {
		let i = n.slice(0, r).replace(/"[^"]*"/g, ""), a = n.slice(r + e.length).replace(/"[^"]*"/g, "");
		if (/h[^md]*$/i.test(i) || /^[^md]*s/i.test(a)) return e.length >= 2 ? String(t.getMinutes()).padStart(2, "0") : String(t.getMinutes());
		let o = t.getMonth();
		return e.length === 1 ? String(o + 1) : e.length === 2 ? String(o + 1).padStart(2, "0") : e.length === 3 ? u[o] : [
			"January",
			"February",
			"March",
			"April",
			"May",
			"June",
			"July",
			"August",
			"September",
			"October",
			"November",
			"December"
		][o];
	}
	return /^AM\/PM$/i.test(e) ? t.getHours() < 12 ? "AM" : "PM" : /^A\/P$/i.test(e) ? t.getHours() < 12 ? "A" : "P" : e;
}
function ce(e) {
	let t = Math.floor(e), n = e - t, r = Date.UTC(1899, 11, 30) + t * 864e5 + Math.round(n * 864e5);
	return new Date(r + (/* @__PURE__ */ new Date()).getTimezoneOffset() * 6e4);
}
//#endregion
//#region src/excel/paint.ts
var g = 2e3, le = 200;
function ue(e) {
	let t = document.createElement("div");
	t.className = "oe-book";
	let n = document.createElement("div");
	n.className = "oe-tabs";
	let r = document.createElement("div");
	r.className = "oe-grid-wrap";
	let i = e.sheets.filter((e) => e.name), a = (e) => {
		r.replaceChildren(de(i[e]));
		for (let [t, r] of [...n.children].entries()) r.classList.toggle("is-on", t === e);
	};
	return i.forEach((e, t) => {
		let r = document.createElement("button");
		r.type = "button", r.textContent = e.name, r.addEventListener("click", () => a(t)), n.append(r);
	}), t.append(r, n), i.length && a(0), t;
}
function de(e) {
	let t = document.createElement("div");
	t.className = "oe-grid";
	let n = e.cells.filter((e) => e.row < g && e.col < le);
	if (e.cells.length !== n.length) {
		let e = document.createElement("p");
		e.className = "oe-note", e.textContent = `表格较大，只显示前 ${g} 行、${le} 列。`, t.append(e);
	}
	let r = 0, i = 0;
	for (let e of n) r = Math.max(r, e.row), i = Math.max(i, e.col);
	for (let t of e.merges) r = Math.max(r, Math.min(t.r2, g - 1)), i = Math.max(i, Math.min(t.c2, le - 1));
	let o = document.createElement("table");
	o.className = "oe-sheet";
	let s = document.createElement("colgroup"), l = document.createElement("col");
	l.style.width = "42px", s.append(l);
	for (let t = 0; t <= i; t++) {
		let n = document.createElement("col"), r = e.cols.find((e) => t + 1 >= e.min && t + 1 <= e.max);
		r?.hidden && (n.style.visibility = "collapse"), n.style.width = c(r ? r.width * 7 + 5 : 64), s.append(n);
	}
	o.append(s);
	let u = document.createElement("tr");
	u.append(document.createElement("th"));
	for (let e = 0; e <= i; e++) {
		let t = document.createElement("th");
		t.textContent = me(e), u.append(t);
	}
	o.append(u);
	let d = /* @__PURE__ */ new Map();
	for (let e of n) d.set(`${e.col},${e.row}`, e);
	let f = /* @__PURE__ */ new Set(), p = /* @__PURE__ */ new Map();
	for (let t of e.merges) {
		p.set(`${t.c1},${t.r1}`, t);
		for (let e = t.r1; e <= t.r2; e++) for (let n = t.c1; n <= t.c2; n++) (e !== t.r1 || n !== t.c1) && f.add(`${n},${e}`);
	}
	for (let t = 0; t <= r; t++) {
		let n = e.rows.get(t + 1);
		if (n?.hidden) continue;
		let r = document.createElement("tr");
		n?.height && (r.style.height = c(a(n.height))), t < e.freeze.rows && r.classList.add("is-frozen-row");
		let s = document.createElement("th");
		s.textContent = String(t + 1), r.append(s);
		for (let n = 0; n <= i; n++) {
			if (f.has(`${n},${t}`)) continue;
			let i = document.createElement("td"), a = p.get(`${n},${t}`);
			a && (i.colSpan = a.c2 - a.c1 + 1, i.rowSpan = a.r2 - a.r1 + 1);
			let o = d.get(`${n},${t}`);
			o && fe(i, o), n < e.freeze.cols && i.classList.add("is-frozen-col"), r.append(i);
		}
		o.append(r);
	}
	return t.append(o), t;
}
function fe(e, t) {
	let n = t.xf;
	pe(e, n);
	let r = f(t.value ?? "", n.numFmtId, n.format);
	if (r && (e.style.color = r), t.rich.length > 1) {
		for (let n of t.rich) {
			let t = document.createElement("span");
			t.textContent = n.text, n.bold && (t.style.fontWeight = "700"), n.italic && (t.style.fontStyle = "italic"), n.size && (t.style.fontSize = c(a(n.size))), e.append(t);
		}
		return;
	}
	e.textContent = t.value === null ? "" : d(t.value, n.numFmtId, n.format);
}
function pe(e, t) {
	e.style.fontFamily = `"${t.font.name}", "Calibri", sans-serif`, e.style.fontSize = c(a(t.font.size || 11)), e.style.fontWeight = t.font.bold ? "700" : "400", e.style.fontStyle = t.font.italic ? "italic" : "normal", e.style.color = t.font.color || "#000", t.font.underline && (e.style.textDecoration = "underline"), t.font.strike && (e.style.textDecoration = "line-through");
	let n = t.fill.pattern === "solid" ? t.fill.fg : t.fill.pattern && t.fill.pattern !== "none" ? t.fill.fg || t.fill.bg : "";
	n && (e.style.background = n), _(e, "borderLeft", t.border.left), _(e, "borderRight", t.border.right), _(e, "borderTop", t.border.top), _(e, "borderBottom", t.border.bottom), e.style.textAlign = t.align === "general" ? "left" : t.align === "centerContinuous" ? "center" : t.align, e.style.verticalAlign = t.valign === "center" ? "middle" : t.valign, t.wrap && (e.style.whiteSpace = "pre-wrap"), t.indent && (e.style.paddingLeft = c(t.indent * 8)), t.rotation && (e.style.writingMode = t.rotation === 255 ? "vertical-rl" : "horizontal-tb");
}
function _(e, t, n) {
	if (!n.style) return;
	let r = n.style.includes("medium") ? 2 : n.style.includes("thick") ? 3 : 1, i = n.style.includes("double") ? "double" : n.style.includes("dash") || n.style.includes("dot") || n.style === "hair" ? "dashed" : "solid";
	e.style[t] = `${r}px ${i} ${n.color || "#000"}`;
}
function me(e) {
	let t = e + 1, n = "";
	for (; t > 0;) {
		let e = (t - 1) % 26;
		n = String.fromCharCode(65 + e) + n, t = Math.floor((t - 1) / 26);
	}
	return n;
}
//#endregion
//#region src/xml.ts
function v(e) {
	let t = e.replace(/(\s)r:id=/g, "$1relId=");
	return new DOMParser().parseFromString(t, "application/xml");
}
function y(e) {
	return x(e, "relId") || x(e, "r:id");
}
function b(e) {
	let t = e.indexOf(":");
	return t >= 0 ? e.slice(t + 1) : e;
}
function x(e, t) {
	if (!e) return "";
	for (let n of e.attributes) if (b(n.localName) === t || b(n.name) === t) return n.value;
	return "";
}
function S(e, t) {
	if (!e) return null;
	for (let n of e.children) if (b(n.localName) === t) return n;
	return null;
}
function C(e, t) {
	return e ? [...e.children].filter((e) => b(e.localName) === t) : [];
}
function w(e, t) {
	if (!e) return null;
	if (b(e.localName) === t) return e;
	for (let n of e.children) {
		let e = w(n, t);
		if (e) return e;
	}
	return null;
}
function T(e, t, n = 0) {
	let r = x(e, t);
	if (!r) return n;
	let i = Number(r);
	return Number.isFinite(i) ? i : n;
}
function E(e, t) {
	let n = S(e, t);
	if (!n) return;
	let r = x(n, "val");
	return r ? r !== "0" && r !== "false" && r !== "off" : !0;
}
function D(e) {
	let t = [];
	for (let n of e.children) {
		let e = n.localName;
		if (b(e) === "AlternateContent") {
			let e = S(n, "Fallback") ?? S(n, "Choice");
			e && t.push(...D(e));
			continue;
		}
		if (e === "sdt") {
			let e = S(n, "sdtContent");
			e && t.push(...D(e));
			continue;
		}
		if (e === "smartTag" || e === "customXml" || e === "hyperlink" || e === "ins" || e === "del" || e === "moveFrom" || e === "moveTo") {
			t.push(n);
			continue;
		}
		t.push(n);
	}
	return t;
}
function O(e, t) {
	let n = /* @__PURE__ */ new Map();
	if (!e) return n;
	let r = v(e).documentElement;
	for (let e of C(r, "Relationship")) {
		let r = x(e, "Id"), i = x(e, "Target");
		!r || !i || n.set(r, {
			target: he(t, i),
			type: x(e, "Type"),
			mode: x(e, "TargetMode")
		});
	}
	return n;
}
function he(e, t) {
	if (t.startsWith("/")) return t.slice(1);
	let n = `${e}/${t}`.split("/"), r = [];
	for (let e of n) !e || e === "." || (e === ".." ? r.pop() : r.push(e));
	return r.join("/");
}
function ge(e) {
	let t = e.lastIndexOf("/"), n = t >= 0 ? e.slice(0, t) : "", r = t >= 0 ? e.slice(t + 1) : e;
	return `${n ? `${n}/` : ""}_rels/${r}.rels`;
}
function _e(e) {
	let t = e.lastIndexOf("/");
	return t >= 0 ? e.slice(0, t) : "";
}
//#endregion
//#region src/zip.ts
function k(e) {
	let n = t(new Uint8Array(e)), r = /* @__PURE__ */ new Map();
	for (let [e, t] of Object.entries(n)) r.set(e.replaceAll("\\", "/").replace(/^\//, ""), t);
	return r;
}
function A(t, n) {
	let r = t.get(n);
	return r ? e(r) : "";
}
function j(e, t) {
	return e.has(t);
}
//#endregion
//#region src/theme.ts
var ve = {
	dark1: "dk1",
	light1: "lt1",
	dark2: "dk2",
	light2: "lt2",
	hyperlink: "hlink",
	followedHyperlink: "folHlink",
	bg1: "lt1",
	tx1: "dk1",
	bg2: "lt2",
	tx2: "dk2"
};
function ye() {
	return {
		colors: {
			dk1: "#000000",
			lt1: "#ffffff",
			dk2: "#1f497d",
			lt2: "#eeece1",
			accent1: "#4f81bd",
			accent2: "#c0504d",
			accent3: "#9bbb59",
			accent4: "#8064a2",
			accent5: "#4bacc6",
			accent6: "#f79646",
			hlink: "#0000ff",
			folHlink: "#800080"
		},
		minorLatin: "Calibri",
		minorEa: "宋体",
		majorLatin: "Calibri Light",
		majorEa: "宋体"
	};
}
function M(e) {
	let t = ye();
	if (!e) return t;
	let n = v(e).documentElement, r = S(S(n, "themeElements"), "clrScheme");
	if (r) for (let e of r.children) {
		let n = S(e, "srgbClr"), r = S(e, "sysClr"), i = x(n, "val") || x(r, "lastClr");
		i && (t.colors[e.localName] = F(i));
	}
	let i = S(S(n, "themeElements"), "fontScheme"), a = S(i, "minorFont"), o = S(i, "majorFont");
	return t.minorLatin = N(a, "latin") || t.minorLatin, t.minorEa = N(a, "ea") || t.minorEa, t.majorLatin = N(o, "latin") || t.majorLatin, t.majorEa = N(o, "ea") || t.majorEa, t;
}
function N(e, t) {
	return x(S(e, t), "typeface");
}
function be(e, t) {
	return t ? t.startsWith("major") ? t.includes("EastAsia") || t.endsWith("Ea") ? e.majorEa : e.majorLatin : t.startsWith("minor") ? t.includes("EastAsia") || t.endsWith("Ea") ? e.minorEa : e.minorLatin : "" : "";
}
function P(e, t, n) {
	let r = n?.[t] ?? t, i = ve[r] ?? r;
	return e.colors[i] ?? e.colors[r] ?? "#000000";
}
function F(e) {
	let t = e.replace("#", "").toUpperCase();
	return t.length === 8 ? `#${t.slice(2)}` : t.length === 6 ? `#${t}` : t.length === 3 ? `#${t[0]}${t[0]}${t[1]}${t[1]}${t[2]}${t[2]}` : "#000000";
}
function I(e) {
	let t = F(e).slice(1);
	return [
		parseInt(t.slice(0, 2), 16),
		parseInt(t.slice(2, 4), 16),
		parseInt(t.slice(4, 6), 16)
	];
}
function L(e, t, n) {
	let r = (e) => Math.max(0, Math.min(255, Math.round(e))).toString(16).padStart(2, "0").toUpperCase();
	return `#${r(e)}${r(t)}${r(n)}`;
}
function xe(e, t, n) {
	let [r, i, a] = I(e);
	if (n) {
		let e = parseInt(n, 16) / 255;
		r *= e, i *= e, a *= e;
	}
	if (t) {
		let e = parseInt(t, 16) / 255;
		r = r * e + 255 * (1 - e), i = i * e + 255 * (1 - e), a = a * e + 255 * (1 - e);
	}
	return L(r, i, a);
}
function Se(e, t) {
	let [n, r, i] = I(e);
	if (!t) return F(e);
	if (t < 0) {
		let e = 1 + t;
		return L(n * e, r * e, i * e);
	}
	return L(n * (1 - t) + 255 * t, r * (1 - t) + 255 * t, i * (1 - t) + 255 * t);
}
function Ce(e, t) {
	if (!t) return F(e);
	let [n, r, i] = I(e);
	for (let e of t.children) {
		let t = Number(x(e, "val") || "0") / 1e5;
		e.localName === "lumMod" ? (n *= t, r *= t, i *= t) : e.localName === "lumOff" ? (n += 255 * t, r += 255 * t, i += 255 * t) : e.localName === "shade" ? (n *= t, r *= t, i *= t) : e.localName === "tint" ? (n = n * t + 255 * (1 - t), r = r * t + 255 * (1 - t), i = i * t + 255 * (1 - t)) : e.localName;
	}
	return L(n, r, i);
}
function R(e, t, n) {
	if (!e) return "";
	let r = S(e, "srgbClr") ?? (e.localName === "srgbClr" ? e : null);
	if (r) return Ce(F(x(r, "val")), r);
	let i = S(e, "schemeClr") ?? (e.localName === "schemeClr" ? e : null);
	if (i) return Ce(P(t, x(i, "val"), n), i);
	let a = S(e, "sysClr") ?? (e.localName === "sysClr" ? e : null);
	if (a) return Ce(F(x(a, "lastClr") || "000000"), a);
	let o = S(e, "prstClr");
	return o ? Ee(x(o, "val")) : "";
}
function we(e, t) {
	if (!e) return "";
	let n = x(e, "themeColor");
	if (n) return xe(P(t, n), x(e, "themeTint"), x(e, "themeShade"));
	let r = x(e, "val");
	return !r || r === "auto" ? "" : F(r);
}
function z(e, t) {
	if (!e) return "";
	let n = x(e, "rgb");
	if (n) return F(n);
	let r = x(e, "theme");
	if (r) return Se(t.colors[[
		"dk1",
		"lt1",
		"dk2",
		"lt2",
		"accent1",
		"accent2",
		"accent3",
		"accent4",
		"accent5",
		"accent6",
		"hlink",
		"folHlink"
	][Number(r)] ?? ""] ?? "#000000", Number(x(e, "tint") || "0"));
	let i = x(e, "indexed");
	return i ? Te[Number(i)] ?? "#000000" : "";
}
var Te = /* @__PURE__ */ "#000000.#ffffff.#ff0000.#00ff00.#0000ff.#ffff00.#ff00ff.#00ffff.#000000.#ffffff.#ff0000.#00ff00.#0000ff.#ffff00.#ff00ff.#00ffff.#800000.#008000.#000080.#808000.#800080.#008080.#c0c0c0.#808080.#9999ff.#993366.#ffffcc.#ccffff.#660066.#ff8080.#0066cc.#ccccff.#000080.#ff00ff.#ffff00.#00ffff.#800080.#800000.#008080.#0000ff.#00ccff.#ccffff.#ccffcc.#ffff99.#99ccff.#ff99cc.#cc99ff.#ffcc99.#3366ff.#33cccc.#99cc00.#ffcc00.#ff9900.#ff6600.#666699.#969696.#003366.#339966.#003300.#333300.#993300.#993366.#333399.#333333".split(".");
function Ee(e) {
	return {
		black: "#000000",
		white: "#ffffff",
		red: "#ff0000",
		green: "#008000",
		blue: "#0000ff",
		yellow: "#ffff00",
		gray: "#808080",
		grey: "#808080"
	}[e] ?? "#000000";
}
function De(e) {
	let t = {};
	if (!e) return t;
	for (let n of e.attributes) t[n.localName] = n.value;
	return t;
}
//#endregion
//#region src/excel/style.ts
var B = {
	style: "",
	color: ""
};
function Oe(e, t) {
	let n = M(t), r = /* @__PURE__ */ new Map(), i = [], a = [], o = [], s = [];
	if (!e) return {
		theme: n,
		formats: r,
		xfs: [H()]
	};
	let c = v(e).documentElement;
	for (let e of C(S(c, "numFmts"), "numFmt")) r.set(T(e, "numFmtId"), x(e, "formatCode"));
	for (let e of C(S(c, "fonts"), "font")) i.push(ke(e, n));
	for (let e of C(S(c, "fills"), "fill")) a.push(Ae(e, n));
	for (let e of C(S(c, "borders"), "border")) o.push(je(e, n));
	for (let e of C(S(c, "cellXfs"), "xf")) {
		let t = i[T(e, "fontId")] ?? i[0] ?? H().font, n = a[T(e, "fillId")] ?? a[0] ?? H().fill, c = o[T(e, "borderId")] ?? o[0] ?? H().border, l = T(e, "numFmtId"), u = S(e, "alignment");
		s.push({
			font: t,
			fill: n,
			border: c,
			numFmtId: l,
			format: r.get(l) ?? "",
			align: x(u, "horizontal") || "general",
			valign: x(u, "vertical") || "bottom",
			wrap: x(u, "wrapText") === "1",
			indent: T(u, "indent"),
			shrink: x(u, "shrinkToFit") === "1",
			rotation: T(u, "textRotation")
		});
	}
	return s.length || s.push(H()), {
		theme: n,
		formats: r,
		xfs: s
	};
}
function ke(e, t) {
	return {
		name: x(S(e, "name"), "val") || "Calibri",
		size: Number(x(S(e, "sz"), "val") || "11"),
		bold: !!S(e, "b"),
		italic: !!S(e, "i"),
		underline: !!S(e, "u"),
		strike: !!S(e, "strike"),
		color: z(S(e, "color"), t) || "#000000"
	};
}
function Ae(e, t) {
	let n = S(e, "patternFill"), r = S(e, "gradientFill");
	return r ? {
		pattern: "solid",
		fg: z(S(C(r, "stop")[0] ?? null, "color"), t),
		bg: ""
	} : {
		pattern: x(n, "patternType") || "none",
		fg: z(S(n, "fgColor"), t),
		bg: z(S(n, "bgColor"), t)
	};
}
function je(e, t) {
	return {
		left: V(S(e, "left"), t),
		right: V(S(e, "right"), t),
		top: V(S(e, "top"), t),
		bottom: V(S(e, "bottom"), t)
	};
}
function V(e, t) {
	return e ? {
		style: x(e, "style"),
		color: z(S(e, "color"), t) || "#000000"
	} : { ...B };
}
function H() {
	return {
		font: {
			name: "Calibri",
			size: 11,
			bold: !1,
			italic: !1,
			underline: !1,
			strike: !1,
			color: "#000000"
		},
		fill: {
			pattern: "none",
			fg: "",
			bg: ""
		},
		border: {
			left: { ...B },
			right: { ...B },
			top: { ...B },
			bottom: { ...B }
		},
		numFmtId: 0,
		format: "",
		align: "general",
		valign: "bottom",
		wrap: !1,
		indent: 0,
		shrink: !1,
		rotation: 0
	};
}
//#endregion
//#region src/excel/read.ts
function Me(e) {
	let t = A(e, "xl/workbook.xml");
	if (!t) throw Error("不是有效的 Excel 文档");
	let n = Oe(A(e, "xl/styles.xml"), A(e, "xl/theme/theme1.xml")), r = Ne(A(e, "xl/sharedStrings.xml"), n), i = O(A(e, "xl/_rels/workbook.xml.rels"), "xl"), a = v(t).documentElement, o = [];
	for (let t of C(S(a, "sheets"), "sheet")) {
		let a = i.get(y(t)), s = a ? a.target : he("xl", y(t)), c = A(e, s.startsWith("xl/") ? s : `xl/${s.replace(/^\//, "")}`);
		o.push(Pe(x(t, "name") || "Sheet", c, r, n, x(t, "state") === "hidden"));
	}
	return {
		sheets: o.filter((e) => e.name),
		styles: n
	};
}
function Ne(e, t) {
	if (!e) return [];
	let n = v(e).documentElement, r = [];
	for (let e of C(n, "si")) {
		let t = C(e, "r");
		if (!t.length) {
			r.push([{
				text: S(e, "t")?.textContent ?? "",
				bold: !1,
				italic: !1,
				color: "",
				size: 0
			}]);
			continue;
		}
		r.push(t.map((e) => {
			let t = S(e, "rPr");
			return {
				text: S(e, "t")?.textContent ?? "",
				bold: !!S(t, "b"),
				italic: !!S(t, "i"),
				color: "",
				size: Number(x(S(t, "sz"), "val") || "0")
			};
		}));
	}
	return r;
}
function Pe(e, t, n, r, i) {
	let a = {
		name: i ? "" : e,
		cells: [],
		cols: [],
		rows: /* @__PURE__ */ new Map(),
		merges: [],
		freeze: {
			cols: 0,
			rows: 0
		},
		tab: ""
	};
	if (!t || i) return a;
	let o = v(t).documentElement, s = S(S(S(o, "sheetViews"), "sheetView"), "pane");
	s && x(s, "state") === "frozen" && (a.freeze = {
		cols: T(s, "xSplit"),
		rows: T(s, "ySplit")
	});
	for (let e of C(S(o, "cols"), "col")) a.cols.push({
		min: T(e, "min"),
		max: T(e, "max"),
		width: Number(x(e, "width") || "8.43"),
		hidden: x(e, "hidden") === "1"
	});
	for (let e of C(S(o, "sheetData"), "row")) {
		let t = T(e, "r");
		x(e, "ht") ? a.rows.set(t, {
			height: Number(x(e, "ht")),
			hidden: x(e, "hidden") === "1"
		}) : x(e, "hidden") === "1" && a.rows.set(t, {
			height: 0,
			hidden: !0
		});
		let i = 0;
		for (let o of [...e.children].filter((e) => e.localName === "c")) {
			let e = x(o, "r"), s = e ? U(e) : {
				col: i,
				row: t - 1
			};
			i = s.col + 1;
			let c = r.xfs[T(o, "s")] ?? r.xfs[0], l = x(o, "t"), u = S(o, "v")?.textContent ?? S(S(o, "is"), "t")?.textContent ?? "", d = null, f = [];
			l === "s" ? (f = n[Number(u)] ?? [], d = f.map((e) => e.text).join("")) : l === "b" ? d = u === "1" : l === "e" ? d = u || "#VALUE!" : l === "inlineStr" || l === "str" ? d = u : u ? d = Number.isFinite(Number(u)) ? Number(u) : u : S(o, "f") && (d = ""), !(d === null && !f.length) && a.cells.push({
				ref: e || Fe(s.col) + (s.row + 1),
				col: s.col,
				row: s.row,
				value: d,
				xf: c,
				rich: f
			});
		}
	}
	for (let e of C(S(o, "mergeCells"), "mergeCell")) {
		let [t, n] = x(e, "ref").split(":"), r = U(t), i = U(n || t);
		a.merges.push({
			c1: r.col,
			r1: r.row,
			c2: i.col,
			r2: i.row
		});
	}
	return a;
}
function U(e) {
	let t = /^\$?([A-Z]+)\$?(\d+)$/i.exec(e.trim());
	if (!t) return {
		col: 0,
		row: 0
	};
	let n = 0;
	for (let e of t[1].toUpperCase()) n = n * 26 + (e.charCodeAt(0) - 64);
	return {
		col: n - 1,
		row: Number(t[2]) - 1
	};
}
function Fe(e) {
	let t = e + 1, n = "";
	for (; t > 0;) {
		let e = (t - 1) % 26;
		n = String.fromCharCode(65 + e) + n, t = Math.floor((t - 1) / 26);
	}
	return n;
}
//#endregion
//#region src/ppt/paint.ts
function Ie(e) {
	let t = document.createElement("div");
	t.className = "oe-deck";
	let n = document.createElement("div");
	n.className = "oe-slides";
	let r = document.createElement("div");
	r.className = "oe-tabs";
	let i = (t) => {
		n.replaceChildren(Le(e, t));
		for (let [e, n] of [...r.children].entries()) n.classList.toggle("is-on", e === t);
	};
	return e.slides.forEach((e, t) => {
		let n = document.createElement("button");
		n.type = "button", n.textContent = String(t + 1), n.addEventListener("click", () => i(t)), r.append(n);
	}), t.append(n, r), e.slides.length && i(0), t;
}
function Le(e, t) {
	let n = e.slides[t], r = document.createElement("div");
	r.className = "oe-slide", r.style.width = c(i(e.width)), r.style.height = c(i(e.height)), r.style.background = n.background || "#fff";
	for (let e of n.shapes) Re(r, e);
	return r;
}
function Re(e, t) {
	if (t.children.length) {
		for (let n of t.children) Re(e, n);
		return;
	}
	let n = document.createElement("div");
	n.className = "oe-shape", n.style.left = c(i(t.box.x)), n.style.top = c(i(t.box.y)), n.style.width = c(i(t.box.w)), n.style.height = c(i(t.box.h));
	let r = t.box.rot ? t.box.rot / 6e4 : 0, a = `${t.box.flipH ? "scaleX(-1)" : ""} ${t.box.flipV ? "scaleY(-1)" : ""}`.trim();
	if ((r || a) && (n.style.transform = `rotate(${r}deg) ${a}`.trim()), t.gradient ? n.style.background = t.gradient : t.fill && (n.style.background = t.fill), t.line && t.lineWidth && (n.style.border = `${Math.max(1, i(t.lineWidth))}px solid ${t.line}`), t.geom === "ellipse" && (n.style.borderRadius = "50%"), t.geom === "roundRect" && (n.style.borderRadius = "12px"), t.image) {
		let e = document.createElement("img");
		e.src = t.image, e.alt = "", e.style.width = "100%", e.style.height = "100%", e.style.objectFit = "fill", n.append(e);
	}
	if (t.table && n.append(Be(t)), t.paras.length) {
		let e = document.createElement("div");
		e.className = "oe-tx", e.style.justifyContent = t.anchor === "ctr" ? "center" : t.anchor === "b" ? "flex-end" : "flex-start";
		for (let n of t.paras) e.append(ze(n));
		n.append(e);
	}
	e.append(n);
}
function ze(e) {
	let t = document.createElement("p");
	if (t.style.textAlign = e.align, t.style.marginTop = e.before ? c(e.before / 100 * (96 / 72)) : "0", t.style.marginBottom = e.after ? c(e.after / 100 * (96 / 72)) : "0", e.line > 0 && e.line < 10 ? t.style.lineHeight = String(e.line) : e.line >= 10 && (t.style.lineHeight = c(e.line * (96 / 72))), e.left && (t.style.paddingLeft = c(i(e.left))), e.indent && (t.style.textIndent = c(i(e.indent))), e.bullet) {
		let n = document.createElement("span");
		n.className = "oe-mark", n.textContent = e.bullet, t.append(n);
	}
	for (let n of e.runs) {
		if (n.text === "\n") {
			t.append(document.createElement("br"));
			continue;
		}
		let e = document.createElement("span");
		e.textContent = n.text;
		let r = /[\u3400-\u9fff]/.test(n.text) ? n.ea || n.latin : n.latin || n.ea;
		r && (e.style.fontFamily = `"${r}", sans-serif`), e.style.fontSize = c(s(n.size || 1800)), e.style.fontWeight = n.bold ? "700" : "400", e.style.fontStyle = n.italic ? "italic" : "normal", e.style.color = n.color;
		let i = [n.underline ? "underline" : "", n.strike ? "line-through" : ""].filter(Boolean).join(" ");
		i && (e.style.textDecoration = i), t.append(e);
	}
	return t;
}
function Be(e) {
	let t = document.createElement("table");
	t.className = "oe-ptable";
	let n = e.table;
	if (!n) return t;
	for (let e of n.rows) {
		let n = document.createElement("tr");
		e.height && (n.style.height = c(i(e.height)));
		for (let t of e.cells) {
			let e = document.createElement("td");
			e.colSpan = t.span, t.fill && (e.style.background = t.fill);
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
	let t = A(e, "ppt/presentation.xml");
	if (!t) throw Error("不是有效的 PPT 文档");
	let n = M(A(e, "ppt/theme/theme1.xml")), r = v(t).documentElement, i = S(r, "sldSz"), a = T(i, "cx", 12192e3), o = T(i, "cy", 6858e3), s = O(A(e, "ppt/_rels/presentation.xml.rels"), "ppt"), c = [];
	for (let t of C(S(r, "sldIdLst"), "sldId")) {
		let r = s.get(y(t));
		r && c.push(He(e, n, r.target));
	}
	return {
		width: a,
		height: o,
		slides: c,
		theme: n
	};
}
function He(e, t, n) {
	let r = v(A(e, n)).documentElement, i = O(A(e, ge(n)), _e(n)), a = [...i.values()].find((e) => e.type.includes("slideLayout"))?.target ?? "", o = a ? v(A(e, a)).documentElement : null, s = a ? O(A(e, ge(a)), _e(a)) : /* @__PURE__ */ new Map(), c = [...s.values()].find((e) => e.type.includes("slideMaster"))?.target ?? "", l = c ? v(A(e, c)).documentElement : null, u = {
		zip: e,
		theme: t,
		map: De(S(l, "clrMap")),
		rels: i
	}, d = W(S(r, "cSld"), u) || W(S(o, "cSld"), {
		...u,
		rels: s
	}) || W(S(l, "cSld"), {
		...u,
		rels: /* @__PURE__ */ new Map()
	}) || "#ffffff", f = [], p = S(S(r, "cSld"), "spTree");
	return p && Ue(p, u, o, f), {
		background: d,
		shapes: f
	};
}
function W(e, t) {
	let n = S(e, "bg");
	if (!n) return "";
	let r = R(S(S(n, "bgPr"), "solidFill"), t.theme, t.map);
	if (r) return r;
	let i = S(n, "bgRef");
	return i ? R(i, t.theme, t.map) || "#ffffff" : "";
}
function Ue(e, t, n, r) {
	for (let i of e.children) i.localName === "sp" || i.localName === "cxnSp" ? r.push(We(i, t, n)) : i.localName === "pic" ? r.push(Ge(i, t)) : i.localName === "graphicFrame" ? r.push(Ke(i, t)) : i.localName === "grpSp" && r.push(qe(i, t, n));
}
function We(e, t, n) {
	let r = S(e, "spPr"), i = S(S(S(e, "nvSpPr"), "nvPr"), "ph"), a = i ? tt(n, x(i, "type"), x(i, "idx")) : null, o = G(S(r, "xfrm") ?? S(S(a, "spPr"), "xfrm")), s = S(e, "style"), c = R(S(r, "solidFill"), t.theme, t.map) || nt(s, t), l = it(S(r, "gradFill"), t), u = S(r, "ln"), d = R(S(u, "solidFill"), t.theme, t.map) || rt(s, t);
	return {
		box: o,
		geom: x(S(r, "prstGeom"), "prst") || "rect",
		fill: S(r, "noFill") ? "" : c,
		gradient: l,
		line: S(u, "noFill") ? "" : d,
		lineWidth: T(u, "w", d ? 12700 : 0),
		image: "",
		anchor: x(S(S(e, "txBody"), "bodyPr"), "anchor") || "t",
		paras: Ye(S(e, "txBody"), t, s),
		table: null,
		children: []
	};
}
function Ge(e, t) {
	let n = S(e, "spPr"), r = w(e, "blip"), i = t.rels.get(x(r, "embed")), a = "";
	if (i) {
		let e = t.zip.get(i.target);
		if (e) {
			let t = new Uint8Array(e.byteLength);
			t.set(e);
			let n = i.target.endsWith(".png") ? "image/png" : i.target.endsWith(".gif") ? "image/gif" : "image/jpeg";
			a = URL.createObjectURL(new Blob([t], { type: n }));
		}
	}
	return {
		box: G(S(n, "xfrm")),
		geom: "rect",
		fill: "",
		gradient: "",
		line: "",
		lineWidth: 0,
		image: a,
		anchor: "t",
		paras: [],
		table: null,
		children: []
	};
}
function Ke(e, t) {
	let n = S(e, "xfrm"), r = w(e, "tbl"), i = r ? Je(r, t) : null;
	return {
		box: G(n),
		geom: "rect",
		fill: "",
		gradient: "",
		line: "",
		lineWidth: 0,
		image: "",
		anchor: "t",
		paras: [],
		table: i,
		children: []
	};
}
function qe(e, t, n) {
	let r = S(S(e, "grpSpPr"), "xfrm"), i = G(r), a = S(r, "chOff"), o = S(r, "chExt"), s = [];
	Ue(e, t, n, s);
	let c = T(o, "cx") ? i.w / T(o, "cx") : 1, l = T(o, "cy") ? i.h / T(o, "cy") : 1;
	for (let e of s) e.box.x = i.x + (e.box.x - T(a, "x")) * c, e.box.y = i.y + (e.box.y - T(a, "y")) * l, e.box.w *= c, e.box.h *= l;
	return {
		box: i,
		geom: "rect",
		fill: "",
		gradient: "",
		line: "",
		lineWidth: 0,
		image: "",
		anchor: "t",
		paras: [],
		table: null,
		children: s
	};
}
function Je(e, t) {
	let n = C(S(e, "tblGrid"), "gridCol").map((e) => T(e, "w")), r = [];
	for (let n of C(e, "tr")) {
		let e = [];
		for (let r of C(n, "tc")) x(r, "hMerge") === "1" || x(r, "vMerge") === "1" || e.push({
			paras: Ye(S(r, "txBody"), t, null),
			fill: R(S(S(r, "tcPr"), "solidFill"), t.theme, t.map),
			span: Math.max(1, T(r, "gridSpan", 1))
		});
		r.push({
			height: T(n, "h"),
			cells: e
		});
	}
	return {
		cols: n,
		rows: r
	};
}
function Ye(e, t, n) {
	if (!e) return [];
	let r = x(S(n, "fontRef"), "idx"), i = [], a = 1;
	for (let n of C(e, "p")) {
		let e = S(n, "pPr"), o = S(e, "defRPr"), s = Ze(e, a);
		s ? a += 1 : a = 1;
		let c = [];
		for (let e of n.children) {
			if (e.localName === "br" || e.localName.endsWith(":br")) {
				c.push(Xe());
				continue;
			}
			if (e.localName !== "r" && e.localName !== "fld" && !e.localName.endsWith(":r") && !e.localName.endsWith(":fld")) continue;
			let n = S(e, "rPr") ?? o;
			c.push({
				text: S(e, "t")?.textContent ?? "",
				size: T(n, "sz", T(o, "sz", 1800)),
				bold: x(n, "b") === "1" || x(o, "b") === "1",
				italic: x(n, "i") === "1" || x(o, "i") === "1",
				underline: !!(x(n, "u") && x(n, "u") !== "none"),
				strike: x(n, "strike") === "sngStrike" || x(n, "strike") === "dblStrike",
				color: R(S(n, "solidFill"), t.theme, t.map) || R(S(o, "solidFill"), t.theme, t.map) || "#000000",
				latin: x(S(n, "latin"), "typeface") || (r === "major" ? t.theme.majorLatin : t.theme.minorLatin),
				ea: x(S(n, "ea"), "typeface") || (r === "major" ? t.theme.majorEa : t.theme.minorEa)
			});
		}
		i.push({
			align: et(x(e, "algn")),
			before: Qe(S(e, "spcBef")),
			after: Qe(S(e, "spcAft")),
			line: $e(S(e, "lnSpc")),
			left: T(e, "marL"),
			indent: T(e, "indent"),
			bullet: s,
			runs: c
		});
	}
	return i;
}
function Xe() {
	return {
		text: "\n",
		size: 1800,
		bold: !1,
		italic: !1,
		underline: !1,
		strike: !1,
		color: "#000",
		latin: "",
		ea: ""
	};
}
function Ze(e, t) {
	if (!e || S(e, "buNone")) return "";
	let n = x(S(e, "buChar"), "char");
	if (n) return n;
	let r = x(S(e, "buAutoNum"), "type");
	return r ? r.includes("AlphaLc") ? `${String.fromCharCode(96 + (t - 1) % 26 + 1)}.` : r.includes("AlphaUc") ? `${String.fromCharCode(64 + (t - 1) % 26 + 1)}.` : `${t}.` : "";
}
function Qe(e) {
	if (!e) return 0;
	let t = S(e, "spcPts");
	return t ? T(t, "val") : 0;
}
function $e(e) {
	if (!e) return 0;
	let t = S(e, "spcPct");
	if (t) return T(t, "val") / 1e5;
	let n = S(e, "spcPts");
	return n ? T(n, "val") / 100 : 0;
}
function et(e) {
	return e === "ctr" ? "center" : e === "r" ? "right" : e === "just" ? "justify" : "left";
}
function G(e) {
	let t = S(e, "off"), n = S(e, "ext");
	return {
		x: T(t, "x"),
		y: T(t, "y"),
		w: T(n, "cx"),
		h: T(n, "cy"),
		rot: T(e, "rot"),
		flipH: x(e, "flipH") === "1",
		flipV: x(e, "flipV") === "1"
	};
}
function tt(e, t, n) {
	if (!e) return null;
	let r = S(S(e, "cSld"), "spTree");
	if (!r) return null;
	for (let e of C(r, "sp")) {
		let r = S(S(S(e, "nvSpPr"), "nvPr"), "ph");
		if (r && (n && x(r, "idx") === n || !n && x(r, "type") === t || t && x(r, "type") === t && x(r, "idx") === n)) return e;
	}
	return null;
}
function nt(e, t) {
	let n = S(e, "fillRef");
	return !n || x(n, "idx") === "0" ? "" : R(n, t.theme, t.map);
}
function rt(e, t) {
	let n = S(e, "lnRef");
	return !n || x(n, "idx") === "0" ? "" : R(n, t.theme, t.map);
}
function it(e, t) {
	if (!e) return "";
	let n = C(S(e, "gsLst"), "gs").map((e) => `${R(e, t.theme, t.map)} ${Math.round(T(e, "pos") / 1e3)}%`);
	return n.length < 2 ? n[0]?.split(" ")[0] ?? "" : `linear-gradient(${T(S(e, "lin"), "ang") / 6e4 + 90}deg, ${n.join(", ")})`;
}
//#endregion
//#region src/word/style.ts
var K = {
	style: "none",
	size: 0,
	color: ""
};
function at() {
	return {
		top: { ...K },
		right: { ...K },
		bottom: { ...K },
		left: { ...K }
	};
}
function ot() {
	return {
		ascii: "",
		ea: "",
		size: 0,
		bold: !1,
		italic: !1,
		underline: "",
		strike: !1,
		color: "",
		highlight: "",
		shade: "",
		vert: "",
		spacing: 0,
		caps: !1,
		smallCaps: !1,
		vanish: !1
	};
}
function st() {
	return {
		align: "left",
		before: 0,
		after: 0,
		line: 0,
		lineRule: "auto",
		left: 0,
		right: 0,
		first: 0,
		hanging: 0,
		shade: "",
		borders: at(),
		pageBreakBefore: !1,
		numId: "",
		ilvl: 0,
		run: ot()
	};
}
function ct(e, t) {
	let n = st();
	n.run.size = 21, n.run.ascii = t.minorLatin, n.run.ea = t.minorEa;
	let r = /* @__PURE__ */ new Map();
	if (e) {
		let i = v(e).documentElement, a = S(i, "docDefaults");
		q(n.run, S(S(a, "rPrDefault"), "rPr"), t), dt(n, S(S(a, "pPrDefault"), "pPr"), t);
		for (let e of C(i, "style")) {
			let t = x(e, "styleId");
			t && r.set(t, {
				id: t,
				type: x(e, "type"),
				basedOn: x(S(e, "basedOn"), "val"),
				pPr: S(e, "pPr"),
				rPr: S(e, "rPr")
			});
		}
	}
	let i = {
		nums: /* @__PURE__ */ new Map(),
		abstracts: /* @__PURE__ */ new Map()
	};
	return {
		defaults: n,
		para: (e) => {
			let i = ht(n), a = ut(r, e || "Normal");
			for (let e of a) dt(i, e.pPr, t), q(i.run, e.rPr, t);
			return i;
		},
		run: (e) => {
			let n = ot();
			for (let i of ut(r, e)) q(n, i.rPr, t);
			return n;
		},
		level: (e, t) => {
			let n = i.nums.get(e);
			return n ? i.abstracts.get(n)?.get(t) ?? null : null;
		},
		attachNumbering(e) {
			vt(e, i);
		}
	};
}
function lt(e, t) {
	e.attachNumbering?.(t);
}
function ut(e, t) {
	let n = [], r = /* @__PURE__ */ new Set(), i = t;
	for (; i && !r.has(i);) {
		r.add(i);
		let t = e.get(i);
		if (!t) break;
		n.push(t), i = t.basedOn;
	}
	return n.reverse();
}
function dt(e, t, n) {
	if (!t) return;
	let r = x(S(t, "jc"), "val");
	r && (e.align = _t(r));
	let i = S(t, "spacing");
	i && (x(i, "before") && (e.before = T(i, "before")), x(i, "after") && (e.after = T(i, "after")), x(i, "line") && (e.line = T(i, "line")), x(i, "lineRule") && (e.lineRule = x(i, "lineRule")));
	let a = S(t, "ind");
	a && ((x(a, "left") || x(a, "start")) && (e.left = T(a, "left", T(a, "start"))), (x(a, "right") || x(a, "end")) && (e.right = T(a, "right", T(a, "end"))), x(a, "firstLine") && (e.first = T(a, "firstLine")), x(a, "hanging") && (e.hanging = T(a, "hanging")));
	let o = S(t, "shd");
	o && (e.shade = mt(o, n));
	let s = S(t, "pBdr");
	s && (e.borders = ft(s, n));
	let c = E(t, "pageBreakBefore");
	c !== void 0 && (e.pageBreakBefore = c);
	let l = S(t, "numPr");
	if (l) {
		let t = x(S(l, "numId"), "val");
		t && (e.numId = t), x(S(l, "ilvl"), "val") && (e.ilvl = T(S(l, "ilvl"), "val"));
	}
	q(e.run, S(t, "rPr"), n);
}
function q(e, t, n) {
	if (!t) return;
	let r = S(t, "rFonts");
	if (r) {
		let t = x(r, "ascii") || x(r, "hAnsi") || be(n, x(r, "asciiTheme") || x(r, "hAnsiTheme")), i = x(r, "eastAsia") || be(n, x(r, "eastAsiaTheme"));
		t && (e.ascii = t), i && (e.ea = i);
	}
	let i = x(S(t, "sz"), "val") || x(S(t, "szCs"), "val");
	i && (e.size = Number(i));
	let a = E(t, "b") ?? E(t, "bCs");
	a !== void 0 && (e.bold = a);
	let o = E(t, "i") ?? E(t, "iCs");
	o !== void 0 && (e.italic = o);
	let s = S(t, "u");
	if (s) {
		let t = x(s, "val") || "single";
		e.underline = t === "none" ? "" : t;
	}
	let c = E(t, "strike");
	c !== void 0 && (e.strike = c), E(t, "dstrike") && (e.strike = !0);
	let l = we(S(t, "color"), n);
	l && (e.color = l);
	let u = x(S(t, "highlight"), "val");
	u && (e.highlight = u === "none" ? "" : u);
	let d = S(t, "shd");
	d && (e.shade = mt(d, n));
	let f = x(S(t, "vertAlign"), "val");
	f && (e.vert = f), x(S(t, "spacing"), "val") && (e.spacing = T(S(t, "spacing"), "val"));
	let p = E(t, "caps");
	p !== void 0 && (e.caps = p);
	let m = E(t, "smallCaps");
	m !== void 0 && (e.smallCaps = m);
	let h = E(t, "vanish");
	h !== void 0 && (e.vanish = h);
}
function ft(e, t) {
	return {
		top: J(S(e, "top"), t),
		right: J(S(e, "right"), t),
		bottom: J(S(e, "bottom"), t),
		left: J(S(e, "left"), t)
	};
}
function J(e, t) {
	if (!e) return { ...K };
	let n = x(e, "val") || "single";
	return n === "nil" || n === "none" ? { ...K } : {
		style: n,
		size: T(e, "sz", 4),
		color: pt(e, t)
	};
}
function pt(e, t) {
	let n = x(e, "themeColor");
	if (n) return xe(P(t, n), x(e, "themeTint"), x(e, "themeShade"));
	let r = x(e, "color");
	return !r || r === "auto" ? "#000000" : F(r);
}
function mt(e, t) {
	let n = x(e, "fill");
	return n && n !== "auto" ? we(e, t) || `#${n.replace("#", "")}` : we(e, t);
}
function ht(e) {
	return {
		...e,
		borders: {
			top: { ...e.borders.top },
			right: { ...e.borders.right },
			bottom: { ...e.borders.bottom },
			left: { ...e.borders.left }
		},
		run: { ...e.run }
	};
}
function gt(e) {
	return { ...e };
}
function _t(e) {
	return e === "center" ? "center" : e === "right" || e === "end" ? "right" : e === "both" || e === "distribute" ? "justify" : "left";
}
function vt(e, t) {
	if (!e) return;
	let n = v(e).documentElement;
	for (let e of C(n, "abstractNum")) {
		let n = x(e, "abstractNumId"), r = /* @__PURE__ */ new Map();
		for (let t of C(e, "lvl")) {
			let e = T(t, "ilvl"), n = S(S(t, "pPr"), "ind");
			r.set(e, {
				start: T(S(t, "start"), "val", 1),
				format: x(S(t, "numFmt"), "val") || "decimal",
				text: x(S(t, "lvlText"), "val") || `%${e + 1}.`,
				left: T(n, "left", T(n, "start")),
				hanging: T(n, "hanging"),
				font: x(S(S(t, "rPr"), "rFonts"), "ascii")
			});
		}
		t.abstracts.set(n, r);
	}
	for (let e of C(n, "num")) t.nums.set(x(e, "numId"), x(S(e, "abstractNumId"), "val"));
}
var yt = {
	yellow: "#ffff00",
	green: "#00ff00",
	cyan: "#00ffff",
	magenta: "#ff00ff",
	blue: "#0000ff",
	red: "#ff0000",
	darkBlue: "#000080",
	darkCyan: "#008080",
	darkGreen: "#008000",
	darkMagenta: "#800080",
	darkRed: "#800000",
	darkYellow: "#808000",
	darkGray: "#808080",
	lightGray: "#c0c0c0",
	black: "#000000",
	white: "#ffffff"
};
function bt(e) {
	return yt[e] ?? "";
}
function xt(e, t) {
	return t === "bullet" ? "" : t === "lowerLetter" ? St(e, !1) : t === "upperLetter" ? St(e, !0) : t === "lowerRoman" ? Ct(e).toLowerCase() : t === "upperRoman" ? Ct(e) : t === "chineseCounting" || t === "chineseCountingThousand" || t === "ideographTraditional" ? wt(e) : t === "decimalEnclosedCircle" || t === "decimalEnclosedCircleChinese" ? Tt(e) : String(e);
}
function St(e, t) {
	let n = Math.max(1, e), r = "";
	for (; n > 0;) --n, r = String.fromCharCode((t ? 65 : 97) + n % 26) + r, n = Math.floor(n / 26);
	return r;
}
function Ct(e) {
	let t = [
		[1e3, "M"],
		[900, "CM"],
		[500, "D"],
		[400, "CD"],
		[100, "C"],
		[90, "XC"],
		[50, "L"],
		[40, "XL"],
		[10, "X"],
		[9, "IX"],
		[5, "V"],
		[4, "IV"],
		[1, "I"]
	], n = Math.max(1, e), r = "";
	for (let [e, i] of t) for (; n >= e;) r += i, n -= e;
	return r;
}
function wt(e) {
	let t = [
		"零",
		"一",
		"二",
		"三",
		"四",
		"五",
		"六",
		"七",
		"八",
		"九"
	];
	if (e <= 10) return e === 10 ? "十" : t[e] ?? String(e);
	if (e < 20) return `十${t[e - 10]}`;
	if (e < 100) {
		let n = Math.floor(e / 10), r = e % 10;
		return `${t[n]}十${r ? t[r] : ""}`;
	}
	return String(e);
}
function Tt(e) {
	return e >= 1 && e <= 20 ? String.fromCharCode(9312 + e - 1) : String(e);
}
function Et(e) {
	let t = e.charCodeAt(0);
	return t === 61623 || e === "" ? "•" : t === 61550 || e === "" ? "■" : t === 61607 ? "▪" : e === "o" || t === 61551 ? "○" : e || "•";
}
//#endregion
//#region src/word/paint.ts
function Dt(e) {
	let t = document.createElement("div");
	t.className = "oe-word";
	for (let n of e.sections) {
		let e = kt(n.blocks);
		for (let i of e) {
			let e = document.createElement("article");
			e.className = "oe-page", e.style.width = c(r(n.width)), e.style.minHeight = c(r(n.height)), e.style.padding = `${c(r(n.margin.top))} ${c(r(n.margin.right))} ${c(r(n.margin.bottom))} ${c(r(n.margin.left))}`, n.header.length && e.append(Ot(n.header, "oe-header", n.margin.header));
			let a = document.createElement("div");
			a.className = "oe-body", n.columns > 1 && (a.style.columnCount = String(n.columns), a.style.columnGap = c(r(n.columnGap)));
			for (let e of i) a.append(jt(e));
			e.append(a), n.footer.length && e.append(Ot(n.footer, "oe-footer", n.margin.footer)), t.append(e);
		}
	}
	return t;
}
function Ot(e, t, n) {
	let i = document.createElement("div");
	i.className = t, i.style.marginTop = t === "oe-footer" ? c(r(Math.max(0, n))) : "0";
	for (let t of e) i.append(jt(t));
	return i;
}
function kt(e) {
	let t = [[]];
	for (let n of e) n.kind === "p" ? At(n.para).forEach((e, n) => {
		n > 0 && t.push([]), t[t.length - 1].push({
			kind: "p",
			para: e
		});
	}) : t[t.length - 1].push(n);
	return t.filter((e) => e.length);
}
function At(e) {
	let t = [{
		...e,
		runs: []
	}];
	for (let n of e.runs) {
		if (n.br === "page") {
			t.push({
				...e,
				marker: "",
				runs: []
			});
			continue;
		}
		t[t.length - 1].runs.push(n);
	}
	return t;
}
function jt(e) {
	return e.kind === "table" ? Lt(e.table) : Mt(e.para);
}
function Mt(e) {
	let t = document.createElement("p");
	if (t.className = "oe-p", Nt(t, e.look), e.marker) {
		let n = document.createElement("span");
		n.className = "oe-mark", n.textContent = e.marker, t.append(n);
	}
	for (let n of e.runs) t.append(Pt(n));
	return t;
}
function Nt(e, t) {
	e.style.textAlign = t.align, e.style.marginTop = c(r(t.before)), e.style.marginBottom = c(r(t.after)), e.style.marginLeft = c(r(t.left)), e.style.marginRight = c(r(t.right));
	let n = t.hanging ? -t.hanging : t.first;
	n && (e.style.textIndent = c(r(n))), t.line && (t.lineRule === "exact" || t.lineRule === "atLeast" ? e.style.lineHeight = c(r(t.line)) : e.style.lineHeight = String(t.line / 240)), t.shade && (e.style.background = t.shade), Y(e, "borderTop", t.borders.top), Y(e, "borderRight", t.borders.right), Y(e, "borderBottom", t.borders.bottom), Y(e, "borderLeft", t.borders.left);
}
function Pt(e) {
	if (e.image) {
		let t = document.createElement("img");
		return t.src = e.image, t.alt = "", e.imageWidth && (t.style.width = c(i(e.imageWidth))), e.imageHeight && (t.style.height = c(i(e.imageHeight))), t;
	}
	if (e.br === "line") return document.createElement("br");
	let t = e.href ? document.createElement("a") : document.createElement("span");
	return e.href && t instanceof HTMLAnchorElement && (t.href = e.href, t.target = "_blank", t.rel = "noreferrer"), t.textContent = e.tab ? "	" : e.text, Ft(t, e.look, e.text), t;
}
function Ft(e, t, n) {
	let i = /[\u3400-\u9fff]/.test(n), a = [i ? t.ea || t.ascii : t.ascii || t.ea, i ? t.ascii : t.ea].filter(Boolean).map((e) => `"${e}"`).join(", ");
	a && (e.style.fontFamily = `${a}, sans-serif`), t.size && (e.style.fontSize = c(o(t.size))), e.style.fontWeight = t.bold ? "700" : "400", e.style.fontStyle = t.italic ? "italic" : "normal";
	let s = [t.underline ? "underline" : "", t.strike ? "line-through" : ""].filter(Boolean).join(" ");
	s && (e.style.textDecoration = s), t.underline === "double" && (e.style.textDecorationStyle = "double"), t.underline === "dotted" && (e.style.textDecorationStyle = "dotted"), (t.underline === "dash" || t.underline === "dashed") && (e.style.textDecorationStyle = "dashed"), t.underline === "wave" && (e.style.textDecorationStyle = "wavy"), t.color && (e.style.color = t.color);
	let l = t.highlight ? bt(t.highlight) : t.shade;
	l && (e.style.background = l), t.vert === "superscript" && (e.style.verticalAlign = "super"), t.vert === "subscript" && (e.style.verticalAlign = "sub"), t.spacing && (e.style.letterSpacing = c(r(t.spacing))), t.caps && (e.style.textTransform = "uppercase"), t.smallCaps && (e.style.fontVariant = "small-caps"), It(e) && (e.style.whiteSpace = "pre");
}
function It(e) {
	return e.textContent === "	";
}
function Lt(e) {
	let t = document.createElement("table");
	t.className = "oe-table", e.width && (t.style.width = c(r(e.width))), e.indent && (t.style.marginLeft = c(r(e.indent))), e.align === "center" && (t.style.marginLeft = t.style.marginRight = "auto"), e.align === "right" && (t.style.marginLeft = "auto");
	let n = document.createElement("tbody"), i = e.rows.map(() => []);
	return e.rows.forEach((t, a) => {
		let o = document.createElement("tr");
		t.height && (o.style.height = c(r(t.height)));
		let s = 0;
		for (let n of t.cells) {
			for (; i[a][s];) s += 1;
			if (n.vMerge === "continue") {
				s += n.span;
				continue;
			}
			let t = document.createElement("td");
			t.colSpan = n.span;
			let l = 1;
			if (n.vMerge === "restart") for (let t = a + 1; t < e.rows.length; t++) {
				let n = e.rows[t].cells.find((n, r) => Rt(e.rows[t].cells, r) === s);
				if (!n || n.vMerge !== "continue") break;
				l += 1;
			}
			t.rowSpan = l;
			for (let e = 0; e < l; e++) for (let t = 0; t < n.span; t++) i[a + e][s + t] = 1;
			n.width && (t.style.width = c(r(n.width))), n.shade && (t.style.background = n.shade), t.style.verticalAlign = n.valign === "center" ? "middle" : n.valign === "bottom" ? "bottom" : "top", Y(t, "borderTop", n.borders.top), Y(t, "borderRight", n.borders.right), Y(t, "borderBottom", n.borders.bottom), Y(t, "borderLeft", n.borders.left);
			for (let e of n.paras) t.append(jt(e));
			o.append(t), s += n.span;
		}
		n.append(o);
	}), t.append(n), t;
}
function Rt(e, t) {
	let n = 0;
	for (let r = 0; r < t; r++) n += e[r].span;
	return n;
}
function Y(e, t, n) {
	if (!n.style || n.style === "none") return;
	let r = Math.max(1, Math.round(n.size / 8 * (96 / 72))), i = n.style === "double" ? "double" : n.style.includes("dash") || n.style.includes("dot") ? "dashed" : "solid";
	e.style[t] = `${r}px ${i} ${n.color || "#000"}`;
}
//#endregion
//#region src/word/read.ts
function zt(e) {
	let t = M(A(e, "word/theme/theme1.xml")), n = ct(A(e, "word/styles.xml"), t);
	lt(n, A(e, "word/numbering.xml"));
	let r = O(A(e, "word/_rels/document.xml.rels"), "word"), i = A(e, "word/document.xml");
	if (!i) throw Error("不是有效的 Word 文档");
	let a = S(v(i).documentElement, "body");
	if (!a) throw Error("Word 文档没有正文");
	let o = /* @__PURE__ */ new Map(), s = [], c = X();
	for (let i of D(a)) if (i.localName === "p") {
		let a = Z(i, n, t, e, r, o);
		a.look.pageBreakBefore && c.blocks.length && (s.push(c), c = X()), c.blocks.push({
			kind: "p",
			para: a
		});
		let l = S(S(i, "pPr"), "sectPr");
		l && (Bt(c, l, e, r, n, t, o), s.push(c), c = X());
	} else i.localName === "tbl" ? c.blocks.push({
		kind: "table",
		table: $(i, n, t, e, r, o)
	}) : i.localName === "sectPr" && Bt(c, i, e, r, n, t, o);
	return (c.blocks.length || !s.length) && s.push(c), {
		sections: s,
		theme: t
	};
}
function X() {
	return {
		width: 11906,
		height: 16838,
		margin: {
			top: 1440,
			right: 1440,
			bottom: 1440,
			left: 1440,
			header: 720,
			footer: 720
		},
		columns: 1,
		columnGap: 720,
		blocks: [],
		header: [],
		footer: []
	};
}
function Bt(e, t, n, r, i, a, o) {
	let s = S(t, "pgSz");
	s && (e.width = T(s, "w", e.width), e.height = T(s, "h", e.height));
	let c = S(t, "pgMar");
	c && (e.margin = {
		top: T(c, "top", e.margin.top),
		right: T(c, "right", e.margin.right),
		bottom: T(c, "bottom", e.margin.bottom),
		left: T(c, "left", e.margin.left),
		header: T(c, "header", e.margin.header),
		footer: T(c, "footer", e.margin.footer)
	});
	let l = S(t, "cols");
	l && (e.columns = Math.max(1, T(l, "num", 1)), e.columnGap = T(l, "space", 720)), e.header = Vt(n, r, y(S(t, "headerReference")), i, a, o), e.footer = Vt(n, r, y(S(t, "footerReference")), i, a, o);
}
function Vt(e, t, n, r, i, a) {
	let o = t.get(n);
	if (!o) return [];
	let s = A(e, o.target);
	if (!s) return [];
	let c = O(A(e, ge(o.target)), _e(o.target)), l = v(s).documentElement, u = [];
	for (let t of D(l)) t.localName === "p" && u.push({
		kind: "p",
		para: Z(t, r, i, e, c, a)
	}), t.localName === "tbl" && u.push({
		kind: "table",
		table: $(t, r, i, e, c, a)
	});
	return u;
}
function Z(e, t, n, r, i, a) {
	let o = S(e, "pPr"), s = x(S(o, "pStyle"), "val"), c = ht(t.para(s));
	dt(c, o, n);
	let l = Wt(c, t, a), u = [];
	return Ht(e, c.run, "", t, n, r, i, u), {
		look: c,
		marker: l,
		runs: u
	};
}
function Ht(e, t, n, r, i, a, o, s) {
	for (let c of D(e)) {
		if (c.localName === "hyperlink") {
			let e = o.get(y(c));
			Ht(c, t, e?.mode === "External" ? e.target : x(c, "anchor") ? `#${x(c, "anchor")}` : n, r, i, a, o, s);
			continue;
		}
		if (c.localName === "del" || c.localName === "moveFrom") continue;
		if (c.localName === "ins" || c.localName === "moveTo" || c.localName === "smartTag" || c.localName === "customXml") {
			Ht(c, t, n, r, i, a, o, s);
			continue;
		}
		if (c.localName !== "r") continue;
		let e = S(c, "rPr"), l = gt(t), u = x(S(e, "rStyle"), "val");
		if (u && Object.assign(l, r.run(u)), q(l, e, i), !l.vanish) {
			n && !l.color && (l.color = "#0563c1"), n && !l.underline && (l.underline = "single");
			for (let e of c.children) if (e.localName === "t") s.push(Q(e.textContent ?? "", l, n));
			else if (e.localName === "tab") s.push({
				...Q("", l, n),
				tab: !0
			});
			else if (e.localName === "br" || e.localName === "cr") s.push({
				...Q("", l, n),
				br: x(e, "type") === "page" ? "page" : "line"
			});
			else if (e.localName === "lastRenderedPageBreak") s.push({
				...Q("", l, n),
				br: "page"
			});
			else if (e.localName === "drawing" || e.localName === "pict" || e.localName === "object") {
				let t = Ut(e, a, o);
				t && s.push({
					...Q("", l, n),
					...t
				});
				let c = w(e, "txbxContent");
				if (c) for (let e of C(c, "p")) {
					let t = Z(e, r, i, a, o, /* @__PURE__ */ new Map());
					for (let e of t.runs) s.push(e);
				}
			} else e.localName === "sym" && s.push(Q(Gt(x(e, "char")), l, n));
		}
	}
}
function Q(e, t, n) {
	return {
		text: e,
		look: t,
		href: n,
		image: "",
		imageWidth: 0,
		imageHeight: 0,
		br: "",
		tab: !1
	};
}
function Ut(e, t, n) {
	let r = x(w(e, "blip"), "embed") || y(w(e, "imagedata")), i = n.get(r);
	if (!i) return null;
	let a = t.get(i.target);
	if (!a) return null;
	let o = w(e, "extent"), s = o ? Number(x(o, "cx") || "0") : 0, c = o ? Number(x(o, "cy") || "0") : 0, l = new Uint8Array(a.byteLength);
	l.set(a);
	let u = i.target.endsWith(".png") ? "image/png" : i.target.endsWith(".gif") ? "image/gif" : i.target.endsWith(".webp") ? "image/webp" : "image/jpeg";
	return {
		image: URL.createObjectURL(new Blob([l], { type: u })),
		imageWidth: s,
		imageHeight: c
	};
}
function $(e, t, n, r, i, a) {
	let o = S(e, "tblPr"), s = S(o, "tblW"), c = x(s, "type") === "dxa" || !x(s, "type") ? T(s, "w") : 0, l = S(o, "tblBorders") ? ft(S(o, "tblBorders"), n) : at(), u = [];
	for (let o of C(e, "tr")) {
		let e = T(S(S(o, "trPr"), "trHeight"), "val"), s = [];
		for (let e of C(o, "tc")) {
			let o = S(e, "tcPr"), c = [];
			for (let o of D(e)) o.localName === "p" && c.push({
				kind: "p",
				para: Z(o, t, n, r, i, a)
			}), o.localName === "tbl" && c.push({
				kind: "table",
				table: $(o, t, n, r, i, a)
			});
			let u = S(o, "tcBorders") ? ft(S(o, "tcBorders"), n) : l;
			s.push({
				paras: c,
				span: Math.max(1, T(S(o, "gridSpan"), "val", 1)),
				vMerge: x(S(o, "vMerge"), "val") || (S(o, "vMerge") ? "continue" : ""),
				width: T(S(o, "tcW"), "w"),
				shade: S(o, "shd") ? mt(S(o, "shd"), n) : "",
				borders: u,
				valign: x(S(o, "vAlign"), "val") || "top"
			});
		}
		u.push({
			height: e,
			cells: s
		});
	}
	return {
		width: c,
		indent: T(S(o, "tblInd"), "w"),
		align: x(S(o, "jc"), "val"),
		borders: l,
		rows: u
	};
}
function Wt(e, t, n) {
	if (!e.numId || e.numId === "0") return "";
	let r = t.level(e.numId, e.ilvl);
	if (!r) return "";
	let i = n.get(e.numId) ?? [];
	for (; i.length <= e.ilvl;) i.push(0);
	i[e.ilvl] = (i[e.ilvl] || r.start - 1) + 1;
	for (let t = e.ilvl + 1; t < i.length; t++) i[t] = 0;
	return n.set(e.numId, i), r.format === "bullet" ? Et(r.text) : r.text.replace(/%(\d)/g, (n, r) => {
		let a = Number(r) - 1, o = t.level(e.numId, a);
		return xt(i[a] || o?.start || 1, o?.format || "decimal");
	});
}
function Gt(e) {
	let t = parseInt(e, 16);
	return Number.isFinite(t) ? String.fromCharCode(t) : "";
}
//#endregion
//#region src/index.ts
function Kt(e, t) {
	let n = e.toLowerCase();
	if (n.endsWith(".docx")) return "docx";
	if (n.endsWith(".xlsx")) return "xlsx";
	if (n.endsWith(".pptx")) return "pptx";
	if (n.endsWith(".pdf")) return "pdf";
	if (!t) return null;
	let r = new Uint8Array(t.slice(0, 5));
	if (r[0] === 37 && r[1] === 80 && r[2] === 68 && r[3] === 70) return "pdf";
	try {
		let e = k(t);
		if (j(e, "word/document.xml")) return "docx";
		if (j(e, "xl/workbook.xml")) return "xlsx";
		if (j(e, "ppt/presentation.xml")) return "pptx";
	} catch {
		return null;
	}
	return null;
}
async function qt(e, t, n) {
	e.replaceChildren();
	let r = document.createElement("div");
	r.className = "oe";
	let i = document.createElement("div");
	i.className = "oe-bar";
	let a = document.createElement("span");
	a.className = "oe-name", a.textContent = n;
	let o = document.createElement("span"), s = 1, c = document.createElement("div");
	c.className = "oe-stage";
	let l = (e) => {
		s = Math.min(2, Math.max(.5, Math.round((s + e) * 10) / 10)), c.style.zoom = String(s), o.textContent = `${Math.round(s * 100)}%`;
	};
	i.append(a, Jt("缩小", () => l(-.1)), o, Jt("放大", () => l(.1))), l(0), r.append(i, c), e.append(r);
	try {
		let e = Kt(n, t);
		if (!e) throw Error("只支持 docx、xlsx、pptx、pdf");
		if (e === "docx") c.append(Dt(zt(k(t))));
		else if (e === "xlsx") c.append(ue(Me(k(t))));
		else if (e === "pptx") c.append(Ie(Ve(k(t))));
		else {
			let { paintPdf: e } = await import("./pdf-Byg46pKi.js");
			c.append(await e(t));
		}
	} catch (e) {
		let t = document.createElement("p");
		t.className = "oe-error", t.textContent = e instanceof Error ? e.message : "预览失败", c.replaceChildren(t);
	}
}
function Jt(e, t) {
	let n = document.createElement("button");
	return n.type = "button", n.textContent = e, n.addEventListener("click", t), n;
}
//#endregion
export { Kt as kindOf, qt as mountPreview };
