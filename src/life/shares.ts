/* The shares of the three futures in a drawn world, for reading. Small, so that the first page need not carry the model. */
import { FUTURE_IDS, type FutureId } from '../data/years';

/** The shares of a year in whole percent that add up to 100. */
export function wholeShares(weights: Record<FutureId, number>): Record<FutureId, number> {
  const whole = Object.fromEntries(FUTURE_IDS.map((f) => [f, Math.floor(100 * weights[f])])) as Record<FutureId, number>;
  const rest = 100 - FUTURE_IDS.reduce((sum, f) => sum + whole[f], 0);
  for (const f of [...FUTURE_IDS].sort((a, b) => 100 * weights[b] - whole[b] - (100 * weights[a] - whole[a])).slice(0, rest)) whole[f]++;
  return whole;
}
