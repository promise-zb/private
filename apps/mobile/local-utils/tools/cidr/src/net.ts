import { containsCidr, overlapCidr } from 'cidr-tools';
import { readCidr } from './cover';

export const netSide = {
  internal: 'internal',
  external: 'external',
  mixed: 'mixed',
} as const;

export type NetSide = (typeof netSide)[keyof typeof netSide];

export const netMessage: Record<NetSide, string> = {
  internal: '内网',
  external: '非内网',
  mixed: '内外都有',
};

const privateNets = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', 'fc00::/7'];

function touches(range: string, cidr: string): 'inside' | 'cross' | 'apart' {
  try {
    if (containsCidr(range, cidr)) return 'inside';
    if (overlapCidr(range, cidr) || containsCidr(cidr, range)) return 'cross';
  } catch {
    return 'apart';
  }
  return 'apart';
}

export function netSideOf(value: string): NetSide | null {
  const cidr = readCidr(value);
  if (!cidr) return null;
  let inside = false;
  let cross = false;
  for (const range of privateNets) {
    const hit = touches(range, cidr);
    if (hit === 'inside') inside = true;
    if (hit === 'cross') cross = true;
  }
  if (cross) return netSide.mixed;
  if (inside) return netSide.internal;
  return netSide.external;
}
