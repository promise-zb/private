import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pointInParcel, type PackedParcel } from './cadastral';

const square: PackedParcel = ['t', 0, 4, 0, 0, 10, 0, 10, 10, 0, 10];

function loadParcels(): PackedParcel[] {
  const text = readFileSync(new URL('./parcels.js', import.meta.url), 'utf8');
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  return JSON.parse(text.slice(start, end + 1)) as PackedParcel[];
}

describe('cadastral parcels', () => {
  it('keeps the downloaded parcel layer', () => {
    const parcels = loadParcels();
    expect(parcels.length).toBeGreaterThan(140000);
    expect(parcels.some((item) => item[0] === 'A711-0473')).toBe(true);
    const house = parcels.find((item) => item[0] === 'A717-0311');
    expect(house?.slice(2, 12)).toEqual([5, 8092, 9357, 8088, 9357, 8088, 9363, 8092, 9363, 8092]);
  });

  it('hits the inside of a parcel ring', () => {
    expect(pointInParcel(5, 5, square)).toBe(true);
    expect(pointInParcel(20, 20, square)).toBe(false);
  });
});
