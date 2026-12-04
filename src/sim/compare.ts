import { getIndicator } from '../data/query';
import { FUTURE_IDS } from '../data/schema';
import type { Level, SimulationData, Year } from '../data/schema';

export type Difference = { indicator: string; spread: number };

/**
 * The n indicators whose values differ most across the 3 futures at this level and year,
 * by spread = (max - min) / the largest absolute value across the futures (0 to 2, no blow-up when values
 * straddle zero). Indicators missing in any future, or zero in all of them, are skipped.
 */
export function biggestDifferences(d: SimulationData, level: Level, year: Year, n: number): Difference[] {
  const out: Difference[] = [];
  for (const def of d.manifest.indicators) {
    const values = FUTURE_IDS.map((f) => getIndicator(d, f, level, def.id, year)?.value);
    if (values.some((v) => v === undefined || !Number.isFinite(v))) continue;
    const nums = values as number[];
    const scale = Math.max(...nums.map(Math.abs));
    if (scale < 1e-9) continue;
    out.push({ indicator: def.id, spread: (Math.max(...nums) - Math.min(...nums)) / scale });
  }
  return out.sort((a, b) => b.spread - a.spread).slice(0, Math.max(0, n));
}
