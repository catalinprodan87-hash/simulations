import { FIRST_YEAR, YEARS } from './schema';
import type { Character, Confidence, FutureId, Headline, IndicatorDef, IndicatorPoint, Level, SimulationData, Year } from './schema';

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

/** Indicators present at this level in any future, in manifest order. */
export function indicatorsAtLevel(d: SimulationData, level: Level): IndicatorDef[] {
  const present = new Set(
    Object.values(d.futures).flatMap((f) => f.indicators.filter((s) => s.level === level).map((s) => s.indicator)),
  );
  return d.manifest.indicators.filter((i) => present.has(i.id));
}

export function indicatorListed(d: SimulationData, level: Level, id: string): boolean {
  return Object.values(d.futures).some((f) => f.indicators.some((s) => s.level === level && s.indicator === id));
}

export const sourceTitle = (d: SimulationData, id: string | undefined): string | undefined =>
  id === undefined ? undefined : d.sources.find((s) => s.id === id)?.title;

export const assumptionText = (d: SimulationData, id: string | undefined): string | undefined =>
  id === undefined ? undefined : d.assumptions.find((a) => a.id === id)?.text;

export const assumptionReasoning = (d: SimulationData, id: string | undefined): string | undefined =>
  id === undefined ? undefined : d.assumptions.find((a) => a.id === id)?.reasoning;

/** A character's age in the given year. */
export const ageIn = (c: Character, year: Year): number => c.age2026 + year - FIRST_YEAR;

/** True from the year the person dies (in this future) onwards. */
export const diedBy = (c: Character, year: Year): boolean => c.diedYear !== undefined && year >= c.diedYear;

/** "Name, 44", or "Name, died 2032 aged 46" once the person has died. */
export const nameAndAge = (c: Character, year: Year): string =>
  c.diedYear !== undefined && diedBy(c, year) ? `${c.name}, died ${c.diedYear} aged ${ageIn(c, c.diedYear)}` : `${c.name}, ${ageIn(c, year)}`;

/** How many values cite each source id: baseline, every future's indicator values and the reality-check rows. */
export function sourceUsage(d: SimulationData): Map<string, number> {
  const usage = new Map<string, number>();
  const count = (id: string | undefined) => id !== undefined && usage.set(id, (usage.get(id) ?? 0) + 1);
  d.baseline?.values.forEach((v) => count(v.source));
  Object.values(d.futures).forEach((f) => f.indicators.forEach((s) => Object.values(s.values).forEach((p) => count(p.source))));
  d.realityCheck.forEach((r) => count(r.source));
  return usage;
}

/** How many numbers carry each confidence label: the baseline plus every future's indicator values. */
export function confidenceCounts(d: SimulationData): Record<Confidence, number> {
  const counts: Record<Confidence, number> = { projection: 0, estimate: 0, speculative: 0 };
  d.baseline?.values.forEach((v) => counts[v.confidence]++);
  Object.values(d.futures).forEach((f) => f.indicators.forEach((s) => Object.values(s.values).forEach((p) => counts[p.confidence]++)));
  return counts;
}
