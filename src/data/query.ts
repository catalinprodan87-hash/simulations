import { YEARS } from './schema';
import type { FutureId, Headline, IndicatorPoint, Level, SimulationData, Year } from './schema';

/** One point of an indicator, or undefined when the indicator, level, future or year is absent. */
export function getIndicator(
  d: SimulationData,
  future: FutureId,
  level: Level,
  indicator: string,
  year: Year,
): IndicatorPoint | undefined {
  const series = d.futures[future]?.indicators.find((s) => s.level === level && s.indicator === indicator);
  return series?.values[String(year)];
}

/** 15 entries, 2026 to 2040; undefined where there is no data. */
export function getSeries(d: SimulationData, future: FutureId, level: Level, indicator: string): (IndicatorPoint | undefined)[] {
  return YEARS.map((y) => getIndicator(d, future, level, indicator, y));
}

export function getHeadlines(d: SimulationData, future: FutureId, level: Level, year: Year): Headline[] {
  return (d.futures[future]?.headlines ?? []).filter((h) => h.level === level && h.year === year);
}

export function getCharacterUpdate(d: SimulationData, future: FutureId, charId: string, year: Year): string | undefined {
  return d.futures[future]?.characters.find((c) => c.id === charId)?.years[String(year)];
}

export type Arrow = '↑' | '↓' | '→' | '';

/** Direction against the previous year; a change under 1% counts as flat. Empty when either value is missing. */
export function trendArrow(previous: number | undefined, current: number | undefined): Arrow {
  if (previous === undefined || current === undefined) return '';
  const change = current - previous;
  if (change === 0) return '→';
  if (previous === 0) return change > 0 ? '↑' : '↓';
  if (Math.abs(change / previous) < 0.01) return '→';
  return change > 0 ? '↑' : '↓';
}
