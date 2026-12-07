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

/** A run of source tokens that touch (only whitespace between them) is shown together. */
export type PlacedPart = { text: string } | { run: { id: string; label: string }[]; bare: boolean };

/** Repeated labels in one run get a, b, c after the year, so "Eurostat, 2025" twice reads "Eurostat, 2025a; Eurostat, 2025b". */
export function disambiguateLabels(labels: string[]): string[] {
  const total = new Map<string, number>();
  labels.forEach((l) => total.set(l, (total.get(l) ?? 0) + 1));
  const seen = new Map<string, number>();
  return labels.map((l) => {
    if (total.get(l)! < 2) return l;
    const n = seen.get(l) ?? 0;
    seen.set(l, n + 1);
    return l + String.fromCharCode(97 + n);
  });
}

/** Words and phrases that read as a link into a source ("see A, 2020"), so no semicolon goes after them. */
const LINKING = /(?:^|\s)(?:see also|see|cf\.|e\.g\.|as in|in|from|via|per|after|since|following)\s*$/i;

/**
 * Decide how source tokens are shown.
 * - Tokens separated only by whitespace form one run, shown "A, 2011; B, 2010" (a repeated source appears once).
 * - Labels that two different sources share ("Eurostat, 2025") get a, b, c after the year, the same letter wherever
 *   the source appears in the text.
 * - A run gets one pair of brackets, unless it already sits inside some: right after "(" or right before ")" it is shown bare.
 * - Bare after a lead-in ("(2014-15 [a])", "(Romania [a])") it is joined with a semicolon: "(2014-15; A, 2020)".
 *   No semicolon when the lead-in already ends in , ; or :, or ends in a linking word ("see", "see also", "e.g.", "as in",
 *   "from", "per"...): "(see A, 2020)".
 * - Bare right after "(" with more text following ("([a] more)"): a semicolon follows: "(A, 2020; more)".
 */
export function placeSourceRefs(input: SourceRefPart[], labelOf: (id: string) => string): PlacedPart[] {
  const parts = input.map((p) => ({ ...p })); // text parts are adjusted below; leave the caller's alone
  // Pass 1: one label per source for the whole text, lettered only where two sources share a label.
  const order = [...new Set(parts.flatMap((p) => ('source' in p ? [p.source] : [])))];
  const lettered = disambiguateLabels(order.map(labelOf));
  const labelFor = new Map(order.map((id, k) => [id, lettered[k]]));
  const out: PlacedPart[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!('source' in part)) {
      out.push(part);
      continue;
    }
    const ids = [part.source];
    for (;;) {
      const gap = parts[i + 1];
      const after = parts[i + 2];
      if (gap && 'source' in gap) {
        ids.push(gap.source);
        i += 1;
      } else if (gap && gap.text.trim() === '' && after && 'source' in after) {
        ids.push(after.source);
        i += 2;
      } else break;
    }
    const unique = [...new Set(ids)];
    const prev = out[out.length - 1];
    const prevPart = prev && 'text' in prev ? prev : undefined;
    const nextPart = parts[i + 1] && 'text' in parts[i + 1] ? (parts[i + 1] as { text: string }) : undefined;
    const opensBefore = /\(\s*$/.test(prevPart?.text ?? '');
    const closesAfter = /^\s*\)/.test(nextPart?.text ?? '');
    const bare = opensBefore || closesAfter;
    if (bare && opensBefore && prevPart) prevPart.text = prevPart.text.trimEnd();
    if (bare && closesAfter && nextPart) nextPart.text = nextPart.text.trimStart();
    if (bare && closesAfter && !opensBefore && prevPart && !/[,;:]\s*$/.test(prevPart.text)) {
      const tail = prevPart.text.slice(prevPart.text.lastIndexOf('(') + 1);
      if (!LINKING.test(tail)) prevPart.text = prevPart.text.trimEnd() + '; ';
    }
    if (bare && opensBefore && !closesAfter && nextPart && nextPart.text.trim() && !/^\s*[,;:.)]/.test(nextPart.text))
      nextPart.text = '; ' + nextPart.text.trimStart();
    out.push({ run: unique.map((id) => ({ id, label: labelFor.get(id)! })), bare });
  }
  return out;
}

/** The visible text of placed parts (each run in brackets unless bare): for tests and checks. */
export function placedToText(parts: PlacedPart[]): string {
  return parts
    .map((p) => ('text' in p ? p.text : (p.bare ? '' : '(') + p.run.map((r) => r.label).join('; ') + (p.bare ? '' : ')')))
    .join('');
}
