const PX = 96;

export function twipToPx(twip: number): number {
  return (twip / 1440) * PX;
}

export function emuToPx(emu: number): number {
  return (emu / 914400) * PX;
}

export function ptToPx(pt: number): number {
  return (pt * PX) / 72;
}

export function halfPointToPx(half: number): number {
  return ptToPx(half / 2);
}

export function hundredthPtToPx(value: number): number {
  return ptToPx(value / 100);
}

export function eighthPtToPx(value: number): number {
  return ptToPx(value / 8);
}

export function px(value: number): string {
  return `${Math.round(value * 100) / 100}px`;
}
