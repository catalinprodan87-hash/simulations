import { getCharacterUpdate, getHeadlines, getIndicator, getSeries, trendArrow } from '../../src/data/query';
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
