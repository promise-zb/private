import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { expandRoads, roadLimit, type PackedRoad } from './roads';

describe('roads', () => {
  it('shows finer streets as the view gets closer', () => {
    expect(roadLimit(500)).toBe(0);
    expect(roadLimit(200)).toBe(1);
    expect(roadLimit(90)).toBe(2);
    expect(roadLimit(60)).toBe(3);
    expect(roadLimit(40)).toBe(4);
  });

  it('expands a packed road and keeps a street point', () => {
    const lines = expandRoads([
      ['北环大道', 0, 1000, 2000, 1600, 2100],
      ['石岩街道', 8, 1800, 1900],
    ]);
    expect(lines.map((item) => item.name)).toEqual(['北环大道', '石岩街道']);
    expect(lines[0]?.points).toEqual([100, 200, 160, 210]);
    expect(lines[0]?.labelX).toBeCloseTo(130);
    expect(lines[0]?.labelY).toBeCloseTo(205);
    expect(lines[1]?.rank).toBe(8);
    expect(lines[1]?.labelX).toBe(180);
    expect(lines[1]?.labelY).toBe(190);
  });

  it('keeps village lanes beside 上屋大道', () => {
    const text = readFileSync(new URL('./road_data.js', import.meta.url), 'utf8');
    const roads = JSON.parse(text.replace(/^export default /, '').replace(/;\s*$/, '')) as PackedRoad[];
    const lanes = roads.filter((road) => road[1] === 4);
    expect(lanes.length).toBeGreaterThan(10000);
    const near = lanes.some((road) => {
      for (let index = 2; index + 1 < road.length; index += 2) {
        const x = Number(road[index]) / 10;
        const y = Number(road[index + 1]) / 10;
        if (Math.abs(x - 161) < 6 && Math.abs(y - 189) < 6) return true;
      }
      return false;
    });
    expect(near).toBe(true);
  });
});
