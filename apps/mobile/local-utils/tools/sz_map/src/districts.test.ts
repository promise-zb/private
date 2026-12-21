import { describe, expect, it } from 'vitest';
import {
  cadastralScale,
  latLngToSvg,
  mapScaleDenominator,
  overlayMaxZoomFor,
  scaleBar,
  svgToLatLng,
} from './districts';

describe('scale bar', () => {
  it('uses kilometres for the whole city and metres when zoomed in', () => {
    const city = scaleBar(0, 500, 780, 780);
    const close = scaleBar(180, 16, 25, 1000);
    expect(city.label.endsWith('公里')).toBe(true);
    expect(city.px).toBeGreaterThan(40);
    expect(city.px).toBeLessThanOrEqual(140);
    expect(close.label.endsWith('米')).toBe(true);
    expect(close.meters).toBeLessThan(1000);
    expect(close.px).toBeGreaterThan(40);
    expect(close.px).toBeLessThanOrEqual(140);
  });

  it('maps the drawing coordinates back onto Shenzhen', () => {
    const [lat, lon] = svgToLatLng(76.4, 241.6);
    expect(lon).toBeGreaterThan(113.8);
    expect(lon).toBeLessThan(114);
    expect(lat).toBeGreaterThan(22.5);
    expect(lat).toBeLessThan(22.7);
    const [x, y] = latLngToSvg(lat, lon);
    expect(x).toBeCloseTo(76.4, 5);
    expect(y).toBeCloseTo(241.6, 5);
  });
});

describe('map scale', () => {
  it('stops the overlay at a 10 metre scale bar', () => {
    const zoom = overlayMaxZoomFor(140);
    const barMeters = (lat: number) => mapScaleDenominator(zoom, lat) * 0.00028 * 140;
    expect(mapScaleDenominator(17, 22.6)).toBeGreaterThan(cadastralScale);
    expect(mapScaleDenominator(18, 22.6)).toBeLessThanOrEqual(cadastralScale);
    expect(mapScaleDenominator(zoom, 22.6)).toBeLessThanOrEqual(cadastralScale);
    expect(barMeters(22.87)).toBeGreaterThanOrEqual(10);
    expect(barMeters(22.4)).toBeLessThan(20);
  });
});
