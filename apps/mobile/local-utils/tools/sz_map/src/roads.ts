export type PackedRoad = [string, number, ...number[]];

export const roadScale = 10;

export interface RoadLine {
  name: string;
  rank: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  labelX: number;
  labelY: number;
  length: number;
  points: number[];
}

export function roadLimit(viewWidth: number) {
  if (viewWidth > 340) return 0;
  if (viewWidth > 160) return 1;
  if (viewWidth > 70) return 2;
  if (viewWidth > 48) return 3;
  return 4;
}

function readRoad(road: PackedRoad, index: number) {
  const value = road[index];
  return typeof value === 'number' ? value : 0;
}

export function expandRoads(roads: PackedRoad[]) {
  const lines: RoadLine[] = [];
  for (const road of roads) {
    const rank = readRoad(road, 1);
    const points: number[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let index = 2; index + 1 < road.length; index += 2) {
      const x = readRoad(road, index) / roadScale;
      const y = readRoad(road, index + 1) / roadScale;
      points.push(x, y);
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    if (rank >= 8 ? points.length < 2 : points.length < 4) continue;
    let length = 0;
    for (let index = 2; index + 1 < points.length; index += 2) {
      length += Math.hypot(
        (points[index] ?? 0) - (points[index - 2] ?? 0),
        (points[index + 1] ?? 0) - (points[index - 1] ?? 0),
      );
    }
    let walked = 0;
    let labelX = points[0] ?? 0;
    let labelY = points[1] ?? 0;
    const half = length / 2;
    for (let index = 2; index + 1 < points.length; index += 2) {
      const x1 = points[index - 2] ?? 0;
      const y1 = points[index - 1] ?? 0;
      const x2 = points[index] ?? 0;
      const y2 = points[index + 1] ?? 0;
      const span = Math.hypot(x2 - x1, y2 - y1);
      if (walked + span < half) {
        walked += span;
        continue;
      }
      const share = span === 0 ? 0 : (half - walked) / span;
      labelX = x1 + (x2 - x1) * share;
      labelY = y1 + (y2 - y1) * share;
      break;
    }
    lines.push({
      name: String(road[0]),
      rank,
      minX,
      minY,
      maxX,
      maxY,
      labelX,
      labelY,
      length,
      points,
    });
  }
  return lines;
}
