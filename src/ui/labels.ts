import type { AgeBand, Confidence, IncomeBand, JobFamily, Level } from '../data/schema';

export const LEVEL_NAMES: Record<Level, string> = { world: 'World', romania: 'Romania', bucharest: 'Bucharest' };

/** Your 2040: where the reader lives. World archetypes describe someone outside Romania, Romania ones outside Bucharest. */
export const PLACE_CHOICES: Record<Level, string> = {
  world: 'Elsewhere in the world',
  romania: 'Romania, outside Bucharest',
  bucharest: 'Bucharest',
};
/** The same places inside a sentence: "…aged 30–44 today, elsewhere in the world". */
export const PLACE_PHRASES: Record<Level, string> = {
  world: 'elsewhere in the world',
  romania: 'in Romania, outside Bucharest',
  bucharest: 'in Bucharest',
};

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

/** Age bands are the person's age in 2026; shown with an en dash. */
export const AGE_BAND_LABELS: Record<AgeBand, string> = { '18-29': '18–29', '30-44': '30–44', '45-59': '45–59', '60+': '60+' };

export const JOB_FAMILY_LABELS: Record<JobFamily, string> = {
  office: 'Office and admin',
  tech: 'Tech and IT',
  trades: 'Skilled trades and factory',
  transport: 'Transport and logistics',
  care: 'Health and care',
  education: 'Teaching and education',
  services: 'Shops, hotels and services',
  public: 'Public sector',
  farming: 'Farming',
  student: 'Student',
  retired: 'Retired',
};

export const INCOME_BAND_LABELS: Record<IncomeBand, string> = {
  low: 'Low income',
  'lower-middle': 'Lower-middle income',
  middle: 'Middle income',
  'upper-middle': 'Upper-middle income',
  high: 'High income',
};
