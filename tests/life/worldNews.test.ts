import { readFileSync } from 'node:fs';
import type { City, CityThingDef, Headline, LifeData, SimulationData } from '../../src/data/schema';
import { FUTURE_IDS, YEARS, type FutureId } from '../../src/data/years';
import type { LifeNumberId } from '../../src/life/numbers';
import { wholeShares } from '../../src/life/shares';
import { lifeContext } from '../../src/life/world';
import { cityTold, figuresOf, tellWorld, thingsTold, worldValue, type DrawnWorld } from '../../src/life/worldNews';
import { pathOf, toldFrom, worldOf, type Weights, type WorldPath } from '../../src/life/worlds';
import { testLifeData } from './testNumbers';

const BASE = 'public/simulations/mankind-2040';
const read = <T>(file: string) => JSON.parse(readFileSync(`${BASE}/${file}`, 'utf8')) as T;
const sim = {
  manifest: read('manifest.json'),
  futures: Object.fromEntries(FUTURE_IDS.map((f) => [f, { indicators: read(`futures/${f}/indicators.json`), headlines: read(`futures/${f}/headlines.json`) }])),
} as SimulationData;
const things = read<CityThingDef[]>('city-things.json');
const city = read<City>('city.json');

const CRISES = { 'world.recessionRate': 10, 'world.recessionUnemployment': 50, 'world.recessionGdp': -5, 'world.recessionYears': 2, 'world.energyRate': 8, 'world.energyPrice': 40, 'world.energyYears': 1 };
const world = (over: Partial<Record<LifeNumberId, number>> = {}, seed = 'w'): DrawnWorld => {
  const ctx = lifeContext(sim, testLifeData(over) as LifeData, 'drawn');
  return { ctx, path: pathOf(ctx, seed) };
};
const calm = Array.from({ length: 15 }, () => 0);
/** A world with these shares in every year from 2027 on, and no crisis. */
function held(weights: Weights, news = 0): DrawnWorld {
  const { ctx, path } = world();
  return { ctx, path: { ...path, news, weights: YEARS.map((_, i) => (i === 0 ? path.weights[0] : weights)), recession: { begins: calm.map(() => false), left: calm }, energy: { begins: calm.map(() => false), left: calm } } };
}
const only = (f: FutureId): Weights => ({ 'ai-boom': 0, fractured: 0, managed: 0, [f]: 1 });
const nearby = (h: Headline) => h.level !== 'world';
const all = (f: FutureId) => sim.futures[f].headlines.filter(nearby);
const titled = (f: FutureId, title: string) => all(f).find((h) => h.title.startsWith(title))!;

describe('the figures of a news item', () => {
  it('are found in the data they came from', () => {
    expect(figuresOf(sim, 'ai-boom', titled('ai-boom', 'Unemployment climbs to 6.7%'))).toEqual(['unemployment']);
    expect(figuresOf(sim, 'ai-boom', titled('ai-boom', 'Average rent hits'))).toEqual(['avgRentEur']);
    expect(figuresOf(sim, 'ai-boom', titled('ai-boom', 'Outsourcing centres cut')).sort()).toEqual(['unemployment', 'youthUnemployment']);
    expect(figuresOf(sim, 'fractured', titled('fractured', 'Heating and power bills peak 67%'))).toEqual(['energyPriceIndex']);
    expect(figuresOf(sim, 'managed', titled('managed', 'District heating overhaul'))).toEqual(['energyPriceIndex']);
    expect(figuresOf(sim, 'fractured', titled('fractured', "Romania's population falls"))).toEqual(['population']);
    // Months, trains and kilometres are figures of nothing in the data.
    expect(figuresOf(sim, 'managed', titled('managed', 'Metrorex opens the tender'))).toEqual([]);
  });

  it('are found in most items that hold one', () => {
    const with_ = FUTURE_IDS.flatMap((f) => all(f).map((h) => ({ f, h }))).filter(({ h }) => /\d(\.\d+)?%/.test(h.title) && h.year > 2026);
    const found = with_.filter(({ f, h }) => figuresOf(sim, f, h).length > 0);
    expect(with_.length).toBeGreaterThan(40);
    expect(found.length / with_.length).toBeGreaterThan(0.95);
  });
});

describe('the news of a drawn world', () => {
  it('are all the news of a future in a world that is that future', () => {
    for (const f of FUTURE_IDS) {
      const told = tellWorld(sim, held(only(f), 0.5));
      expect(told.slice(1).flatMap((y) => y.headlines).map((h) => h.title)).toEqual(YEARS.slice(1).flatMap((year) => all(f).filter((h) => h.year === year)).map((h) => h.title));
    }
  });

  it('are told of the future that one draw picks from the shares of the year', () => {
    for (let k = 0; k < 40; k++) {
      const w = world({ 'world.drift': 0.6 }, `n${k}`);
      tellWorld(sim, w).forEach((y, i) => {
        expect(y.future).toBe(toldFrom(w.path, i));
        for (const h of y.headlines) expect(all(y.future).some((x) => x.title === h.title && x.year === YEARS[i])).toBe(true);
      });
    }
  });

  it('leave out what a figure says otherwise, and nothing that agrees', () => {
    const w = held({ 'ai-boom': 0.4, fractured: 0.35, managed: 0.25 });
    const told = tellWorld(sim, w).flatMap((y) => y.headlines);
    expect(told.length).toBeGreaterThan(30);
    for (const h of all('ai-boom').filter((x) => x.year > 2026 && figuresOf(sim, 'ai-boom', x).length > 0 && !/metro|recession|recovery/i.test(x.title + x.blurb))) {
      const far = figuresOf(sim, 'ai-boom', h).some((id) => {
        const there = Number(sim.futures['ai-boom'].indicators.find((s) => s.level === h.level && s.indicator === id)!.values[String(h.year)].value);
        return Math.abs(worldValue(sim, w, h.level, id, h.year)! / there - 1) > 0.1;
      });
      expect(told.some((x) => x.title === h.title), h.title).toBe(!far);
    }
    // Rents of 900 euros in 2040 are not those of this world.
    expect(told.some((h) => h.title.startsWith('Rent reaches €900'))).toBe(false);
  });

  it('never tell the same title twice', () => {
    for (let k = 0; k < 100; k++) {
      const titles = tellWorld(sim, world({ 'world.drift': 1 }, `t${k}`)).flatMap((y) => y.headlines.map((h) => h.title));
      expect(new Set(titles).size).toBe(titles.length);
    }
  });

  it('say that the economy shrinks or grows only when it does here', () => {
    const w = held(only('fractured'), 0.5);
    const title = "Romania's economy shrinks for a second year";
    expect(tellWorld(sim, w)[1].headlines.some((h) => h.title === title)).toBe(true);
    const grows: DrawnWorld = { ...w, path: { ...w.path, weights: w.path.weights.map((x, i) => (i === 1 ? { 'ai-boom': 0.4, fractured: 0.6, managed: 0 } : x)) } };
    expect(toldFrom(grows.path, 1)).toBe('fractured');
    expect(tellWorld(sim, grows)[1].headlines.some((h) => h.title === title)).toBe(false);
  });

  it('do not depend on what comes later, and are the same in 2026 in every world', () => {
    const w = world({ 'world.drift': 0.6, ...CRISES }, 'later');
    const other: WorldPath = { ...w.path, heading: 'managed', weights: w.path.weights.map((x, i) => (i > 7 ? only('managed') : x)) };
    expect(tellWorld(sim, { ...w, path: other }).slice(0, 8)).toEqual(tellWorld(sim, w).slice(0, 8));
    for (let k = 0; k < 20; k++) expect(tellWorld(sim, world({}, `s${k}`))[0].headlines.map((h) => h.title)).toEqual(all('managed').filter((h) => h.year === 2026).map((h) => h.title));
  });
});

describe('what stands in the city of a drawn world', () => {
  it('is what its news told, once each, and it stays when the news turn', () => {
    for (let k = 0; k < 60; k++) {
      const told = tellWorld(sim, world({ 'world.drift': 1 }, `c${k}`));
      const there = thingsTold(things, told);
      expect(new Set(there.map((t) => t.id)).size).toBe(there.length);
      for (const t of there) expect(told[t.from - 2026].headlines.some((h) => h.title === t.headline)).toBe(true);
    }
    // 2029: a future's cooling centres; from 2030 on another future's news. They still stand.
    const w = held(only('ai-boom'), 0.5);
    const turned = { ...w, path: { ...w.path, weights: w.path.weights.map((x, i) => (i > 3 ? only('managed') : x)) } };
    expect(thingsTold(things, tellWorld(sim, turned)).find((t) => t.id === 'cooling')).toMatchObject({ future: 'ai-boom', from: 2029 });
  });

  it('has each metro line open once, in the order in which it can be built', () => {
    const lengths = new Set<number>();
    for (let k = 0; k < 300; k++) {
      const told = tellWorld(sim, world({ 'world.drift': 1 }, `m${k}`));
      const { lines } = cityTold(city, told);
      const m6 = lines.filter((l) => l.name === 'M6').map((l) => l.opens![0]?.year ?? null);
      // The way to the airport begins with the part in the city.
      if (m6[1] !== null) expect(m6[0]).toBeLessThanOrEqual(m6[1]);
      const m4 = lines.filter((l) => l.name === 'M4' && l.opens).map((l) => l.opens![0]?.year ?? null);
      if (m4[1] !== null) expect(m4[0]).toBeLessThan(m4[1]!);
      for (const l of lines) for (const o of l.opens ?? []) expect(told[o.year - 2026].headlines.some((h) => h.title === o.headline)).toBe(true);
      lengths.add(lines.filter((l) => l.opens?.length).length);
    }
    expect(lengths.size).toBeGreaterThan(2);
  });

  it('keeps the metro of a future in a world that is that future', () => {
    for (const f of FUTURE_IDS) {
      const { lines } = cityTold(city, tellWorld(sim, held(only(f), 0.5)));
      lines.forEach((l, k) => expect(l.opens?.find((o) => o.future === f)).toEqual(city.lines[k].opens?.find((o) => o.future === f)));
    }
  });
});

describe('recessions and energy crises in the news', () => {
  const shock = (begun: number[], keep: number) => {
    const begins = YEARS.map((_, i) => begun.includes(i));
    const left: number[] = [];
    begins.forEach((b, i) => left.push((left[i - 1] ?? 0) * keep + +b));
    return { begins, left };
  };
  const w = world(CRISES);

  it('are told in the year they begin, with their numbers of this world, and when half of the effect is gone', () => {
    const path = { ...w.path, recession: shock([3], 0.5 ** 0.5), energy: shock([5], 0.5) };
    const told = tellWorld(sim, { ctx: w.ctx, path });
    const said = told.flatMap((y, i) => y.crises.map((c) => `${2026 + i} ${c.title}`)).sort();
    expect(said).toEqual(['2029 A recession begins', '2031 An energy crisis begins', '2031 Half of what the recession of 2029 did is gone', '2032 Half of what the energy crisis of 2031 did is gone']);
    const [begins] = told[3].crises;
    const unemployment = worldOf(w.ctx, path).unemployment[3];
    expect(begins.blurb).toContain(`Unemployment in the city is ${unemployment.toFixed(1).replace('.0', '')}%.`);
    expect(begins.blurb).toContain('by about 50% of its level and takes about 5% off output per person');
    expect(begins.refs).toContainEqual({ number: 'world.recessionRate' });
    expect(told[5].crises.find((c) => c.shock === 'energy')!.refs).toContainEqual({ indicator: 'energyPriceIndex', level: 'bucharest' });
  });

  it('are told together when one begins while the last is still felt', () => {
    // Within a year of the first half: the second begins in the year in which that would have been told.
    const path = { ...w.path, recession: shock([2, 4], 0.5 ** 0.5), energy: shock([], 0.5) };
    const said = tellWorld(sim, { ctx: w.ctx, path }).flatMap((y, i) => y.crises.map((c) => `${2026 + i} ${c.title}`));
    expect(said).toEqual(['2028 A recession begins', '2030 Another recession begins', '2032 Half of what the recessions of 2028 and 2030 did is gone']);
  });

  it('say nothing of an end that does not come before 2040', () => {
    const path = { ...w.path, recession: shock([9], 0.5 ** (1 / 7)), energy: shock([], 0.5) };
    expect(tellWorld(sim, { ctx: w.ctx, path }).flatMap((y) => y.crises.map((c) => c.what))).toEqual(['begins']);
  });

  it('are not told a second time by a written news item', () => {
    const calmWorld = held(only('fractured'), 0.5);
    const titles = (path: WorldPath, i: number) => tellWorld(sim, { ...calmWorld, path })[i].headlines.map((h) => h.title);
    const unemployed = 'Unemployment in the capital climbs to 4.5%';
    const shrinks = "Romania's economy shrinks for a second year";
    expect(titles(calmWorld.path, 5)).toContain(unemployed);
    // The size of the recession is left out here, so that only the words decide.
    const small = { ...calmWorld.path, recession: { begins: YEARS.map((_, i) => i === 4 || i === 1), left: calm } };
    expect(titles(small, 5)).not.toContain(unemployed);
    expect(titles(calmWorld.path, 1)).toContain(shrinks);
    expect(titles(small, 1)).not.toContain(shrinks);
    expect(titles({ ...calmWorld.path, energy: { begins: YEARS.map((_, i) => i === 1), left: calm } }, 1)).not.toContain('Heating bills jump as the energy shock hits the city');
  });

  it('move the numbers of the country and the city, not of the world', () => {
    const [hit, not] = [shock([3], 0.7), shock([], 0.7)].map((recession) => ({ ctx: w.ctx, path: { ...w.path, recession } }));
    for (const level of ['bucharest', 'romania'] as const) expect(worldValue(sim, hit, level, 'unemployment', 2029)! / worldValue(sim, not, level, 'unemployment', 2029)!).toBeGreaterThan(1.4);
    expect(worldValue(sim, hit, 'world', 'unemployment', 2029)).toBe(worldValue(sim, not, 'world', 'unemployment', 2029));
    expect(worldValue(sim, hit, 'bucharest', 'unemployment', 2029)).toBeCloseTo(worldOf(w.ctx, hit.path).unemployment[3], 10);
  });
});

it('shares in whole percent add up to 100', () => {
  expect(wholeShares({ 'ai-boom': 0.4, fractured: 0.35, managed: 0.25 })).toEqual({ 'ai-boom': 40, fractured: 35, managed: 25 });
  expect(wholeShares({ 'ai-boom': 1 / 3, fractured: 1 / 3, managed: 1 / 3 })).toEqual({ 'ai-boom': 34, fractured: 33, managed: 33 });
});
