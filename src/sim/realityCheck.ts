export type RealityBadge = 'close' | 'off' | 'way-off';

export const CLOSE_MAX = 0.05;
export const OFF_MAX = 0.15;

/**
 * How close a simulated value was to what actually happened: error within 5% close, within 15% off, else way-off.
 * The error is relative; when the actual is 0 it is absolute (0.05 / 0.15), since a relative error is meaningless.
 * Undefined when either value is not a finite number.
 */
export function realityBadge(simulated: number, actual: number): RealityBadge | undefined {
  if (!Number.isFinite(simulated) || !Number.isFinite(actual)) return undefined;
  const diff = Math.abs(simulated - actual);
  // Rounded so that an exact boundary such as 1.05 vs 1 (5.000000000000004% in floating point) is not misjudged.
  const error = Math.round((actual === 0 ? diff : diff / Math.abs(actual)) * 1e9) / 1e9;
  if (error <= CLOSE_MAX) return 'close';
  if (error <= OFF_MAX) return 'off';
  return 'way-off';
}
