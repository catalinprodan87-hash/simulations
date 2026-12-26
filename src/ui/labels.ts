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

/** Population-mix age bands: those of JOB/AGE_BANDS plus children, with an en dash. Keyed by the strings in population-mix.json. */
export const POP_AGE_LABELS: Record<string, string> = { '0-17': '0–17', ...AGE_BAND_LABELS };

/** Population-mix job keys: the job families plus the ones only the mix uses. */
export const POP_JOB_LABELS: Record<string, string> = {
  ...JOB_FAMILY_LABELS,
  child: 'A child',
  unemployed: 'Unemployed',
  home: 'Looking after the home',
  creative: 'Creative work',
};

/** Moods in population-mix.json, worst to best. */
export const MOOD_LABELS: Record<string, string> = { low: 'low', ok: 'ok', good: 'good' };

/** Display names for assumption themes; any theme not listed falls back to its id turned into words. */
export const THEME_LABELS: Record<string, string> = {
  driver: 'Main drivers',
  baseline: 'The starting point',
  ai: 'Artificial intelligence',
  jobs: 'Jobs and work',
  'wealth-inequality': 'Wealth and inequality',
  natality: 'Births and family size',
  health: 'Health',
  'way-of-living': 'Daily life',
  'social-life': 'Social life',
  happiness: 'Happiness',
  politics: 'Politics',
  conflict: 'Conflict and security',
  energy: 'Energy',
  climate: 'Climate',
  migration: 'Migration',
  'cities-housing': 'Cities and housing',
  education: 'Education',
  technology: 'Technology',
};

export function themeLabel(id: string): string {
  return THEME_LABELS[id] ?? id.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** A number with its unit: "6.5%", "22,370 USD (2021 PPP)". Only a percent sign hugs the number. */
export function withUnit(value: number, unit: string): string {
  const n = formatValue(value);
  if (!unit) return n;
  return unit === '%' ? `${n}%` : `${n} ${unit}`;
}
