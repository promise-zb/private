import { describe, expect, it } from 'vitest'
import {
  zoomButtonFactor,
  zoomSensitivityDefault,
  zoomSensitivityMax,
  zoomSensitivityMin,
  zoomWheelFactor,
} from './zoom'

describe('zoom sensitivity', () => {
  it('starts a bit faster than the previous slow zoom and stays adjustable', () => {
    const previousWheel = Math.exp(48 * 0.0011)
    const previousButton = 1.18
    expect(zoomWheelFactor(48, zoomSensitivityDefault)).toBeGreaterThan(previousWheel)
    expect(zoomWheelFactor(48, zoomSensitivityDefault)).toBeLessThan(1.12)
    expect(zoomButtonFactor(zoomSensitivityDefault)).toBeGreaterThan(previousButton)
    expect(zoomButtonFactor(zoomSensitivityDefault)).toBeLessThan(1.3)
    expect(zoomWheelFactor(48, zoomSensitivityMax)).toBeGreaterThan(
      zoomWheelFactor(48, zoomSensitivityDefault),
    )
    expect(zoomButtonFactor(zoomSensitivityMin)).toBeGreaterThan(1.05)
    expect(zoomButtonFactor(zoomSensitivityMin)).toBeLessThan(previousButton)
  })
})
