/* What the map of the city says about the metro in one year of one future: pure, so the picture and the words agree. */
import type { City, CityLine, FutureId, Year } from '../data/schema';
import type { P } from './plan';

export type Section = { line: CityLine; isNew: boolean };
export type LineFacts = {
  name: string;
  colour: string;
  /** "Dristor to Pantelimon": the stations where the open line ends. */
  ends: string;
  stations: number;
  /** The end stations themselves, for the signs on the map; new when the section that ends there is. */
  at: { at: P; isNew: boolean }[];
  /** All its stations. */
  along: P[];
  /** Sections that open this year; empty when the whole line does. */
  fresh: string[];
  /** The whole line opens this year. */
  isNew: boolean;
  /** The whole line opened after 2026: the first year. */
  since?: number;
  approximate: boolean;
};

/** Sections that trains run on in this year, today's lines first. */
export const openSections = (city: City, future: FutureId, year: Year): Section[] =>
  city.lines.flatMap((line) => {
    if (!line.opens) return [{ line, isNew: false }];
    const opening = line.opens.find((o) => o.future === future);
    return opening && opening.year <= year ? [{ line, isNew: opening.year === year }] : [];
  });

/** The news items behind the sections that opened by this year, in the order of their years. */
export function openingNews(city: City, future: FutureId, year: Year): { year: Year; headline: string }[] {
  const all = city.lines.flatMap((l) => l.opens?.filter((o) => o.future === future && o.year <= year) ?? []);
  return all
    .filter((o, i) => all.findIndex((x) => x.year === o.year && x.headline === o.headline) === i)
    .sort((a, b) => a.year - b.year)
    .map((o) => ({ year: o.year as Year, headline: o.headline }));
}

const key = (p: P) => p.join();

/** The stations where the track stops: ends of a path that no other path goes on from. */
function endsOf(lines: CityLine[]): { name: string; at: P }[] {
  const count = new Map<string, number>();
  const ends = lines.flatMap((l) => l.paths.flatMap((p) => [p[0], p[p.length - 1]]));
  for (const p of ends) count.set(key(p), (count.get(key(p)) ?? 0) + 1);
  const stations = new Map(lines.flatMap((l) => l.stations.map((s) => [key(s.at), s] as const)));
  return ends.flatMap((p) => (count.get(key(p)) === 1 ? stations.get(key(p)) ?? [] : []));
}
/** "A to B", and "A and B to C" for a line that forks. */
const fromTo = (names: string[]) => `${names.slice(0, -1).join(' and ')} to ${names[names.length - 1]}`;

/** The open lines, M1 first, each with all its open sections taken together. */
export function lineFacts(city: City, future: FutureId, year: Year): LineFacts[] {
  const open = openSections(city, future, year);
  return [...new Set(open.map((s) => s.line.name))].sort().map((name) => {
    const sections = open.filter((s) => s.line.name === name);
    const lines = sections.map((s) => s.line);
    const isNew = sections.every((s) => s.isNew);
    const along = new Map(lines.flatMap((l) => l.stations.map((s) => [key(s.at), s.at] as const)));
    const ends = endsOf(lines);
    const years = lines.flatMap((l) => l.opens?.filter((o) => o.future === future).map((o) => o.year) ?? []);
    return {
      name,
      colour: lines[0].colour,
      ends: fromTo(ends.map((e) => e.name)),
      stations: along.size,
      at: ends.map(({ at }) => ({ at, isNew: sections.some((s) => s.isNew && s.line.stations.some((t) => key(t.at) === key(at))) })),
      along: [...along.values()],
      isNew,
      fresh: isNew ? [] : groups(sections.filter((s) => s.isNew).map((s) => s.line)),
      ...(years.length === lines.length ? { since: Math.min(...years) } : {}),
      approximate: lines.some((l) => l.approximate),
    };
  });
}
/** New sections in words; two that follow each other are one. */
function groups(lines: CityLine[]): string[] {
  const out: CityLine[][] = [];
  for (const l of lines) {
    const before = out[out.length - 1]?.at(-1);
    if (before && key(before.stations[before.stations.length - 1].at) === key(l.stations[0].at)) out[out.length - 1].push(l);
    else out.push([l]);
  }
  return out.map((g) => fromTo(endsOf(g).map((e) => e.name)));
}

/** The part of the ground the map shows: every line that opens in any future, so the picture never changes its scale. */
export function frameOf(city: City): { west: number; south: number; east: number; north: number } {
  const all = [...city.lines.flatMap((l) => l.paths.flat()), ...city.places.map((p) => p.at)];
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  return { west: Math.min(...xs) - EDGE, south: Math.min(...ys) - EDGE, east: Math.max(...xs) + EDGE, north: Math.max(...ys) + EDGE };
}
const EDGE = 900;

/** Tracks that two lines share, drawn side by side: how many line widths each one moves to the side. */
export function shifts(sections: Section[]): Map<P[], number> {
  const users = new Map<string, P[][]>();
  for (const path of sections.flatMap((s) => s.line.paths)) users.set(JSON.stringify(path), [...(users.get(JSON.stringify(path)) ?? []), path]);
  return new Map([...users.values()].flatMap((paths) => paths.map((p, i) => [p, i - (paths.length - 1) / 2] as const)));
}
/** A line moved sideways by a distance, corner by corner. */
export function beside(line: P[], by: number): P[] {
  if (!by) return line;
  return line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / l) * by, p[1] + ((b[0] - a[0]) / l) * by];
  });
}

/** A colour with some white in it. */
export function lighter(colour: string, share: number): string {
  const part = (i: number) => parseInt(colour.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(part(i) + (255 - part(i)) * share).toString(16).padStart(2, '0')).join('')}`;
}
/** A line's colour as drawn: lighter at night, so that it stands out from the dark ground. */
export const drawn = (colour: string, dark: boolean) => (dark ? lighter(colour, 0.45) : colour);
