import { ageIn, diedBy, nameAndAge, assumptionReasoning, assumptionText, getCharacterUpdate, indicatorListed, indicatorsAtLevel, sourceTitle, getHeadlines, getIndicator, getSeries, trendArrow, sourceUsage, confidenceCounts } from '../../src/data/query';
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
    // s1: happiness in 3 futures x 15 years; s2: 1 baseline + 1 reality row.
    expect(usage.get('s1')).toBe(45);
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

describe('confidenceCounts', () => {
  it('counts baseline values and every future indicator value by label', () => {
    const data = makeData();
    const c = confidenceCounts(data);
    // 3 futures x (happiness 15 + metro 15 + jobs 15) projection; gdp speculative 15 in two futures minus the 2030 gap in ai-boom.
    expect(c.speculative).toBe(14 + 15);
    expect(c.projection).toBe(3 * 45);
    expect(c.estimate).toBe(0);
  });
});
