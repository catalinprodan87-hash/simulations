/*
 * The inner state of one life. Money is a month in 2026 euros unless said otherwise; every index i counts years from 2026.
 *
 * `pay` is what a full-time job in Bucharest pays this person. A four-day week, life abroad, benefits and pensions are worked
 * out from it (see money.ts), so leaving any of them brings back the right amount.
 */
import { FIRST_YEAR, YEARS, type Year } from '../../data/years';
import { luckOf, quantile } from '../luck';
import { LIFE_NUMBERS, type HomeSpot, type LifeNumberId, type PlaceId } from '../numbers';
import { WORK_KINDS, type Character, type CityWorld, type Gender, type LifeContext, type LifeEvent, type Tenure, type WorkKind } from '../types';

export const LAST = YEARS.length - 1;
export const yearOf = (i: number): Year => FIRST_YEAR + i;

/** Rule: a child leaves the household's costs and care in the year they turn 19, when most have finished school. */
export const CHILD_GROWN = 19;
/** Rule: someone who took a course, or changed jobs or kind of work, can choose the same again after three years. */
export const AGAIN_AFTER = 3;
/** Rule: parents who would be over 105 today are not counted; nobody in the model lives past 110. */
export const OLDEST_PARENT = 105;
export const OLDEST = 110;
/** A four-day week is four fifths of the hours, the pay and the commutes. */
export const FOUR_DAYS = 0.8;
/** Of the kinds of work, the ones that can be done from home. */
export const REMOTE_KINDS: readonly WorkKind[] = ['office', 'tech', 'public', 'education'];

/** `ex`: pay of the other parent when they live apart and pay towards this child, else 0. `ours`: shared with today's partner. */
export type Kid = { age: number; ours: boolean; ex: number };

/** How a search for work began. 'lost': after a job, and the next pay is compared with it. 'first': after studies. 'new': the pay is known already. */
export type Search = 'lost' | 'first' | 'new';

export type State = {
  i: number;
  age: number;
  /** Average pay in the city compared with 2026. */
  level: number;
  /** The same in western Europe. */
  levelAbroad: number;
  alive: boolean;
  abroad: boolean;
  yearsAbroad: number;
  /** Years worked abroad since 2026, and the pension a month they have earned there, in 2026 euros. */
  yearsThere: number;
  pensionThere: number;
  status: 'working' | 'out' | 'student' | 'retired';
  /** An illness ended their working life before retirement age; stays true after it. */
  stopped: boolean;
  kind: WorkKind | null;
  pay: number;
  /** Pay never falls below this share of the minimum wage: all of it, or less for someone who told us less than a full-time minimum. */
  least: number;
  monthsOut: number;
  search: Search;
  /** What they get a month while out of work, as long as it lasts. */
  benefit: number;
  /** First year with a new employer. */
  newJob: boolean;
  extraHours: number;
  fourDay: boolean;
  remote: boolean;
  side: boolean;
  /** A finished course whose effect on pay and risk already counts. */
  trained: boolean;
  lastCourse: number;
  lastMove: number;
  partner: boolean;
  partnerPay: number;
  partnerLeast: number;
  partnerOut: boolean;
  partnerMonthsOut: number;
  partnerSearch: Search;
  partnerBenefit: number;
  partnerRetired: boolean;
  /** The same for today's partner. */
  partnerYearsThere: number;
  partnerPensionThere: number;
  kids: readonly Kid[];
  /** Ages of children who live with their other parent and are paid for. */
  away: readonly number[];
  /** Children they have had, wherever they live now, grown up or not. */
  children: number;
  /** The neighbourhood of the home; while abroad, the one they left. */
  place: PlaceId;
  tenure: Tenure;
  spot: HomeSpot;
  cheaper: boolean;
  /** The rent they told us, at the level of 2026 and of the neighbourhood they live in now; null when it is a usual one. */
  ownRent: number | null;
  /** Bought or owned together with today's partner. */
  homeOurs: boolean;
  /**
   * While they live with a partner: how much of what the two have (savings, and the home when it is `homeOurs`, less the loan) was the
   * reader's before. The rest is common, and a separation halves it. Below zero: debts they brought.
   */
  ownMoney: number;
  /** They sold their home to rent, by choice: in the 100 lives they do not buy again, until they own a home once more by a choice of their own. */
  sold: boolean;
  /** Price of the home compared with a two-room flat. */
  size: number;
  /** Still owed, and the monthly payment, both in 2026 euros. */
  balance: number;
  payment: number;
  /** Below zero is debt. */
  savings: number;
  owing: boolean;
  /** No money left: living on less than the basic costs. */
  short: boolean;
  ill: boolean;
  sport: boolean;
  checked: boolean;
  club: boolean;
  together: boolean;
  budget: boolean;
  insulated: boolean;
  /** Gains in closeness and learning. They fade when what brought them has ended. */
  gain: { together: number; club: number; hobby: number; course: number };
  /** Hours a week that only this year took. */
  onceHours: number;
  /** One-off costs of the year that come out of the year's money, then out of savings. */
  oneOff: number;
  /** The year's costs of selling and buying a home, already paid out of the money of that deal. */
  dealFees: number;
  /** Living parents the reader told us about. `one`: only one lives, and we don't know which. */
  parents: { mother: boolean; father: boolean; one: boolean };
  /** Free hours at the start that count for closeness to friends. */
  startFree: number;
  /** Own income a month shown at the start of the year, for "more than before". */
  shown: number;
  lostJob: boolean;
  separated: boolean;
  childBorn: boolean;
};

/** One life being run: the person, the future and the luck. `ordinary`: makes ordinary decisions and can die (the 100 lives). */
export type Run = {
  c: Character;
  ctx: LifeContext;
  w: CityWorld;
  ordinary: boolean;
  /** Luck, 0 to 1, of one event in year i. */
  d: (key: string, i: number) => number;
  /** This life's own value of a number. It is asked for only once it takes effect: what it brings, costs or changes is then known. */
  own: (id: LifeNumberId) => number;
  /** A draw made once for a whole life, 0 to 1, asked for like `own`. */
  once: (key: OnceKey) => number;
  /** The values asked for so far, by `own` and `once`. */
  seen: Map<string, number>;
  /** The average; `neutral` stands in for a number that left with a dropped action. */
  n: (id: LifeNumberId, neutral?: number) => number;
};

/** `payPlace`: where their first pay lies among people in that work. `partnerAbroadPay`: where a partner's pay lies in western Europe. */
export type OnceKey = 'payPlace' | 'partnerAbroadPay';

/**
 * `known`: what the reader's life has already shown (`Run.seen` of that life). A life that goes on from there is the same person with
 * other luck ahead, so these values stay the reader's, and only the others are drawn anew.
 */
export function newRun(c: Character, ctx: LifeContext, seed: string, ordinary: boolean, known?: ReadonlyMap<string, number>): Run {
  const lucky = luckOf(seed);
  const seen = new Map<string, number>(known);
  const once = (key: string, value: () => number) => {
    let v = seen.get(key);
    if (v === undefined) seen.set(key, (v = value()));
    return v;
  };
  return {
    c,
    ctx,
    w: ctx.world,
    ordinary,
    d: (key, i) => lucky(key, FIRST_YEAR + i),
    n: (id, neutral = 0) => ctx.numbers[id]?.mid ?? neutral,
    seen,
    own: (id) => once(id, () => (LIFE_NUMBERS[id].spread === 'people' ? quantile(ctx.numbers[id], lucky(id, 0)) : ctx.numbers[id].mid)),
    once: (key) => once(key, () => lucky(key, FIRST_YEAR)),
  };
}

/** The value for a woman, a man, or the average of the two for another gender. */
export const byGender = (g: Gender, woman: number, man: number) => (g === 'woman' ? woman : g === 'man' ? man : (woman + man) / 2);

/** Legal retirement age in year i. Women's rises in equal steps from 2026 to 2035. */
export function retireAge(run: Run, g: Gender, i: number): number {
  const from = run.n('retire.ageWoman2026');
  const woman = from + (run.n('retire.ageWoman2035') - from) * Math.min(1, i / 9);
  return byGender(g, woman, run.n('retire.ageMan'));
}

export const isKind = (work: string | undefined): work is WorkKind => (WORK_KINDS as readonly string[]).includes(work ?? '');

export type Events = LifeEvent[] | undefined;
