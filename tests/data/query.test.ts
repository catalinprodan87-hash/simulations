// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { ageIn, diedBy, nameAndAge, assumptionReasoning, assumptionText, getCharacterUpdate, indicatorListed, indicatorsAtLevel, sourceTitle, getHeadlines, getIndicator, getSeries, trendArrow, sourceUsage, confidenceCounts, splitSourceRefs, shortPublisher, placeSourceRefs, placedToText, disambiguateLabels } from '../../src/data/query';
import { makeData } from '../ui/makeData';

const d = makeData();

describe('queries', () => {
  it('getIndicator returns the point, and undefined for an absent indicator, level, year or gap', () => {
    expect(getIndicator(d, 'ai-boom', 'world', 'happiness', 2030)?.value).toBeCloseTo(5.4);
    expect(getIndicator(d, 'ai-boom', 'world', 'nope', 2030)).toBeUndefined();
    expect(getIndicator(d, 'ai-boom', 'romania', 'happiness', 2030)).toBeUndefined();
    expect(getIndicator(d, 'ai-boom', 'world', 'happiness', 2050)).toBeUndefined();
    expect(getIndicator(d, 'ai-boom', 'world', 'gdp', 2030)).toBeUndefined();
    expect(getIndicator(d, 'managed', 'world', 'gdp', 2030)).toBeUndefined();
  });

  it('getSeries returns 15 entries with undefined for gaps', () => {
    const s = getSeries(d, 'ai-boom', 'world', 'gdp');
    expect(s).toHaveLength(15);
    expect(s[4]).toBeUndefined();
    expect(s[0]?.value).toBe(10);
    expect(getSeries(d, 'ai-boom', 'world', 'nope')).toEqual(Array(15).fill(undefined));
  });

  it('getHeadlines filters by future, level and year', () => {
    expect(getHeadlines(d, 'fractured', 'world', 2030)).toHaveLength(3);
    expect(getHeadlines(d, 'fractured', 'world', 2030)[0].title).toContain('fractured world 2030');
    expect(getHeadlines(d, 'fractured', 'romania', 2030)).toEqual([]);
  });

  it('getCharacterUpdate returns this year\'s text or undefined', () => {
    expect(getCharacterUpdate(d, 'ai-boom', 'maria', 2032)).toBe('Maria in 2032: story');
    expect(getCharacterUpdate(d, 'ai-boom', 'nobody', 2032)).toBeUndefined();
    expect(getCharacterUpdate(d, 'ai-boom', 'maria', 2050)).toBeUndefined();
  });

  it('trendArrow compares with the previous year; under 1% change is flat; no data gives no arrow', () => {
    expect(trendArrow(100, 110)).toBe('↑');
    expect(trendArrow(100, 90)).toBe('↓');
    expect(trendArrow(100, 100.5)).toBe('→');
    expect(trendArrow(0, 0)).toBe('→');
    expect(trendArrow(undefined, 5)).toBe('');
    expect(trendArrow(5, undefined)).toBe('');
  });
});

describe('level and lookup queries', () => {
  it('indicatorsAtLevel lists indicators present in any future, in manifest order', () => {
    expect(indicatorsAtLevel(d, 'world').map((i) => i.id)).toEqual(['happiness', 'gdp', 'jobs']);
    expect(indicatorsAtLevel(d, 'bucharest').map((i) => i.id)).toEqual(['metro']);
    expect(indicatorsAtLevel(d, 'romania')).toEqual([]);
  });
  it('indicatorListed is true only for an indicator present at that level', () => {
    expect(indicatorListed(d, 'bucharest', 'metro')).toBe(true);
    expect(indicatorListed(d, 'world', 'metro')).toBe(false);
    expect(indicatorListed(d, 'world', 'nope')).toBe(false);
  });
  it('sourceTitle, assumptionText and assumptionReasoning look ids up, or give undefined', () => {
    expect(sourceTitle(d, 's1')).toBe('World Happiness Report');
    expect(sourceTitle(d, 'zz')).toBeUndefined();
    expect(sourceTitle(d, undefined)).toBeUndefined();
    expect(assumptionText(d, 'a1')).toBe('Growth stays strong');
    expect(assumptionText(d, undefined)).toBeUndefined();
    expect(assumptionReasoning(d, 'a-like')).toBe('Plain-English reasoning for odds');
    expect(assumptionReasoning(d, 'zz')).toBeUndefined();
  });
  it('diedBy is true from the death year on, and never for someone with no death year', () => {
    const maria = d.futures['ai-boom'].characters[0];
    const late = { ...maria, diedYear: 2032 };
    expect(diedBy(maria, 2040)).toBe(false);
    expect(diedBy(late, 2031)).toBe(false);
    expect(diedBy(late, 2032)).toBe(true);
    expect(diedBy(late, 2040)).toBe(true);
  });
  it('nameAndAge gives the living age, or the death year and age at death', () => {
    const maria = d.futures['ai-boom'].characters[0];
    const late = { ...maria, diedYear: 2032 };
    expect(nameAndAge(maria, 2030)).toBe('Maria Ionescu, 44');
    expect(nameAndAge(late, 2031)).toBe('Maria Ionescu, 45');
    expect(nameAndAge(late, 2035)).toBe('Maria Ionescu, died 2032 aged 46');
  });
  it('ageIn adds the years since the first year to the 2026 age', () => {
    const maria = d.futures['ai-boom'].characters[0];
    expect(ageIn(maria, 2026)).toBe(40);
    expect(ageIn(maria, 2030)).toBe(44);
  });
});

describe('sourceUsage', () => {
  it('counts every value that cites a source: baseline, each future, reality rows', () => {
    const data = makeData();
    data.sources.push({ id: 's2', title: 'Other', publisher: 'P', year: 2020, url: 'https://example.org/2' });
    data.baseline = {
      year: 2026,
      values: [
        { level: 'world', indicator: 'happiness', unit: '/10', value: 5, confidence: 'estimate', source: 's2' },
        { level: 'world', indicator: 'gdp', unit: 'k$', value: 5, confidence: 'speculative', assumption: 'a1' },
      ],
    };
    data.realityCheck = [
      { year: 2027, level: 'world', indicator: 'happiness', simulated: { 'ai-boom': 1, fractured: 1, managed: 1 }, actual: 1, confidence: 'estimate', source: 's2' },
    ];
    const usage = sourceUsage(data);
    // s1: happiness in 3 futures x 14 later years (the repeated 2026 point is skipped: there is a baseline); s2: 1 baseline + 1 reality row.
    expect(usage.get('s1')).toBe(42);
    expect(usage.get('s2')).toBe(2);
  });
  it('counts an unknown source id too, and ignores values with no source', () => {
    const data = makeData();
    data.futures['ai-boom'].indicators[0].values['2026'].source = 'ghost';
    const usage = sourceUsage(data);
    expect(usage.get('ghost')).toBe(1);
    expect(usage.get('s1')).toBe(44);
    expect(usage.has('undefined')).toBe(false);
  });
  it('an empty dataset gives an empty map', () => {
    const data = makeData();
    data.futures = Object.fromEntries(Object.keys(data.futures).map((f) => [f, { indicators: [], headlines: [], characters: [], populationMix: [] }])) as unknown as typeof data.futures;
    expect(sourceUsage(data).size).toBe(0);
  });
});

describe('2026 values are counted once', () => {
  /** makeData plus a baseline that repeats the first-year happiness value (as the real files do for every indicator). */
  const withBaseline = () => {
    const data = makeData();
    data.baseline = {
      year: 2026,
      values: [
        { level: 'world', indicator: 'happiness', unit: '/10', value: 5, confidence: 'estimate', source: 's1' },
        { level: 'world', indicator: 'gdp', unit: 'k$', value: 10, confidence: 'speculative', assumption: 'a1' },
      ],
    };
    return data;
  };

  it('sourceUsage skips each future 2026 point when a baseline exists', () => {
    // happiness: 3 futures x 14 later years + 1 baseline value = 43 (not 46).
    expect(sourceUsage(withBaseline()).get('s1')).toBe(43);
  });
  it('sourceUsage keeps the future 2026 points when there is no baseline', () => {
    expect(sourceUsage(makeData()).get('s1')).toBe(45);
  });
  it('confidenceCounts splits the starting point from later years and counts 2026 once', () => {
    const c = confidenceCounts(withBaseline());
    expect(c.start).toEqual({ projection: 0, estimate: 1, speculative: 1 });
    // later years: happiness, metro, jobs 14 each x 3 futures = 126 projection; gdp 14 x 2 futures minus the 2030 gap = 27 speculative.
    expect(c.later).toEqual({ projection: 126, estimate: 0, speculative: 27 });
    expect(c.startTotal).toBe(2);
    expect(c.laterTotal).toBe(153);
    expect(c.total).toBe(155);
  });
  it('without a baseline the first-year points of the futures are the starting point', () => {
    const c = confidenceCounts(makeData());
    expect(c.start).toEqual({ projection: 9, estimate: 0, speculative: 2 });
    expect(c.later).toEqual({ projection: 126, estimate: 0, speculative: 27 });
    expect(c.total).toBe(164);
  });
});

describe('splitSourceRefs', () => {
  const ids = new Set(['a-b', 'c1']);
  it('turns [id] tokens that match a known source into source parts, keeping the text around them', () => {
    expect(splitSourceRefs('See [a-b] and [c1].', ids)).toEqual([
      { text: 'See ' },
      { source: 'a-b' },
      { text: ' and ' },
      { source: 'c1' },
      { text: '.' },
    ]);
  });
  it('leaves unknown tokens and other brackets as text', () => {
    expect(splitSourceRefs('Odd [nope] and [a b].', ids)).toEqual([{ text: 'Odd [nope] and [a b].' }]);
  });
  it('handles plain text, an empty string and a leading token', () => {
    expect(splitSourceRefs('plain', ids)).toEqual([{ text: 'plain' }]);
    expect(splitSourceRefs('', ids)).toEqual([]);
    expect(splitSourceRefs('[c1] first', ids)).toEqual([{ source: 'c1' }, { text: ' first' }]);
  });
});

describe('round 2: reality rows and (source id) tokens', () => {
  it('sourceUsage skips first-year reality rows when a baseline exists, but counts later rows', () => {
    const data = makeData();
    data.baseline = { year: 2026, values: [{ level: 'world', indicator: 'happiness', unit: '/10', value: 5, confidence: 'estimate', source: 's1' }] };
    const row = (year: number) => ({ year, level: 'world' as const, indicator: 'happiness', simulated: { 'ai-boom': 1, fractured: 1, managed: 1 }, actual: 1, confidence: 'estimate' as const, source: 's1' });
    data.realityCheck = [row(2026), row(2027)];
    expect(sourceUsage(data).get('s1')).toBe(43 + 1);
  });
  it('sourceUsage counts first-year reality rows when there is no baseline', () => {
    const data = makeData();
    data.realityCheck = [{ year: 2026, level: 'world', indicator: 'happiness', simulated: { 'ai-boom': 1, fractured: 1, managed: 1 }, actual: 1, confidence: 'estimate', source: 's1' }];
    expect(sourceUsage(data).get('s1')).toBe(46);
  });
  it('splitSourceRefs also matches "(source id)" for known ids, replacing the whole parenthesis', () => {
    const ids = new Set(['a-b']);
    expect(splitSourceRefs('Warming 1.4 (source a-b) and more.', ids)).toEqual([{ text: 'Warming 1.4 ' }, { source: 'a-b' }, { text: ' and more.' }]);
    expect(splitSourceRefs('Odd (source nope) here.', ids)).toEqual([{ text: 'Odd (source nope) here.' }]);
    expect(splitSourceRefs('Both [a-b] (source a-b)', ids)).toEqual([{ text: 'Both ' }, { source: 'a-b' }, { text: ' ' }, { source: 'a-b' }]);
  });
});

describe('shortPublisher and placeSourceRefs', () => {
  it.each([
    ['Our World in Data / UN DESA', 'Our World in Data'],
    ['Wellbeing Research Centre, University of Oxford / Gallup / UN SDSN', 'Wellbeing Research Centre, University of Oxford'],
    ['Copernicus Climate Change Service (ECMWF)', 'Copernicus Climate Change Service'],
    ['INS (National Institute of Statistics, Romania)', 'INS'],
    ['Wall-Street.ro (reporting Eurostat)', 'Wall-Street.ro'],
    ['Brynjolfsson, Rock and Syverson / American Economic Journal: Macroeconomics', 'Brynjolfsson, Rock and Syverson'],
    ['Sobotka, Skirbekk and Philipov / IIASA', 'Sobotka, Skirbekk and Philipov'],
    ['Earth System Science Data (Forster et al.)', 'Earth System Science Data'],
    ['World Bank', 'World Bank'],
  ])('%s -> %s', (full, short) => {
    expect(shortPublisher(full)).toBe(short);
  });
});

describe('placeSourceRefs', () => {
  const known = new Set(['a', 'b', 'c']);
  const labels: Record<string, string> = { a: 'A, 2020', b: 'B, 2010', c: 'C, 2015' };
  /** What the reader sees for a text, with each source shown by its short label. */
  const show = (text: string) => placedToText(placeSourceRefs(splitSourceRefs(text, known), (id) => labels[id]));

  it.each([
    ['See [a].', 'See (A, 2020).'],
    ['x [a][b] y', 'x (A, 2020; B, 2010) y'],
    ['x [a] [b].', 'x (A, 2020; B, 2010).'],
    ['x [a]  [b] [c] y', 'x (A, 2020; B, 2010; C, 2015) y'],
    ['[a](source b)', '(A, 2020; B, 2010)'],
    ['x ([a] [b]) y', 'x (A, 2020; B, 2010) y'],
    ['([a] more)', '(A, 2020; more)'],
    ['(2014-15 [a])', '(2014-15; A, 2020)'],
    ['(see [a])', '(see A, 2020)'],
    ['(see also [a])', '(see also A, 2020)'],
    ['(e.g. [a])', '(e.g. A, 2020)'],
    ['(as in [a])', '(as in A, 2020)'],
    ['(Romania [a])', '(Romania; A, 2020)'],
    ['(UN [a])', '(UN; A, 2020)'],
    ['(x [a] [b])', '(x; A, 2020; B, 2010)'],
    ['x ( [a])', 'x (A, 2020)'],
    ['x ([a] )', 'x (A, 2020)'],
    ['(about 5%, [a])', '(about 5%, A, 2020)'],
    ['(up 5% a year [a])', '(up 5% a year; A, 2020)'],
    ['(in the US, 40% of adults [a]).', '(in the US, 40% of adults; A, 2020).'],
    ['x [a], [b].', 'x (A, 2020), (B, 2010).'],
    ['plain', 'plain'],
    ['[a] [a]', '(A, 2020)'],
  ])('%s -> %s', (input, expected) => {
    expect(show(input)).toBe(expected);
  });

  it('touching tokens of any kind do not throw', () => {
    expect(() => show('x [a][b] y')).not.toThrow();
    expect(() => show('[a](source b)')).not.toThrow();
    expect(() => show('([a][b])')).not.toThrow();
  });

  it('letters are per text, not per run: the same source keeps its letter', () => {
    const same = (id: string) => ({ a: 'A, 2020', b: 'B, 2010', c: 'A, 2020' })[id]!;
    expect(placedToText(placeSourceRefs(splitSourceRefs('x [a] y [a] [c]', known), same))).toBe('x (A, 2020a) y (A, 2020a; A, 2020b)');
    // a label that is unique in the whole text gets no letter
    expect(placedToText(placeSourceRefs(splitSourceRefs('x [a] y [b]', known), same))).toBe('x (A, 2020) y (B, 2010)');
  });

  it('identical short labels in one run get a/b suffixes', () => {
    const same = (id: string) => ({ a: 'Eurostat, 2025', b: 'Eurostat, 2025', c: 'IMF, 2024' })[id]!;
    expect(placedToText(placeSourceRefs(splitSourceRefs('in 2024-25 [a] [b] [c].', known), same))).toBe('in 2024-25 (Eurostat, 2025a; Eurostat, 2025b; IMF, 2024).');
  });
});

describe('placeSourceRefs on every real note, assumption text and reasoning', () => {
  const root = path.join(__dirname, '..', '..', 'public', 'simulations', 'mankind-2040');
  const read = (rel: string) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  const sources: { id: string; publisher: string; year: number }[] = read('sources.json');
  const known = new Set(sources.map((x) => x.id));
  const label = (id: string) => {
    const src = sources.find((x) => x.id === id)!;
    return `${shortPublisher(src.publisher)}, ${src.year}`;
  };
  const strings: string[] = [];
  const collect = (node: unknown, key?: string) => {
    if (typeof node === 'string') {
      if (key === 'note' || key === 'text' || key === 'reasoning') strings.push(node);
    } else if (Array.isArray(node)) node.forEach((n) => collect(n, key));
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) collect(v, k);
  };
  for (const f of ['baseline-2026.json', 'reality-check.json', 'assumptions.json', ...['ai-boom', 'fractured', 'managed'].map((x) => `futures/${x}/indicators.json`)]) collect(read(f));

  it('renders without throwing and never produces a broken run', () => {
    expect(strings.length).toBeGreaterThan(400);
    const forbidden = [/\(;/, /;\)/, /; ;/, /, \)/, /\)\)\s*\(/];
    for (const text of strings) {
      const shown = placedToText(placeSourceRefs(splitSourceRefs(text, known), label));
      for (const re of forbidden) expect(shown, `${re} in: ${shown.slice(0, 200)}`).not.toMatch(re);
      // Brackets stay balanced in what we add: count the ones we output against the input minus the tokens we replaced.
      const open = (shown.match(/\(/g) ?? []).length;
      const close = (shown.match(/\)/g) ?? []).length;
      const inOpen = (text.replace(/\(source [^)\s]+\)/g, '').match(/\(/g) ?? []).length;
      const inClose = (text.replace(/\(source [^)\s]+\)/g, '').match(/\)/g) ?? []).length;
      expect(open - close, shown.slice(0, 200)).toBe(inOpen - inClose);
    }
  });

  it('never nests a bracketed source group inside an open parenthesis; a bare run always sits inside one', () => {
    for (const text of strings) {
      let depth = 0;
      for (const part of placeSourceRefs(splitSourceRefs(text, known), label)) {
        if ('text' in part) {
          for (const ch of part.text) depth = Math.max(0, depth + (ch === '(' ? 1 : ch === ')' ? -1 : 0)); // "1)" list markers must not go negative
          continue;
        }
        const where = `${part.run.map((r) => r.id).join(',')} in: ${text.slice(0, 160)}`;
        if (part.bare) expect(depth, `bare run outside brackets: ${where}`).toBeGreaterThan(0);
        else expect(depth, `bracketed run inside brackets: ${where}`).toBe(0);
      }
    }
  });
});

describe('disambiguateLabels', () => {
  it('adds a, b, c to repeated labels only', () => {
    expect(disambiguateLabels(['X, 1', 'Y, 2', 'X, 1', 'X, 1'])).toEqual(['X, 1a', 'Y, 2', 'X, 1b', 'X, 1c']);
    expect(disambiguateLabels(['X, 1'])).toEqual(['X, 1']);
  });
});
