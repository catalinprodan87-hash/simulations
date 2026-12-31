import { FUTURE_IDS, type FutureId } from '../../src/data/schema';
import { hazeFrom, litFrom, mapInput } from '../../src/scene/mapInput';
import { PLACE_IDS } from '../../src/life/numbers';
import { aView, cityThings, homeIn, realSim } from './helpers';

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

describe('a drawn world', () => {
  it('has its own air and energy, and only the news and objects told in it', () => {
    const { headlines } = sim.futures.managed;
    const told = things.filter((d) => d.future === 'managed' && d.kind === 'bus');
    const drawn = { value: (id: string) => (id === 'airQualityPm25' ? 15 : id === 'energyPriceIndex' ? 200 : undefined), news: headlines.filter((h) => h.year === 2039), things: told };
    const of = (year: number, d = drawn) => mapInput({ sim, things, tone: 0, future: 'fractured', drawn: d, view: aView({ year }) });
    expect(of(2032).tone).toBe(0);
    expect(of(2032).mood).toMatchObject({ haze: 0.5, lit: litFrom(200), blackout: false, heat: false });
    // An object belongs to the future whose news it is, also when another one is told by now.
    expect(of(2032).things.map((t) => [t.kind, t.isNew, t.headline.year])).toEqual([['bus', true, 2032]]);
    expect(of(2039).mood).toMatchObject({ heat: true, blackout: true });
    expect(of(2039, { ...drawn, news: [] }).mood).toMatchObject({ heat: false, blackout: false });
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
    expect(at('fractured', 2038).things.map((t) => t.kind)).toContain('flood');
    expect(at('fractured', 2039).things.some((t) => t.kind === 'flood')).toBe(false);
    expect(at('fractured', 2030).things.map((t) => t.kind)).toContain('stock');
    expect(at('fractured', 2031).things.map((t) => t.kind)).not.toContain('stock');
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

describe('the neighbourhood of the home', () => {
  const both = (view: Partial<ReturnType<typeof aView>>, without: Partial<ReturnType<typeof aView>>) =>
    mapInput({ sim, things, tone: 1, future: 'managed', view: aView(view), without: aView(without) });
  it('a home without changes in another neighbourhood is not drawn but named', () => {
    const there = both({ home: homeIn('obor') }, { home: homeIn('rahova') });
    expect(there).not.toHaveProperty('without');
    expect(there.withoutPlace).toBe('rahova');
    expect(both({ home: homeIn('obor') }, { home: homeIn('obor', 'bought') })).toMatchObject({ without: { home: { spot: 'bought' } } });
    expect(both({ home: homeIn('obor') }, { home: homeIn('obor') })).not.toHaveProperty('withoutPlace');
  });
  it('abroad: the home left behind counts for one side, and nothing is said when both are abroad', () => {
    expect(both({ abroad: true, home: homeIn('obor') }, { home: homeIn('titan') }).withoutPlace).toBe('titan');
    const gone = both({ home: homeIn('obor') }, { abroad: true, home: homeIn('titan') });
    expect(gone.without?.abroad).toBe(true);
    expect(gone).not.toHaveProperty('withoutPlace');
    expect(both({ abroad: true, home: homeIn('obor') }, { abroad: true, home: homeIn('titan') })).not.toHaveProperty('withoutPlace');
  });
  it('metro shelters stand only where there is a metro', () => {
    for (const future of FUTURE_IDS)
      for (const place of PLACE_IDS) {
        const kinds = Array.from({ length: 15 }, (_, i) => mapInput({ sim, things, tone: 1, future, view: aView({ year: 2026 + i, home: homeIn(place) }) }).things.map((t) => t.kind)).flat();
        const everywhere = things.some((t) => t.future === future && t.kind === 'shelter');
        expect(kinds.includes('shelter'), `${future} ${place}`).toBe(everywhere && place !== 'rahova');
      }
  });
});
