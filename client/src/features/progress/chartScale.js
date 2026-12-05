/**
 * Picks a clean y-axis for minutes: ticks every 15, 30, 60 or 120 min so the
 * labels read as "30 min", "1 h", "2 h" instead of odd numbers.
 */
const STEPS = [15, 30, 60, 120, 180, 240];

export function niceMinuteScale(maxValue, maxTicks = 4) {
  const step = STEPS.find((s) => Math.ceil(maxValue / s) <= maxTicks) || STEPS[STEPS.length - 1];
  const top = Math.max(step, Math.ceil(maxValue / step) * step);
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return { max: top, ticks };
}

/** Axis label: 0, 30 min, 1 h, 1.5 h */
export function minuteTick(value) {
  if (value === 0) return '0';
  if (value < 60) return `${value} min`;
  return `${Number((value / 60).toFixed(1))} h`;
}
