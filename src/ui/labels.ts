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

const COMPACT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

/** Short axis label such as "8.7B" or "-150K". */
export const formatCompact = (v: number): string => COMPACT.format(v);
