export const parcelScale = 50;

export const parcelFill = ['#e9ffbe', '#ffff73'] as const;
export const parcelStroke = ['#38aa00', '#e69800'] as const;

export type PackedParcel = [string, number, ...number[]];

export function coord(parcel: PackedParcel, index: number) {
  const value = parcel[index];
  return typeof value === 'number' ? value : 0;
}

export function pointInParcel(x: number, y: number, parcel: PackedParcel) {
  let inside = false;
  let index = 2;
  while (index < parcel.length) {
    const count = coord(parcel, index);
    index += 1;
    const end = index + count * 2;
    for (let cursor = index, previous = end - 2; cursor < end; previous = cursor, cursor += 2) {
      const x1 = coord(parcel, previous);
      const y1 = coord(parcel, previous + 1);
      const x2 = coord(parcel, cursor);
      const y2 = coord(parcel, cursor + 1);
      if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
    }
    index = end;
  }
  return inside;
}
