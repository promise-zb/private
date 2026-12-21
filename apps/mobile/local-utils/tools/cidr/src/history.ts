import { readCidr } from './cover';

export const historyKey = 'local-utils.cidr.history';
const historyLimit = 30;

export function loadHistory(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const list: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const cidr = readCidr(item);
      if (!cidr || list.includes(cidr)) continue;
      list.push(cidr);
    }
    return list;
  } catch {
    return [];
  }
}

export function saveHistory(current: readonly string[], value: string): string[] {
  const cidr = readCidr(value);
  if (!cidr) return [...current];
  return [cidr, ...current.filter((item) => item !== cidr)].slice(0, historyLimit);
}
