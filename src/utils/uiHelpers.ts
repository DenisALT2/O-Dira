export function computeSliderPercent(value: number, min: number, max: number): number {
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) return 0;
  const pct = ((value - min) / span) * 100;
  return Math.max(0, Math.min(100, pct));
}

export function stepSliderValue(
  current: number,
  min: number,
  max: number,
  step: number,
  direction: -1 | 1,
  multiplier = 1
): number {
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
  const raw = current + direction * safeStep * multiplier;
  const clamped = Math.max(min, Math.min(max, raw));
  // Round to step decimal precision to prevent floating-point drift (e.g. 0.30000000000000004)
  const stepStr = String(safeStep);
  const decimals = stepStr.includes('.') ? stepStr.split('.')[1].length : 0;
  return Number(clamped.toFixed(decimals));
}
