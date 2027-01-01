import type { SimulationData } from '../../src/data/schema';
import { FUTURE_IDS, YEARS, type FutureId } from '../../src/data/years';
import { hundred, liveTo, tryAction } from '../../src/life/engine';
import { andIf } from '../../src/life/engine/andIf';
import { lossChance } from '../../src/life/engine/chances';
import { levelIn } from '../../src/life/engine/growth';
import { usualPrice, usualRent } from '../../src/life/homes';
import { stateAt } from '../../src/life/engine/run';
import { newRun } from '../../src/life/engine/state';
import { start } from '../../src/life/engine/view';
import type { LifeContext, Life } from '../../src/life/types';
import { lifeContext } from '../../src/life/world';
import { lifePath, pathOf, seenFrom, soonOf, toldFrom, worldOf, type WorldPath } from '../../src/life/worlds';
import { CALM, person, testContext, testLifeData, testSim } from './testNumbers';

const LIKELY = { 'ai-boom': 40, fractured: 35, managed: 25 };
const sim = { ...testSim, manifest: { futures: FUTURE_IDS.map((id) => ({ id, likelihood: { percent: LIKELY[id], assumption: 'a' } })) } } as unknown as SimulationData;
type Over = Parameters<typeof testLifeData>[0];
const drawn = (over: Over = {}): LifeContext => lifeContext(sim, testLifeData(over), 'drawn');

const DRIFT = { 'world.drift': 0.5 } as const;
const CRISES = { 'world.recessionRate': 12, 'world.recessionUnemployment': 50, 'world.recessionGdp': -5, 'world.recessionYears': 2, 'world.energyRate': 8, 'world.energyPrice': 40, 'world.energyYears': 1.5, 'world.recessionRents': 8, 'world.recessionHomes': 25, 'world.recessionHomeYears': 4 } as const;
const SEEDS = 6000;
const paths = (ctx: LifeContext, n = SEEDS) => Array.from({ length: n }, (_, k) => pathOf(ctx, `w${k}`));
/** The average of many worlds, and how far chance alone can move it: four standard errors. */
function mean(values: number[]): { at: number; off: number } {
  const at = values.reduce((a, b) => a + b) / values.length;
  const spread = Math.sqrt(values.reduce((sum, v) => sum + (v - at) ** 2, 0) / values.length);
  return { at, off: (4 * spread) / Math.sqrt(values.length) + 1e-9 };
}
const SHOWN = ['unemployment', 'gdpPerPerson', 'energyIndex', 'rent', 'tasksAutomated', 'commuteMinutes'] as const;

describe('the course of a drawn world', () => {
  it('starts at the likelihoods, and all shares of a year add up to 1', () => {
    for (const p of paths(drawn(DRIFT), 50)) {
      expect(p.weights[0]).toEqual({ 'ai-boom': 0.4, fractured: 0.35, managed: 0.25 });
      expect(p.weights).toHaveLength(15);
      for (const w of p.weights) expect(w['ai-boom'] + w.fractured + w.managed).toBeCloseTo(1, 12);
    }
  });

  it('heads for each future as often as it is likely', () => {
    const all = paths(drawn(DRIFT));
    for (const f of FUTURE_IDS) expect(all.filter((p) => p.heading === f).length / SEEDS).toBeCloseTo(LIKELY[f] / 100, 1);
  });

  it('keeps the average share of each future at its likelihood, in every year', () => {
    const all = paths(drawn(DRIFT));
    for (const i of YEARS.keys())
      for (const f of FUTURE_IDS) {
        const { at, off } = mean(all.map((p) => p.weights[i][f]));
        expect(Math.abs(at - LIKELY[f] / 100), `${f} ${2026 + i}`).toBeLessThan(off);
      }
  });

  it('moves the odds of one future against another by about the drift in a year, a little towards where it is heading', () => {
    const steps = paths(drawn(DRIFT)).map((p) => ({ towards: p.heading === 'managed' ? 1 : p.heading === 'fractured' ? -1 : 0, by: Math.log(p.weights[5].managed / p.weights[5].fractured) - Math.log(p.weights[4].managed / p.weights[4].fractured) }));
    const neither = steps.filter((s) => s.towards === 0).map((s) => s.by);
    expect(Math.sqrt(neither.reduce((a, b) => a + b * b, 0) / neither.length)).toBeCloseTo(0.5, 1);
    for (const towards of [1, -1]) {
      const { at, off } = mean(steps.filter((s) => s.towards === towards).map((s) => s.by));
      expect(Math.abs(at - towards * 0.125)).toBeLessThan(off);
    }
  });

  it('comes near to where it is heading more often than not, when it moves enough', () => {
    const all = paths(drawn({ 'world.drift': 1.5 }), 1000);
    expect(all.filter((p) => p.weights[14][p.heading] > 0.8).length).toBeGreaterThan(900);
  });

  it('stays at the likelihoods without drift, and is the same for the same seed', () => {
    const ctx = drawn();
    expect(pathOf(ctx, 'x').weights[14]).toEqual(ctx.drawn!.likely);
    expect(pathOf(drawn(DRIFT), 'x')).toEqual(pathOf(drawn(DRIFT), 'x'));
    expect(pathOf(drawn(DRIFT), 'x').weights[9]).not.toEqual(pathOf(drawn(DRIFT), 'y').weights[9]);
  });
});

describe('the numbers of a drawn world', () => {
  it('are those of today in 2026, to the last digit, with whatever drift and crises', () => {
    const today = testContext('managed').world;
    const ctx = drawn({ ...DRIFT, ...CRISES });
    for (const world of [ctx.world, ...paths(ctx, 30).flatMap((p) => [worldOf(ctx, p), soonOf(ctx, p), seenFrom(ctx, p, 6)])])
      for (const [key, series] of Object.entries(today)) if (Array.isArray(series)) expect((world[key as keyof typeof world] as number[])[0], key).toBe(series[0]);
  });

  it('are on average the futures by their likelihood, in every year, with crises too', () => {
    const ctx = drawn({ ...DRIFT, ...CRISES });
    const worlds = paths(ctx).map((p) => worldOf(ctx, p));
    for (const key of SHOWN)
      for (const i of YEARS.keys()) {
        const { at, off } = mean(worlds.map((w) => w[key][i]));
        const usual = FUTURE_IDS.reduce((sum, f) => sum + (LIKELY[f] / 100) * ctx.drawn!.futures[f][key][i], 0);
        expect(ctx.world[key][i]).toBeCloseTo(usual, 8);
        expect(Math.abs(at - usual), `${key} ${2026 + i}`).toBeLessThan(off + usual * 1e-9);
      }
  });

  it('stay between the lowest and the highest future where nothing else happens', () => {
    const ctx = drawn({ 'world.drift': 2 });
    for (const p of paths(ctx, 200)) {
      const w = worldOf(ctx, p);
      for (const key of SHOWN)
        for (const i of YEARS.keys()) {
          const all = FUTURE_IDS.map((f) => ctx.drawn!.futures[f][key][i]);
          expect(w[key][i]).toBeGreaterThanOrEqual(Math.min(...all) - 1e-9);
          expect(w[key][i]).toBeLessThanOrEqual(Math.max(...all) + 1e-9);
        }
    }
  });
});

describe('recessions and energy crises', () => {
  const ctx = drawn(CRISES);

  it('begin as often as their chance says, never in 2026', () => {
    const all = paths(ctx);
    expect(all.some((p) => p.recession.begins[0] || p.energy.begins[0])).toBe(false);
    for (const [shock, rate] of [['recession', 0.12], ['energy', 0.08]] as const) {
      const { at, off } = mean(all.flatMap((p) => p[shock].begins.slice(1).map(Number)));
      expect(Math.abs(at - rate)).toBeLessThan(off);
    }
  });

  it('fade with their half-life, and add up where they overlap', () => {
    const all = paths(ctx);
    const alone = all.find((p) => p.recession.begins.indexOf(true) === 3 && !p.recession.begins.slice(4, 8).some(Boolean))!;
    expect(alone.recession.left.slice(2, 8)).toEqual([0, 1, ...[1, 2, 3, 4].map((k) => expect.closeTo(0.5 ** (k / 2), 12))]);
    const twice = all.find((p) => p.recession.begins[3] && p.recession.begins[4] && !p.recession.begins[1] && !p.recession.begins[2])!;
    expect(twice.recession.left[4]).toBeCloseTo(1 + 0.5 ** 0.5, 12);
  });

  it('raise unemployment and energy prices and lower output, rents and home prices by what the numbers say, and touch nothing else', () => {
    const all = paths(ctx);
    const hit = all.find((p) => p.recession.begins[3])!;
    const calm = { ...hit, recession: { begins: hit.recession.begins.map((b, i) => b && i !== 3), left: hit.recession.left.map((l, i) => (i === 3 ? l - 1 : l)) } };
    const [a, b] = [worldOf(ctx, calm), worldOf(ctx, hit)];
    expect((b.unemployment[3] - a.unemployment[3]) / ctx.world.unemployment[3]).toBeCloseTo(0.5, 10);
    expect((b.gdpPerPerson[3] - a.gdpPerPerson[3]) / ctx.world.gdpPerPerson[3]).toBeCloseTo(-0.05, 10);
    expect(b.rent[3] / a.rent[3]).toBeLessThan(1);
    const others = (w: typeof a) => ({ ...w, unemployment: 0, gdpPerPerson: 0, rent: 0, recessions: 0 });
    expect(others(b)).toEqual(others(a));
    // The sign in the data does not matter: it is a fall.
    expect(worldOf(drawn({ ...CRISES, 'world.recessionGdp': 5, 'world.recessionRents': -8, 'world.recessionHomes': -25 }), hit)).toEqual(b);
  });

  it('lower rents and home prices step by step for some years, and then let half of it come back in as many', () => {
    const begins = (at: number[]) => ({ begins: YEARS.map((_, i) => at.includes(i)), left: YEARS.map(() => 0) });
    const still = drawn({ ...CRISES, 'home.priceFollowsRent': 80 });
    const path = pathOf(still, 'x');
    const [none, one, two] = [[], [2], [2, 5]].map((at) => worldOf(still, { ...path, recession: begins(at) }));
    const shape = [0, 0, 0.2, 0.4, 0.6, 0.8, 1, 0.5 ** 0.25, 0.5 ** 0.5, 0.5 ** 0.75, 0.5, 0.5 ** 1.25, 0.5 ** 1.5, 0.5 ** 1.75, 0.25];
    YEARS.forEach((year, i) => {
      // What a recession does is counted from the written futures, which hold the average of them already.
      const share = (w: typeof one, of: 'rents' | 'homes') => none.recessions![of][i] - w.recessions![of][i];
      expect(share(one, 'rents'), `rents ${year}`).toBeCloseTo(0.08 * shape[i], 12);
      expect(share(one, 'homes'), `homes ${year}`).toBeCloseTo(0.25 * shape[i], 12);
      expect(share(two, 'homes'), `both ${year}`).toBeCloseTo(0.25 * (shape[i] + (shape[i - 3] ?? 0)), 12);
      const [at, of] = [{ ...still, world: one }, { ...still, world: none }];
      expect(usualRent(at, 'titan', year) / usualRent(of, 'titan', year)).toBeCloseTo(one.recessions!.rents[i] / none.recessions!.rents[i], 12);
      // A price falls by its own number, and not once more with the rents.
      expect(usualPrice(at, 'titan', year) / usualPrice(of, 'titan', year)).toBeCloseTo(one.recessions!.homes[i] / none.recessions!.homes[i], 12);
    });
  });

  it('leave home prices on average where the futures have them', () => {
    const shaken = drawn({ ...DRIFT, ...CRISES });
    const worlds = paths(shaken).map((p) => worldOf(shaken, p));
    for (const year of YEARS) {
      const { at, off } = mean(worlds.map((world) => usualPrice({ ...shaken, world }, 'titan', year)));
      expect(Math.abs(at - usualPrice(shaken, 'titan', year)), `${year}`).toBeLessThan(off + 1e-6 * at);
    }
  });

  it('leave rents and homes alone without numbers for them, and in the written futures', () => {
    const no = drawn({ ...CRISES, 'world.recessionRents': 0, 'world.recessionHomes': 0 });
    for (const p of paths(no, 20)) {
      expect(worldOf(no, p).recessions).toBeUndefined();
      expect(worldOf(no, p).rent).toEqual(no.world.rent);
    }
    expect(testContext('fractured', CRISES).world).toEqual(testContext('fractured').world);
    expect(ctx.world.recessions).toBeUndefined();
  });

  it('move pay and jobs through the rules that read them', () => {
    const hit = paths(ctx).find((p) => p.recession.begins[3] && !p.recession.begins[1] && !p.recession.begins[2])!;
    const calm: WorldPath = { ...hit, recession: { begins: hit.recession.begins.map(() => false), left: hit.recession.left.map(() => 0) } };
    const risk = (path: WorldPath) => {
      const run = newRun(person(), ctx, 'x', false, undefined, path);
      return lossChance(run, { ...start(run), i: 2 });
    };
    expect(risk(hit)).toBeGreaterThan(risk(calm) * 1.05);
    expect(levelIn({ ...ctx, world: worldOf(ctx, hit) }, 3)).toBeLessThan(levelIn({ ...ctx, world: worldOf(ctx, calm) }, 3));
  });
});

const CHANCY = { ...DRIFT, ...CRISES };
const LIFE: Life = { character: person({ partner: true, partnerPay: 900, children: [4], pay: 1500 }), seed: 'me' };

describe('a life in a drawn world', () => {
  const ctx = drawn(CHANCY);

  it('is the same life each time, and another one with the luck of another world', () => {
    expect(liveTo(LIFE, ctx, {}, 2040)).toEqual(liveTo(LIFE, ctx, {}, 2040));
    const other = { ...LIFE, world: 'elsewhere' };
    expect(lifePath(other, ctx)!.weights[8]).not.toEqual(lifePath(LIFE, ctx)!.weights[8]);
    expect(lifePath({ ...LIFE, world: LIFE.seed }, ctx)).toEqual(lifePath(LIFE, ctx));
    const [a, b] = [liveTo(LIFE, ctx, {}, 2040), liveTo(other, ctx, {}, 2040)];
    expect(a[0].view.money).toEqual(b[0].view.money);
    expect(a[14].view.money).not.toEqual(b[14].view.money);
  });

  it('has the same world whoever lives in it and whatever they change', () => {
    const { run } = stateAt(LIFE, ctx, {}, 2030);
    const { run: other } = stateAt({ ...LIFE, character: person({ age: 60, work: 'retired' }) }, ctx, { 2027: 'raise' }, 2030);
    expect(other.w).toEqual(run.w);
    expect(run.w).toEqual(worldOf(ctx, lifePath(LIFE, ctx)!));
    // What homes cost is read from the context: it has to be this world too.
    expect(run.ctx.world).toBe(run.w);
  });

  it('is in a written future exactly what it was, also with the luck of another world', () => {
    const written = testContext('fractured', CHANCY);
    expect(liveTo({ ...LIFE, world: 'elsewhere' }, written, {}, 2040)).toEqual(liveTo(LIFE, written, {}, 2040));
    expect(liveTo(LIFE, testContext('fractured', CALM), {}, 2040)).toEqual(liveTo(LIFE, testContext('fractured', { ...CALM, ...CHANCY }), {}, 2040));
  });

  it('gives every one of the 100 lives from 2026 a world of its own', () => {
    const { scores } = hundred(person({ work: 'retired', pay: 900 }), drawn({ ...CALM, 'pay.growthPass': 60, 'pay.pensionGrowthPass': 60, 'world.drift': 1 }));
    expect(new Set(scores.money).size).toBeGreaterThan(50);
  });
});

describe('what is told before it happens', () => {
  const ctx = drawn(CHANCY);
  const own = lifePath(LIFE, ctx)!;
  const others = FUTURE_IDS.filter((f) => f !== own.heading);

  it('goes on from the shares and crises lived so far, whatever comes later in the world it goes on from', () => {
    const until = 6;
    const later: WorldPath = {
      ...own,
      heading: others[0],
      weights: own.weights.map((w, i) => (i <= until ? w : { 'ai-boom': 0.01, fractured: 0.01, managed: 0.98 })),
      recession: { begins: own.recession.begins.map((b, i) => (i <= until ? b : true)), left: own.recession.left.map((l, i) => (i <= until ? l : 3)) },
      energy: { begins: own.energy.begins.map((b, i) => (i <= until ? b : true)), left: own.energy.left.map((l, i) => (i <= until ? l : 3)) },
    };
    for (let k = 0; k < 20; k++) {
      const one = pathOf(ctx, `me~${k}`, { path: own, until });
      expect(pathOf(ctx, `me~${k}`, { path: later, until })).toEqual(one);
      expect(one.weights.slice(0, until + 1)).toEqual(own.weights.slice(0, until + 1));
      expect(one.recession.begins.slice(0, until + 1)).toEqual(own.recession.begins.slice(0, until + 1));
      expect(one.weights[14]).not.toEqual(own.weights[14]);
    }
  });

  it('heads for each future as often as the shares of that year say, and stays there on average', () => {
    const until = 6;
    const known = { path: own, until };
    const all = Array.from({ length: SEEDS }, (_, k) => pathOf(ctx, `me~${k}`, known));
    for (const f of FUTURE_IDS) {
      expect(all.filter((p) => p.heading === f).length / SEEDS).toBeCloseTo(own.weights[until][f], 1);
      const { at, off } = mean(all.map((p) => p.weights[14][f]));
      expect(Math.abs(at - own.weights[until][f])).toBeLessThan(off);
    }
    const seen = seenFrom(ctx, own, until);
    const homes = all.map((p) => worldOf(ctx, p).recessions!.homes);
    for (const i of [7, 10, 14]) {
      const { at, off } = mean(homes.map((h) => h[i]));
      expect(Math.abs(at - seen.recessions!.homes[i]), `homes ${2026 + i}`).toBeLessThan(off);
    }
    for (const key of ['unemployment', 'energyIndex', 'gdpPerPerson', 'rent'] as const)
      for (const i of [7, 10, 14]) {
        const { at, off } = mean(all.map((p) => worldOf(ctx, p)[key][i]));
        expect(Math.abs(at - seen[key][i]), `${key} ${2026 + i}`).toBeLessThan(off);
      }
  });

  /** Two seeds of the world whose first years are alike and whose later years are not: without drift only crises tell them apart. */
  const rare = drawn({ 'world.recessionRate': 6, 'world.recessionUnemployment': 80, 'world.recessionYears': 2 });
  const seeds = Array.from({ length: 400 }, (_, k) => `s${k}`);
  const calm = (s: string) => !pathOf(rare, s).recession.begins.slice(0, 6).some(Boolean);
  const hit = seeds.find((s) => calm(s) && pathOf(rare, s).recession.begins[6])!;
  const spared = seeds.find((s) => calm(s) && !pathOf(rare, s).recession.begins.slice(6, 12).some(Boolean))!;

  it('says the same of the 100 lives ahead in two worlds that have been alike so far', () => {
    const now = 2031;
    const results = [hit, spared].map((world) => {
      const life = { ...LIFE, world };
      return [tryAction(life, rare, {}, now, 'raise'), andIf(life, rare, {}, now, { event: 'loseJob', year: 2032 }), liveTo(life, rare, {}, now)];
    });
    expect(results[0]).toEqual(results[1]);
    // The worlds do part a year later.
    expect(worldOf(rare, pathOf(rare, hit)).unemployment[6]).toBeGreaterThan(1.5 * worldOf(rare, pathOf(rare, spared)).unemployment[6]);
  });

  it('is the chance of losing the job as it looks now; the year itself is lived with what came', () => {
    const { run, state } = stateAt({ ...LIFE, world: hit }, rare, {}, 2031);
    const [view] = liveTo({ ...LIFE, world: hit }, rare, {}, 2031).slice(-1);
    if (state.status !== 'working') throw new Error('this test needs someone who works in 2031');
    expect(view.view.work.lossRisk).toBeCloseTo(100 * lossChance(run.soon!, state), 10);
    expect(view.view.work.lossRisk).toBeLessThan(100 * lossChance(run, state) * 0.95);
    // Of what can be expected a new recession is part, by its chance.
    expect(soonOf(rare, pathOf(rare, hit)).unemployment[6]).toBeCloseTo(seenFrom(rare, pathOf(rare, hit), 5).unemployment[6], 10);
    expect(soonOf(rare, pathOf(rare, hit)).recessions!.homes[6]).toBeCloseTo(seenFrom(rare, pathOf(rare, hit), 5).recessions!.homes[6], 10);
    expect(soonOf(rare, pathOf(rare, hit)).rent[6]).toBeGreaterThan(worldOf(rare, pathOf(rare, hit)).rent[6]);
  });
});

describe('whose news are told', () => {
  it('each future as often as its share, with one draw for the whole life', () => {
    const all = paths(drawn(DRIFT));
    for (const i of [0, 7, 14])
      for (const f of FUTURE_IDS) {
        const { at, off } = mean(all.map((p) => +(toldFrom(p, i) === f)));
        expect(Math.abs(at - LIKELY[f] / 100), `${f} ${i}`).toBeLessThan(off);
      }
    // Without any movement it never changes.
    for (const p of paths(drawn(), 100)) expect(new Set(YEARS.map((_, i) => toldFrom(p, i))).size).toBe(1);
  });
});

it('a drawn world needs the likelihoods', () => {
  const none = { ...sim, manifest: { futures: [] } } as unknown as SimulationData;
  expect(() => lifeContext(none, testLifeData(), 'drawn')).toThrow('likelihoods');
  const id: FutureId = 'managed';
  expect(lifeContext(none, testLifeData(), id).drawn).toBeUndefined();
});
