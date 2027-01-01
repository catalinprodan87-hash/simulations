/*
 * The world drawn for one life, where nobody knows which future comes. In every year it is a mix of the three written futures. In
 * 2026 their shares are the likelihoods. One future, drawn by the likelihoods and never shown while the life goes on, is where
 * this world is heading; each year the shares move, mostly by chance and a little towards it. A recession or an energy crisis can come on
 * top. The world has its own luck: nothing in it depends on the person, and nothing they do changes it.
 *
 * Over all worlds the average stays exactly what the likelihoods say, in every year. The shares move the way the odds of someone
 * would who gets one more noisy hint a year about where the world is heading: on average such odds do not move. Hence the values are
 * plain averages of the futures' values, also for indexes (an average of logs would come out lower), and what the shocks do on average
 * is taken off.
 */
import { FIRST_YEAR, FUTURE_IDS, YEARS, type FutureId } from '../data/years';
import { luckOf, normal } from './luck';
import type { LifeNumberId } from './numbers';
import type { CityWorld, Life, LifeContext } from './types';

export type Weights = Record<FutureId, number>;
/** What stays of the shocks so far, year by year: 1 in the first year of one, half of it after a half-life; those that overlap add up. */
export type Shocks = { begins: boolean[]; left: number[] };
export type WorldPath = {
  /** Where this world is heading. Never told before 2040, and nothing that is told before then may depend on it. */
  heading: FutureId;
  weights: Weights[];
  recession: Shocks;
  energy: Shocks;
  /** Drawn once, 0 to 1: with the shares of a year it picks the future whose news are told (`toldFrom`). */
  news: number;
};

type Drawn = Pick<LifeContext, 'numbers' | 'world' | 'drawn'>;
type Series = Exclude<keyof CityWorld, 'future' | 'recessions'>;
const mid = (ctx: Drawn, id: LifeNumberId) => ctx.numbers[id]?.mid ?? 0;

const drawnFrom = (weights: Weights, u: number): FutureId => {
  let sum = 0;
  return FUTURE_IDS.find((f) => (sum += weights[f]) > u) ?? FUTURE_IDS.reduce((a, f) => (weights[f] > weights[a] ? f : a));
};

const KEYS = Object.fromEntries(FUTURE_IDS.map((f) => [f, `world ${f}`])) as Record<FutureId, string>;
const SHOCKS = {
  recession: { rate: 'world.recessionRate', years: 'world.recessionYears', key: 'world recession' },
  energy: { rate: 'world.energyRate', years: 'world.energyYears', key: 'world energy crisis' },
} as const satisfies Record<string, { rate: LifeNumberId; years: LifeNumberId; key: string }>;
type Shock = keyof typeof SHOCKS;
const rate = (ctx: Drawn, shock: Shock) => mid(ctx, SHOCKS[shock].rate) / 100;
/** The share of an effect that is still there a year later. */
const keeps = (ctx: Drawn, shock: Shock) => {
  const half = mid(ctx, SHOCKS[shock].years);
  return half > 0 ? 0.5 ** (1 / half) : 0;
};

/**
 * The course of a world, for a context with `drawn`. `known`: the same world up to and with year `until`, and from there another one that
 * can follow: it heads for a future drawn from the shares of that year, which is all that can be known about it by then, with
 * luck of its own. The heading of the known one is not read.
 */
export function pathOf(ctx: Drawn, seed: string, known?: { path: WorldPath; until: number }): WorldPath {
  const lucky = luckOf(seed);
  const u = (key: string, i: number) => lucky(key, FIRST_YEAR + i);
  const from = known ? Math.min(known.until, YEARS.length - 1) : 0;
  const weights: Weights[] = known ? known.path.weights.slice(0, from + 1) : [{ ...ctx.drawn!.likely }];
  const heading = drawnFrom(weights[from], u('world heading', 0));
  const d = mid(ctx, 'world.drift') / Math.SQRT2;
  for (let i = from + 1; i < YEARS.length; i++) {
    const last = weights[i - 1];
    const next = {} as Weights;
    let sum = 0;
    for (const f of FUTURE_IDS) sum += next[f] = d === 0 ? last[f] : last[f] * Math.exp(d * (normal(u(KEYS[f], i)) + (f === heading ? d : 0)));
    for (const f of FUTURE_IDS) next[f] /= sum;
    weights.push(next);
  }
  const shocks = (shock: Shock): Shocks => {
    const begins = known ? known.path[shock].begins.slice(0, from + 1) : [false];
    const left = known ? known.path[shock].left.slice(0, from + 1) : [0];
    const [p, keep] = [rate(ctx, shock), keeps(ctx, shock)];
    for (let i = from + 1; i < YEARS.length; i++) {
      begins.push(u(SHOCKS[shock].key, i) < p);
      left.push(left[i - 1] * keep + +begins[i]);
    }
    return { begins, left };
  };
  return { heading, weights, recession: shocks('recession'), energy: shocks('energy'), news: known ? known.path.news : u('world news', 0) };
}

/** The course of the world of this life, or none in a written future. */
export const lifePath = (life: Pick<Life, 'seed' | 'world'>, ctx: LifeContext): WorldPath | undefined => (ctx.drawn ? pathOf(ctx, life.world ?? life.seed) : undefined);

/** How much of a shock there is in year i of the average world. */
function usually(ctx: Drawn, shock: Shock): number[] {
  const [p, keep] = [rate(ctx, shock), keeps(ctx, shock)];
  const out = [0];
  for (let i = 1; i < YEARS.length; i++) out.push(out[i - 1] * keep + p);
  return out;
}

const SERIES: readonly Series[] = ['unemployment', 'tasksAutomated', 'gdpPerPerson', 'rent', 'energyIndex', 'conflictIndex', 'commuteMinutes', 'pm25', 'loneliness', 'birthsPerWoman'];
/** What a shock in its first year does to these, as a share. */
const EFFECTS: Partial<Record<Series, { shock: Shock; by: (ctx: Drawn) => number }>> = {
  unemployment: { shock: 'recession', by: (ctx) => mid(ctx, 'world.recessionUnemployment') / 100 },
  // A fall, whichever sign the data gives it.
  gdpPerPerson: { shock: 'recession', by: (ctx) => -Math.abs(mid(ctx, 'world.recessionGdp')) / 100 },
  energyIndex: { shock: 'energy', by: (ctx) => mid(ctx, 'world.energyPrice') / 100 },
};

/**
 * Rents and prices of homes do not fall at once: the whole effect is there this many years after the recession began, and it then
 * comes back, half of it in as many years again. k: years since the beginning.
 */
function delayed(ctx: Drawn): number[] {
  const most = mid(ctx, 'world.recessionHomeYears');
  return YEARS.map((_, k) => (k <= most ? (k + 1) / (most + 1) : 0.5 ** ((k - most) / most)));
}
/** What is known of the shocks in each year: how much there is of one, and whether a recession began in year j as seen from year i; where that is not known, its chance. */
type Shown = { left: (shock: Shock) => number[]; began: (j: number, i: number) => number };
const shownBy = (path: WorldPath): Shown => ({ left: (shock) => path[shock].left, began: (j) => +path.recession.begins[j] });

/** What the recessions do to rents or homes, year by year, more or less than in the average world; undefined where they do nothing. */
function fallen(ctx: Drawn, id: 'world.recessionRents' | 'world.recessionHomes', { began }: Shown): number[] | undefined {
  // A fall, whichever sign the data gives it.
  const by = Math.abs(mid(ctx, id)) / 100;
  if (!by) return undefined;
  const [usual, effect] = [rate(ctx, 'recession'), delayed(ctx)];
  return YEARS.map((_, i) => {
    let more = 0;
    for (let j = 1; j <= i; j++) more += (began(j, i) - usual) * effect[i - j];
    return 1 - by * more;
  });
}

/** The average of the futures' values by these shares; where all have the same value, that value itself. */
export function mixed(weights: Weights, value: (f: FutureId) => number): number {
  const [a, b, c] = [value('ai-boom'), value('fractured'), value('managed')];
  return a === b && b === c ? a : weights['ai-boom'] * a + weights.fractured * b + weights.managed * c;
}

/** What the shocks of year i, more or fewer than in the average world, do to a series: 1.1 is 10% more. */
function shocked(ctx: Drawn, key: Series, shown: Shown): number[] | undefined {
  if (key === 'rent') return fallen(ctx, 'world.recessionRents', shown);
  const effect = EFFECTS[key];
  const by = effect?.by(ctx);
  if (!effect || !by) return undefined;
  const usual = usually(ctx, effect.shock);
  return shown.left(effect.shock).map((l, i) => 1 + by * (l - usual[i]));
}

function build(ctx: Drawn, weights: readonly Weights[], shown: Shown): CityWorld {
  const { futures } = ctx.drawn!;
  const world = { future: 'drawn' } as CityWorld;
  for (const key of SERIES) {
    const [a, b, c] = [futures['ai-boom'][key], futures.fractured[key], futures.managed[key]];
    const factors = shocked(ctx, key, shown);
    world[key] = a.map((v, i) => {
      const w = weights[i];
      const value = v === b[i] && v === c[i] ? v : w['ai-boom'] * v + w.fractured * b[i] + w.managed * c[i];
      return factors ? value * factors[i] : value;
    });
  }
  const [rents, homes] = (['world.recessionRents', 'world.recessionHomes'] as const).map((id) => fallen(ctx, id, shown));
  const none = YEARS.map(() => 1);
  return rents || homes ? { ...world, recessions: { rents: rents ?? none, homes: homes ?? none } } : world;
}

/** What the shocks of a world do to one series, year by year, as `shocked`; undefined where they do nothing. */
export const shockFactors = (ctx: Drawn, path: WorldPath, key: Series): number[] | undefined => shocked(ctx, key, shownBy(path));

/** The numbers of a world, year by year. */
export const worldOf = (ctx: Drawn, path: WorldPath): CityWorld => build(ctx, path.weights, shownBy(path));

/** What can be expected of a shock k years after there was this much of it: what stays, and the new ones that usually come. */
function expected(ctx: Drawn, shock: Shock, left: number, k: number): number {
  const keep = keeps(ctx, shock);
  let l = left;
  for (let j = 0; j < k; j++) l = l * keep + rate(ctx, shock);
  return l;
}

/** The world as someone sees it in year i: that far as it was, and then what can be expected on average. */
export const seenFrom = (ctx: Drawn, path: WorldPath, i: number): CityWorld =>
  build(ctx, path.weights.map((w, k) => (k <= i ? w : path.weights[i])), {
    left: (shock) => path[shock].left.map((l, k) => (k <= i ? l : expected(ctx, shock, path[shock].left[i], k - i))),
    began: (j) => (j <= i ? +path.recession.begins[j] : rate(ctx, 'recession')),
  });

/** Each year as it could be expected one year before: what is told about "the next year" while it has not come. */
export const soonOf = (ctx: Drawn, path: WorldPath): CityWorld =>
  build(ctx, path.weights.map((w, k) => (k === 0 ? w : path.weights[k - 1])), {
    left: (shock) => path[shock].left.map((l, k) => (k === 0 ? l : expected(ctx, shock, path[shock].left[k - 1], 1))),
    began: (j, i) => (j < i ? +path.recession.begins[j] : rate(ctx, 'recession')),
  });

/** The average of all worlds: `LifeContext.world` where the world is drawn. */
export const averageWorld = (drawn: NonNullable<LifeContext['drawn']>): CityWorld => {
  const world = { future: 'drawn' } as CityWorld;
  for (const key of SERIES) world[key] = drawn.futures.managed[key].map((_, i) => mixed(drawn.likely, (f) => drawn.futures[f][key][i]));
  return world;
};

/** The future whose news are told in year i. It changes only when the shares have moved far enough. */
export const toldFrom = (path: WorldPath, i: number): FutureId => drawnFrom(path.weights[i], path.news);
