import type { Confidence, Level } from '../data/schema';

export const LEVEL_NAMES: Record<Level, string> = { world: 'World', romania: 'Romania', bucharest: 'Bucharest' };

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  projection: 'Projection',
  estimate: 'Estimate',
  speculative: 'Speculative',
};

/** Compact, never NaN: callers pass finite numbers only. */
export function formatValue(v: number): string {
  const abs = Math.abs(v);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return v.toLocaleString('en-US', { maximumFractionDigits: digits });
}

const compact = (digits: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: digits });
const COMPACT_2 = compact(2);
const COMPACT_1 = compact(1);
const COMPACT_0 = compact(0);

/** Short axis label such as "8.7B", "-123K" or "0.03": 2 decimals under 10, 1 above, none from 100 up in the suffix unit. */
export function formatCompact(v: number): string {
  let out = Math.abs(v) < 10 ? COMPACT_2.format(v) : COMPACT_1.format(v);
  if (Math.abs(parseFloat(out)) >= 100) out = COMPACT_0.format(v);
  return out === '-0' ? '0' : out;
}
