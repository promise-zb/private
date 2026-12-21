import { containsCidr, normalizeCidr, overlapCidr, parseCidr } from 'cidr-tools';

export const coverStatus = {
  same: 'same',
  covers: 'covers',
  covered: 'covered',
  overlap: 'overlap',
  apart: 'apart',
} as const;

export type CoverStatus = (typeof coverStatus)[keyof typeof coverStatus];

export const coverMessage: Record<CoverStatus, string> = {
  same: '相同',
  covers: '覆盖',
  covered: '被覆盖',
  overlap: '部分重叠',
  apart: '不重叠',
};

export interface CoverRow {
  cidr: string;
  status: CoverStatus;
}

export function readCidr(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const parsed = parseCidr(text);
    if (!parsed.prefixPresent) return null;
    return normalizeCidr(parsed.cidr);
  } catch {
    return null;
  }
}

export function compareCover(base: string, other: string): CoverStatus {
  const forward = containsCidr(base, other);
  const backward = containsCidr(other, base);
  if (forward && backward) return coverStatus.same;
  if (forward) return coverStatus.covers;
  if (backward) return coverStatus.covered;
  if (overlapCidr(base, other)) return coverStatus.overlap;
  return coverStatus.apart;
}

export function compareCovers(base: string, others: readonly string[]): CoverRow[] {
  const source = readCidr(base);
  if (!source) return [];
  const rows: CoverRow[] = [];
  const seen = new Set<string>();
  for (const item of others) {
    const cidr = readCidr(item);
    if (!cidr || seen.has(cidr)) continue;
    seen.add(cidr);
    rows.push({ cidr, status: compareCover(source, cidr) });
  }
  return rows;
}
