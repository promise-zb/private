import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { expandPlaces, type PackedPlace } from './places';

function loadPlaces() {
  const text = readFileSync(new URL('./place_data.js', import.meta.url), 'utf8');
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  return JSON.parse(text.slice(start, end + 1)) as PackedPlace[];
}

describe('place labels', () => {
  it('marks communities and schools such as 达利花园', () => {
    const labels = expandPlaces(loadPlaces());
    const garden = labels.find((item) => item.name === '达利花园');
    const school = labels.find((item) => item.name === '利锦小学');
    expect(labels.length).toBeGreaterThan(5000);
    expect(garden?.x).toBeGreaterThan(70);
    expect(garden?.x).toBeLessThan(85);
    expect(garden?.y).toBeGreaterThan(230);
    expect(garden?.y).toBeLessThan(250);
    expect(school?.x).toBeGreaterThan(70);
    expect(school?.y).toBeGreaterThan(230);
  });
});
