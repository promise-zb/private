import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { expandMetro, metroLegend, type MetroData } from './metro';

describe('metro', () => {
  it('expands a packed line and station', () => {
    const metro = expandMetro({
      lines: [['1号线', '#00AB39', 1000, 2000, 1600, 2100]],
      stations: [['罗湖', '1号线', 3200, 3400]],
    });
    expect(metro.lines[0]?.points).toEqual([100, 200, 160, 210]);
    expect(metro.lines[0]?.color).toBe('#00AB39');
    expect(metro.stations[0]).toEqual({ name: '罗湖', lines: '1号线', x: 320, y: 340 });
    expect(metroLegend(metro.lines).map((item) => item.name)).toEqual(['1号线']);
  });

  it('keeps Shenzhen lines and known stations on the city map', () => {
    const text = readFileSync(new URL('./metro_data.js', import.meta.url), 'utf8');
    const data = JSON.parse(text.replace(/^export default /, '').replace(/;\s*$/, '')) as MetroData;
    const metro = expandMetro(data);
    const names = metroLegend(metro.lines).map((item) => item.name);
    expect(names).toContain('1号线');
    expect(names).toContain('6号线支线');
    expect(names).toContain('2号线、8号线');
    expect(metro.lines.every((line) => line.color.startsWith('#'))).toBe(true);
    expect(metro.stations.length).toBeGreaterThan(250);
    const luohu = metro.stations.find((station) => station.name === '罗湖');
    const windowStation = metro.stations.find((station) => station.name === '世界之窗');
    const chegongmiao = metro.stations.find((station) => station.name === '车公庙');
    expect(luohu?.lines).toBe('1号线');
    expect(luohu?.x).toBeGreaterThan(280);
    expect(luohu?.x).toBeLessThan(430);
    expect(luohu?.y).toBeGreaterThan(280);
    expect(luohu?.y).toBeLessThan(420);
    expect(windowStation?.lines).toContain('1号线');
    expect(windowStation?.lines).toContain('2号线');
    expect(windowStation?.x).toBeGreaterThan(140);
    expect(windowStation?.x).toBeLessThan(260);
    expect(chegongmiao?.lines).toBe('1号线、7号线、9号线、11号线');
  });
});
