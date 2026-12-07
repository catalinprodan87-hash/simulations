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

/**
 * Every future repeats the baseline's first-year value. When there is a baseline, those copies are skipped so
 * each starting number counts once; without one, the futures' first-year points count as before.
 */
function countedPoints(d: SimulationData) {
  const first = d.manifest.firstYear;
  const out: { year: number; point: IndicatorPoint }[] = [];
  d.baseline?.values.forEach((p) => out.push({ year: first, point: p }));
  Object.values(d.futures).forEach((f) =>
    f.indicators.forEach((s) =>
      Object.entries(s.values).forEach(([y, point]) => {
        if (d.baseline && Number(y) === first) return;
        out.push({ year: Number(y), point });
      }),
    ),
  );
  return out;
}

/** How many values cite each source id: baseline, every future's indicators (2026 once) and the reality-check rows. */
export function sourceUsage(d: SimulationData): Map<string, number> {
  const usage = new Map<string, number>();
  const count = (id: string | undefined) => id !== undefined && usage.set(id, (usage.get(id) ?? 0) + 1);
  countedPoints(d).forEach(({ point }) => count(point.source));
  // With a baseline, first-year reality rows are the baseline's own numbers: the validator forces the same value, confidence, source and note.
  d.realityCheck.forEach((r) => !(d.baseline && r.year === d.manifest.firstYear) && count(r.source));
  return usage;
}

export type ConfidenceCounts = {
  /** The shared starting point (the first year). */
  start: Record<Confidence, number>;
  /** The years after it. */
  later: Record<Confidence, number>;
  startTotal: number;
  laterTotal: number;
  total: number;
};

/** How many numbers carry each confidence label, split into the starting year and the later years; 2026 counts once. */
export function confidenceCounts(d: SimulationData): ConfidenceCounts {
  const zero = (): Record<Confidence, number> => ({ projection: 0, estimate: 0, speculative: 0 });
  const start = zero();
  const later = zero();
  countedPoints(d).forEach(({ year, point }) => (year === d.manifest.firstYear ? start : later)[point.confidence]++);
  const sum = (r: Record<Confidence, number>) => r.projection + r.estimate + r.speculative;
  return { start, later, startTotal: sum(start), laterTotal: sum(later), total: sum(start) + sum(later) };
}

export type SourceRefPart = { text: string } | { source: string };

/** Split text on "[id]" and "(source id)" tokens whose id is a known source; unknown tokens and all other text stay as text. */
export function splitSourceRefs(text: string, knownIds: ReadonlySet<string>): SourceRefPart[] {
  const parts: SourceRefPart[] = [];
  let last = 0;
  for (const m of text.matchAll(/\[([^\]\s]+)\]|\(source ([^)\s]+)\)/g)) {
    const id = m[1] ?? m[2];
    if (!knownIds.has(id)) continue;
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ source: id });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** The first publisher of "A / B / C", without a trailing "(…)": the short form used in running text. */
export function shortPublisher(publisher: string): string {
  return publisher.split(' / ')[0].replace(/\s*\([^)]*\)\s*$/, '').trim();
}

export type PlacedPart = { text: string } | { source: string; bare: boolean };

/**
 * Decide how each source token is shown: a token already inside parentheses ("(…[id])" or "([id]…)") is shown bare,
 * so no second pair is added, and a lead-in before it is joined with a semicolon: "(2014-15; Publisher, 2026)".
 */
export function placeSourceRefs(parts: SourceRefPart[]): PlacedPart[] {
  const out: PlacedPart[] = parts.map((p) => ({ ...p })) as PlacedPart[];
  out.forEach((part, i) => {
    if (!('source' in part)) return;
    const prev = out[i - 1] as { text: string } | undefined;
    const next = out[i + 1] as { text: string } | undefined;
    const opensBefore = prev?.text.endsWith('(') ?? false;
    const closesAfter = next?.text.startsWith(')') ?? false;
    part.bare = opensBefore || closesAfter;
    if (closesAfter && !opensBefore && prev && prev.text.trim()) prev.text = prev.text.trimEnd() + '; ';
  });
  return out;
}
