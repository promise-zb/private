export const zoomSensitivityMin = 20;
export const zoomSensitivityMax = 100;
export const zoomSensitivityDefault = 48;
export const zoomWheelRate = 0.00004;
export const zoomButtonRate = 0.0045;

function clampSensitivity(sensitivity: number) {
  if (sensitivity < zoomSensitivityMin) return zoomSensitivityMin;
  if (sensitivity > zoomSensitivityMax) return zoomSensitivityMax;
  return sensitivity;
}

export function zoomWheelFactor(pixels: number, sensitivity: number) {
  const step = Math.max(-48, Math.min(48, pixels));
  return Math.exp(step * zoomWheelRate * clampSensitivity(sensitivity));
}

export function zoomButtonFactor(sensitivity: number) {
  return Math.exp(zoomButtonRate * clampSensitivity(sensitivity));
}
