// @vitest-environment node
// One metro in the whole app: the length in Explore, the news, the people, the sample lives and the map of the city agree.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FUTURE_IDS, YEARS, type City } from '../../src/data/schema';

const read = (file: string) => JSON.parse(readFileSync(`public/simulations/mankind-2040/${file}`, 'utf8'));
const city: City = read('city.json');
/** Words for a line of the coming years. */
const NEW_LINE = /new metro|metro line to|\bM6\b|metro (extension|section)|(extension|section) of (the )?(M\d )?metro/i;

describe.each(FUTURE_IDS)('the metro in %s', (future) => {
  const km: Record<string, { value: number }> = read(`futures/${future}/indicators.json`).find((s: { indicator: string }) => s.indicator === 'metroNetworkKm').values;
  const news: { year: number; title: string; blurb: string }[] = read(`futures/${future}/headlines.json`);
  const opening = new Set(city.lines.flatMap((l) => (l.opens ?? []).filter((o) => o.future === future).map((o) => o.year)));
  const first = Math.min(...opening);

  it('grows in exactly the years in which the map of the city opens a section', () => {
    expect(YEARS.slice(1).filter((y) => km[y].value > km[y - 1].value)).toEqual([...opening].sort());
    expect(YEARS.slice(1).filter((y) => km[y].value < km[y - 1].value)).toEqual([]);
  });

  it('has the length of that year, or of the year before it, wherever the news gives one', () => {
    const wrong = news.flatMap(({ year, title, blurb }) =>
      [...`${title}. ${blurb}`.matchAll(/(?:network|from|to|is) (?:to |from |stays at |is )*(\d{2,3}\.\d)(?= km| to \d)/g)]
        .map((m) => Number(m[1]))
        .filter((n) => n >= km[2026].value && n !== km[year].value && n !== km[Math.max(2026, year - 1)].value)
        .map((n) => `${year}: ${n} km in "${blurb}"`),
    );
    expect(wrong).toEqual([]);
    expect(news.some(({ blurb }) => blurb.includes(`${km[first].value.toFixed(1)} km`))).toBe(true);
  });

  it('nobody rides a line before it opens', () => {
    const people = read(`futures/${future}/characters.json`).flatMap((c: { name: string; years: Record<string, string> }) =>
      Object.entries(c.years).map(([year, text]) => ({ who: c.name, year: Number(year), text })));
    const samples = read('archetypes.json').flatMap((a: { id: string; futures: Record<string, { path: { year: number; text: string }[] }> }) =>
      a.futures[future].path.map((p) => ({ who: a.id, ...p })));
    expect(people.length).toBeGreaterThan(300);
    expect(samples.length).toBeGreaterThan(100);
    expect([...people, ...samples].filter((p) => NEW_LINE.test(p.text) && p.year < first)).toEqual([]);
  });
});
