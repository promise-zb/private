export function parseXml(xml: string): Document {
  // r:id 和元素自己的 id 会撞名。解析前改成 relId，浏览器和测试环境都读得到。
  const normalized = xml.replace(/(\s)r:id=/g, '$1relId=');
  return new DOMParser().parseFromString(normalized, 'application/xml');
}

export function relId(el: Element | null | undefined): string {
  return attr(el, 'relId') || attr(el, 'r:id');
}

function localName(name: string): string {
  const colon = name.indexOf(':');
  return colon >= 0 ? name.slice(colon + 1) : name;
}

export function attr(el: Element | null | undefined, name: string): string {
  if (!el) return '';
  for (const item of el.attributes) {
    if (localName(item.localName) === name || localName(item.name) === name) return item.value;
  }
  return '';
}

export function child(el: Element | null | undefined, name: string): Element | null {
  if (!el) return null;
  for (const node of el.children) {
    if (localName(node.localName) === name) return node;
  }
  return null;
}

export function children(el: Element | null | undefined, name: string): Element[] {
  if (!el) return [];
  return [...el.children].filter((node) => localName(node.localName) === name);
}

export function first(el: Element | null | undefined, name: string): Element | null {
  if (!el) return null;
  if (localName(el.localName) === name) return el;
  for (const node of el.children) {
    const found = first(node, name);
    if (found) return found;
  }
  return null;
}

export function textOf(el: Element | null | undefined): string {
  return el?.textContent ?? '';
}

export function num(el: Element | null | undefined, name: string, fallback = 0): number {
  const raw = attr(el, name);
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export function flag(el: Element | null | undefined, name: string): boolean | undefined {
  const node = child(el, name);
  if (!node) return undefined;
  const value = attr(node, 'val');
  if (!value) return true;
  return value !== '0' && value !== 'false' && value !== 'off';
}

/** 展开 AlternateContent、sdt、ins，跳过删除痕迹以外的包装。 */
export function parts(el: Element): Element[] {
  const out: Element[] = [];
  for (const node of el.children) {
    const name = node.localName;
    if (localName(name) === 'AlternateContent') {
      const pick = child(node, 'Fallback') ?? child(node, 'Choice');
      if (pick) out.push(...parts(pick));
      continue;
    }
    if (name === 'sdt') {
      const content = child(node, 'sdtContent');
      if (content) out.push(...parts(content));
      continue;
    }
    if (
      name === 'smartTag' ||
      name === 'customXml' ||
      name === 'hyperlink' ||
      name === 'ins' ||
      name === 'del' ||
      name === 'moveFrom' ||
      name === 'moveTo'
    ) {
      out.push(node);
      continue;
    }
    out.push(node);
  }
  return out;
}

export type Rel = { target: string; type: string; mode: string };

export function readRels(xml: string, base: string): Map<string, Rel> {
  const map = new Map<string, Rel>();
  if (!xml) return map;
  const root = parseXml(xml).documentElement;
  for (const node of children(root, 'Relationship')) {
    const id = attr(node, 'Id');
    const target = attr(node, 'Target');
    if (!id || !target) continue;
    map.set(id, {
      target: resolvePath(base, target),
      type: attr(node, 'Type'),
      mode: attr(node, 'TargetMode'),
    });
  }
  return map;
}

export function resolvePath(base: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = `${base}/${target}`.split('/');
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

export function relsPath(part: string): string {
  const slash = part.lastIndexOf('/');
  const dir = slash >= 0 ? part.slice(0, slash) : '';
  const file = slash >= 0 ? part.slice(slash + 1) : part;
  return `${dir ? `${dir}/` : ''}_rels/${file}.rels`;
}

export function dirOf(part: string): string {
  const slash = part.lastIndexOf('/');
  return slash >= 0 ? part.slice(0, slash) : '';
}
