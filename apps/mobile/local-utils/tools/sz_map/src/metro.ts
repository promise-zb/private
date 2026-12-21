export type PackedMetroLine = [string, string, ...number[]];
export type PackedStation = [string, string, number, number];

export interface MetroLine {
  name: string;
  color: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  points: number[];
}

export interface MetroStation {
  name: string;
  lines: string;
  x: number;
  y: number;
}

export interface MetroData {
  lines: PackedMetroLine[];
  stations: PackedStation[];
}

export const metroScale = 10;

function lineOrder(name: string) {
  const value = Number.parseInt(name, 10);
  return (Number.isFinite(value) ? value : 99) + (name.includes('支线') ? 0.5 : 0);
}

function readLine(line: PackedMetroLine, index: number) {
  const value = line[index];
  return typeof value === 'number' ? value : 0;
}

export function expandMetro(data: MetroData) {
  const lines: MetroLine[] = [];
  for (const line of data.lines) {
    const points: number[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let index = 2; index + 1 < line.length; index += 2) {
      const x = readLine(line, index) / metroScale;
      const y = readLine(line, index + 1) / metroScale;
      points.push(x, y);
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    if (points.length < 4) continue;
    lines.push({
      name: String(line[0]),
      color: String(line[1]),
      minX,
      minY,
      maxX,
      maxY,
      points,
    });
  }
  const stations: MetroStation[] = [];
  for (const station of data.stations) {
    if (!station[0]) continue;
    stations.push({
      name: station[0],
      lines: station[1],
      x: station[2] / metroScale,
      y: station[3] / metroScale,
    });
  }
  return { lines, stations };
}

export function metroLegend(lines: MetroLine[]) {
  const seen = new Map<string, string>();
  for (const line of lines) {
    if (!seen.has(line.name)) seen.set(line.name, line.color);
  }
  return [...seen]
    .map(([name, color]) => ({ name, color }))
    .sort((a, b) => {
      return lineOrder(a.name) - lineOrder(b.name) || a.name.localeCompare(b.name, 'zh');
    });
}
