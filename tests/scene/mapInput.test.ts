import { FUTURE_IDS, type FutureId } from '../../src/data/schema';
import { hazeFrom, litFrom, mapInput } from '../../src/scene/mapInput';
import { aView, cityThings, realSim } from './helpers';

const sim = realSim();
const things = cityThings();
const at = (future: FutureId, year: number) => mapInput({ sim, things, tone: 1, future, view: aView({ year }) });
const yearsWith = (future: FutureId, key: 'heat' | 'blackout') => Array.from({ length: 15 }, (_, i) => 2026 + i).filter((y) => at(future, y).mood[key]);

describe('mood', () => {
  it('haze follows fine dust from the WHO guideline to the EU limit', () => {
    expect(hazeFrom(5)).toBe(0);
    expect(hazeFrom(15)).toBe(0.5);
    expect(hazeFrom(25)).toBe(1);
    expect(hazeFrom(3)).toBe(0);
    expect(hazeFrom(40)).toBe(1);
  });
  it('dearer energy leaves fewer windows lit', () => {
    expect(litFrom(100)).toBeCloseTo(0.6);
    expect(litFrom(200)).toBeCloseTo(0.3);
    expect(litFrom(50)).toBe(1);
  });
  it('reads the year of the life from the future it is lived in', () => {
    expect(at('fractured', 2031).mood.lit).toBeCloseTo(60 / 167);
    expect(at('managed', 2040).mood.haze).toBeCloseTo(0.2);
  });
  it('is the same in 2026 in every future', () => {
    const [a, b, c] = FUTURE_IDS.map((f) => at(f, 2026).mood);
    expect(a).toEqual(b);
    expect(b).toEqual(c);
  });
  it('finds heat in the news, but not heating', () => {
    expect(yearsWith('ai-boom', 'heat')).toEqual([2026, 2029, 2030, 2036]);
    expect(yearsWith('fractured', 'heat')).toEqual([2026, 2030, 2034, 2037]);
    expect(yearsWith('managed', 'heat')).toEqual([2026, 2037, 2039]);
  });
  it('finds blackouts by the same rule in every future', () => {
    expect(yearsWith('ai-boom', 'blackout')).toEqual([]);
    expect(yearsWith('fractured', 'blackout')).toEqual([2030]);
    expect(yearsWith('managed', 'blackout')).toEqual([2039]);
  });
  it('says which number is missing', () => {
    const empty = { futures: { managed: { headlines: [], indicators: [] } } } as unknown as typeof sim;
    expect(() => mapInput({ sim: empty, things: [], tone: 1, future: 'managed', view: aView() })).toThrow('airQualityPm25');
  });
});

describe('objects', () => {
  it('carry their news item and are new only in their first year', () => {
    const [bus] = at('managed', 2032).things.filter((t) => t.kind === 'bus');
    expect(bus).toMatchObject({ isNew: true, headline: { year: 2032, title: 'Electric buses and trams make up most of the city fleet' } });
    expect(at('managed', 2033).things.find((t) => t.kind === 'bus')?.isNew).toBe(false);
    expect(at('managed', 2031).things.some((t) => t.kind === 'bus')).toBe(false);
  });
  it('an event of one year is gone the next', () => {
    expect(at('fractured', 2038).things.map((t) => t.kind)).toEqual(expect.arrayContaining(['march', 'flood']));
    expect(at('fractured', 2039).things.some((t) => t.kind === 'march' || t.kind === 'flood')).toBe(false);
  });
  it('without its news item an object is left out', () => {
    const wrong = [{ ...things[0], headline: 'Nothing like this' }];
    expect(mapInput({ sim, things: wrong, tone: 1, future: 'ai-boom', view: aView({ year: 2040 }) }).things).toEqual([]);
  });
});

describe('the life without changes', () => {
  const home = (spot: 'start' | 'cheaper' | 'bought') => ({ ...aView().home, spot });
  const both = (view: Partial<ReturnType<typeof aView>>, without: Partial<ReturnType<typeof aView>>) =>
    mapInput({ sim, things, tone: 1, future: 'managed', view: aView(view), without: aView(without) }).without;
  it('is drawn only when it lives somewhere else', () => {
    expect(both({}, {})).toBeUndefined();
    expect(both({ home: home('bought') }, {})?.home.spot).toBe('start');
    expect(both({ abroad: true }, {})?.abroad).toBe(false);
    expect(both({ abroad: true, home: home('bought') }, { abroad: true })).toBeUndefined();
  });
});
