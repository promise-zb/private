export const placeScale = 10;

export type PackedPlace = [string, number, number];

export interface PlaceLabel {
  name: string;
  x: number;
  y: number;
}

export function expandPlaces(places: PackedPlace[]) {
  const labels: PlaceLabel[] = [];
  for (const place of places) {
    const name = place[0];
    const x = place[1];
    const y = place[2];
    if (!name || typeof x !== 'number' || typeof y !== 'number') continue;
    labels.push({ name, x: x / placeScale, y: y / placeScale });
  }
  return labels;
}
