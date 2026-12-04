export type RealityBadge = 'close' | 'off' | 'way-off';

export const CLOSE_MAX = 0.05;
export const OFF_MAX = 0.15;
/** When the actual value is 0 a relative error is meaningless, so this absolute error counts as close. */
export const ZERO_ACTUAL_TOLERANCE = 0.05;

/** How close a simulated value was to what actually happened: within 5% close, within 15% off, else way-off. */
export function realityBadge(simulated: number, actual: number): RealityBadge {
  if (actual === 0) return Math.abs(simulated) <= ZERO_ACTUAL_TOLERANCE ? 'close' : 'way-off';
  // Rounded so that exact-boundary cases such as 115 vs 100 are not lost to floating point noise.
  const error = Math.round((Math.abs(simulated - actual) / Math.abs(actual)) * 1e9) / 1e9;
  if (error <= CLOSE_MAX) return 'close';
  if (error <= OFF_MAX) return 'off';
  return 'way-off';
}
