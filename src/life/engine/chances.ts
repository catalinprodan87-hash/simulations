/* How likely the things nobody chooses are, for this person in the year from i to i + 1. All are shares from 0 to 1. */
import type { LifeNumberId } from '../numbers';
import { WORK_KINDS, type Gender, type LifeContext, type WorkKind } from '../types';
import { next, passOn } from './money';
import { byGender, coupleAge, motherAge, waitsForCare, type Run, type Search, type State } from './state';

const PUBLIC: readonly WorkKind[] = ['public', 'education', 'care'];
const clamp = (p: number, max = 0.98) => Math.max(0, Math.min(max, p));

/**
 * How far the exposure of a kind of work is from the average of all kinds, as a share. The city's unemployment and growth already
 * hold what machines do to the average worker, so only this difference moves one kind of work against another. No number says how
 * common each kind is, so the average is the plain one.
 */
export function extraExposure(run: Run, kind: WorkKind): number {
  let extra = exposures.get(run.ctx.numbers);
  if (!extra) {
    const average = WORK_KINDS.reduce((sum, k) => sum + run.n(`exposure.${k}`), 0) / WORK_KINDS.length;
    extra = Object.fromEntries(WORK_KINDS.map((k) => [k, (run.n(`exposure.${k}`) - average) / 100])) as Record<WorkKind, number>;
    exposures.set(run.ctx.numbers, extra);
  }
  return extra[kind];
}
/** Calculated once for a set of numbers: a year of suggestions asks for it hundreds of thousands of times. */
const exposures = new WeakMap<LifeContext['numbers'], Record<WorkKind, number>>();

/** Change in the risk from machines doing more tasks than in 2026, for this kind of work compared with the average. */
const machines = (run: Run, i: number, kind: WorkKind) =>
  Math.max(0.01, 1 + (run.n('jobLoss.aiPass') / 100) * extraExposure(run, kind) * ((run.w.tasksAutomated[i] - run.w.tasksAutomated[0]) / 10));

const ageRisk = (run: Run, age: number) => (age < 30 ? run.n('jobLoss.under30') : age >= 50 ? run.n('jobLoss.over50') : 1);

/** Losing the job in the coming year. */
export function lossChance(run: Run, s: State): number {
  if (s.status !== 'working' || !s.kind) return 0;
  const to = next(s.i);
  return clamp(
    (run.n('jobLoss.base') / 100) *
      ageRisk(run, s.age) *
      run.n(PUBLIC.includes(s.kind) ? 'jobLoss.public' : 'jobLoss.private') *
      passOn(run.w.unemployment, to, run.n('jobLoss.unemploymentPass')) *
      machines(run, to, s.kind) *
      (s.trained ? Math.max(0, 1 + run.n('act.course.jobLoss') / 100) : 1) *
      (s.newJob ? run.n('act.raise.newJobRisk', 1) : 1),
  );
}

/** The same for a partner, whose kind of work we don't know: no extra effect of machines. */
export const partnerLossChance = (run: Run, s: State): number =>
  !s.partner || s.partnerOut || s.partnerRetired || s.partnerStopped || s.partnerPay <= 0
    ? 0
    : clamp(
        (run.n('jobLoss.base') / 100) *
          ageRisk(run, s.partnerAge) *
          passOn(run.w.unemployment, next(s.i), run.n('jobLoss.unemploymentPass')),
      );

type Seeker = Pick<State, 'i' | 'age' | 'stopped' | 'monthsOut' | 'search'>;
/** The partner's search, in the same shape. */
export const partnerSeeks = (s: State): Seeker => ({ i: s.i, age: s.partnerAge, stopped: false, monthsOut: s.partnerMonthsOut, search: s.partnerSearch });

/** Which number says how likely it is to find work now. */
export const findId = (s: { monthsOut: number; search: Search }): LifeNumberId =>
  s.monthsOut >= 12 ? 'jobFind.later' : s.search === 'first' ? 'jobFind.firstJob' : 'jobFind.year';

/**
 * Finding work in the coming year: the chance, and when it happens (in years) given their luck v. The chance is the same in every
 * week of the first year without work, and another one in every week after it.
 */
export function finding(run: Run, s: Seeker): { chance: number; wait: (v: number) => number } {
  if (s.stopped) return { chance: 0, wait: () => Infinity };
  const effects = (s.age >= 50 ? run.n('jobFind.over50') : 1) * passOn(run.w.unemployment, next(s.i), -run.n('jobFind.unemploymentPass'));
  const pace = (id: LifeNumberId) => -Math.log(1 - clamp((run.n(id) / 100) * effects));
  const first = pace(findId(s));
  const later = pace('jobFind.later');
  /** The part of the coming year at the first pace. */
  const part = Math.max(0, Math.min(1, 1 - s.monthsOut / 12));
  return {
    chance: 1 - Math.exp(-first * part - later * (1 - part)),
    wait: (v) => {
      const needed = -Math.log(1 - v);
      if (needed <= first * part) return first > 0 ? needed / first : 0;
      return later > 0 ? part + (needed - first * part) / later : Infinity;
    },
  };
}

/** Chance (%) of having work a year from now; none for someone who looks for none while they help a parent. A job can be lost at any moment of the year and a new one found before its end. */
export function workNextYear(run: Run, s: State): number | null {
  if (s.status === 'student' || s.status === 'retired' || waitsForCare(s)) return null;
  if (s.status === 'out') return 100 * finding(run, s).chance;
  const find = finding(run, { ...s, monthsOut: 0, search: 'lost' }).chance;
  const again = find > 0 ? 1 + find / Math.log(1 - find) : 0;
  return 100 * (1 - lossChance(run, s) * (1 - again));
}

const byAge = <T extends string>(age: number, bands: readonly [number, T][]): T => bands.find(([below]) => age < below)![1];

export const illnessId = (age: number): LifeNumberId =>
  byAge(age, [[30, 'illness.under30'], [45, 'illness.30to44'], [60, 'illness.45to59'], [Infinity, 'illness.60plus']]);

/** Falling ill within a year at this age, in the air of 2026 and without the effect of habits. */
function illnessRate(run: Pick<Run, 'n'>, g: Gender, age: number): number {
  const women = run.n('illness.women');
  // The number compares women with the average, so men are as far on the other side of it.
  return (run.n(illnessId(age)) / 100) * byGender(g, women, 2 - women);
}

const airRisk = (run: Run, i: number) => (1 + run.n('illness.airPass') / 100) ** ((run.w.pm25[next(i)] - run.w.pm25[0]) / 5);

export function illnessChance(run: Run, s: State): number {
  if (s.ill) return 0;
  const air = airRisk(run, s.i);
  const habits = (s.sport ? Math.max(0, 1 + run.n('act.sport.illness') / 100) : 1) * (s.checked ? Math.max(0, 1 + run.n('act.check.illness') / 100) : 1);
  return clamp(illnessRate(run, run.c.gender, s.age) * air * habits);
}

/** The same for the partner, whose gender and habits are not known. */
export const partnerIllnessChance = (run: Run, s: State): number => (s.partner && !s.partnerIll ? clamp(illnessRate(run, 'other', s.partnerAge) * airRisk(run, s.i)) : 0);

type DeathBand = '18to29' | '30to44' | '45to59' | '60to69' | '70to79' | '80plus' | '90plus';
const deathBand = (age: number): DeathBand =>
  byAge(age, [[30, '18to29'], [45, '30to44'], [60, '45to59'], [70, '60to69'], [80, '70to79'], [90, '80plus'], [Infinity, '90plus']]);
export const deathIds = (age: number): LifeNumberId[] => [`death.woman${deathBand(age)}`, `death.man${deathBand(age)}`];

/** Asked hundreds of thousands of times with the same few answers: each gender and age is calculated once for a set of numbers. */
function byGenderAndAge<T>(calculate: (run: Run, g: Gender, age: number) => T): (run: Run, g: Gender, age: number) => T {
  const tables = new WeakMap<LifeContext['numbers'], Record<Gender, T[]>>();
  return (run, g, age) => {
    let table = tables.get(run.ctx.numbers);
    if (!table) tables.set(run.ctx.numbers, (table = { woman: [], man: [], other: [] }));
    return (table[g][age] ??= calculate(run, g, age));
  };
}

/** Dying within a year at this age, with and without an illness together: the published rate. Used for parents and partners, whose health is not known. */
export const deathChance = byGenderAndAge((run, g, age): number => {
  const [woman, man] = deathIds(age);
  return clamp(byGender(g, run.n(woman), run.n(man)) / 1000, 1);
});

/** Rule: at 16, where the yearly illness rates start to be added up, 1% are ill (assumption a-life-illness-now). */
const FIRST_ILL = { age: 16, share: 0.01 };
const illShares = new WeakMap<LifeContext['numbers'], Partial<Record<Gender, number[]>>>();
/**
 * Share of people of this age who have a long-lasting illness today: the model's own yearly rates added up from 16. The published
 * shares (`illness.now…`) cover wide age groups, in which the share rises about tenfold from 45 to 64; the added-up shares fit them.
 */
export function illShare(run: Pick<Run, 'n' | 'ctx'>, g: Gender, age: number): number {
  const { numbers } = run.ctx;
  let kept = illShares.get(numbers);
  if (!kept) illShares.set(numbers, (kept = {}));
  const shares = (kept[g] ??= [FIRST_ILL.share]);
  const at = Math.max(0, age - FIRST_ILL.age);
  while (shares.length <= at) {
    const p = shares[shares.length - 1];
    shares.push(p + (1 - p) * illnessRate(run, g, FIRST_ILL.age + shares.length - 1));
  }
  return shares[at];
}

const illDeathId = (age: number): LifeNumberId => (age < 65 ? 'death.illUnder65' : 'death.ill65plus');
/** What splits the deaths of an age between ill and well: how much more often the ill die, and the yearly rates that add up to the share of ill people. */
export const illDeathIds = (age: number): LifeNumberId[] => [
  illDeathId(age), ...new Set(Array.from({ length: Math.max(0, age - FIRST_ILL.age) }, (_, i) => illnessId(FIRST_ILL.age + i))), 'illness.women',
];

/**
 * The published rate, split between people with a long-lasting illness and people without one. With a share p of ill people who die
 * k times as often, the risk without an illness is rate / (1 + p (k - 1)), so both groups together give the published rate.
 */
export function deathRisks(run: Run, g: Gender, age: number): { all: number; well: number; ill: number } {
  const all = deathChance(run, g, age);
  const [well, ill] = split(all, illShare(run, g, age), run.n(illDeathId(age), 1));
  return { all, well, ill };
}

/** A rate split over two groups, of which the second, a share p of all, has k times the risk of the first. */
function split(all: number, p: number, k: number): [first: number, second: number] {
  const first = all / (1 + p * (k - 1));
  // Nobody dies more than surely: the others then carry the rest of the rate.
  return k * first <= 1 ? [first, k * first] : [Math.max(0, (all - p) / (1 - p)), 1];
}

/**
 * The risk of this life. Whoever did not say whether they are ill has the published one all their life, which stands for ill and well
 * together: to raise it once they fall ill would count the illnesses inside it a second time.
 */
export function dyingChance(run: Run, s: State): number {
  const risks = deathRisks(run, run.c.gender, s.age);
  return run.c.ill === undefined ? risks.all : s.ill ? risks.ill : risks.well;
}

/** The three published shares of people who need daily help, each at the average age of the people it is about. */
const HELP_POINTS = [
  { id: 'help.now65to74', age: 70 },
  { id: 'help.now75to84', age: 79 },
  { id: 'help.now85plus', age: 89 },
] as const satisfies readonly { id: LifeNumberId; age: number }[];
/** Nothing is published below this age: the share stays as it is here. */
const HELP_FROM = 65;
export const helpNowId = (age: number): LifeNumberId => byAge(age, [[75, 'help.now65to74'], [85, 'help.now75to84'], [Infinity, 'help.now85plus']]);
const helpShares = new WeakMap<LifeContext['numbers'], number[]>();

/**
 * Share of living people of this age who need help every day. Published for three wide age groups only: between them the odds rise by the
 * same factor with each year of age, and past them they go on in the same way (a-life-help-need).
 */
export function helpShare(run: Pick<Run, 'n' | 'ctx'>, age: number): number {
  const { numbers } = run.ctx;
  let shares = helpShares.get(numbers);
  if (!shares) helpShares.set(numbers, (shares = Array.from({ length: 121 }, (_, a) => shareAt(run, a))));
  return shares[Math.min(shares.length - 1, Math.max(0, Math.round(age)))];
}

function shareAt(run: Pick<Run, 'n'>, age: number): number {
  const at = Math.max(HELP_FROM, age);
  const [a, b] = at < HELP_POINTS[1].age ? [HELP_POINTS[0], HELP_POINTS[1]] : [HELP_POINTS[1], HELP_POINTS[2]];
  const [p, q] = [clamp(run.n(a.id) / 100), clamp(run.n(b.id) / 100)];
  if (p <= 0 || q <= 0 || p >= 1 || q >= 1) return at < (a.age + b.age) / 2 ? p : q;
  const odds = (x: number) => Math.log(x / (1 - x));
  return 1 / (1 + Math.exp(-(odds(p) + ((odds(q) - odds(p)) * (at - a.age)) / (b.age - a.age))));
}

/** A parent's year: the published risk of dying at this age, split between those who need daily help and the others. No illness is counted beside it. */
export const parentRisks = byGenderAndAge((run, g, age): { all: number; others: number; needs: number } => {
  const all = deathChance(run, g, age);
  const [others, needs] = split(all, helpShare(run, age), run.n('help.dies', 1));
  return { all, others, needs };
});

/**
 * Starting to need daily help within a year, for someone who did not need it and lives on. No yearly rate is published. This is the one
 * that turns the share at this age into the share a year older, after more of those who need help than of the others have died. It is a
 * net chance: people who get better are already taken off it, so a need that has begun stays.
 */
export const needChance = byGenderAndAge((run, g, age): number => {
  const [now, then] = [helpShare(run, age), helpShare(run, age + 1)];
  const { all, others, needs } = parentRisks(run, g, age);
  const left = (1 - now) * (1 - others);
  return left <= 0 ? 0 : clamp((then * (1 - all) - now * (1 - needs)) / left);
});

export const separationId = (age: number): LifeNumberId => (age < 40 ? 'separation.under40' : 'separation.over40');
/** The number is per couple, with divorces placed by the ages of women and men together: the couple's average age counts. */
export const separationChance = (run: Run, s: State) => (s.partner ? clamp(run.n(separationId(coupleAge(s))) / 100) : 0);

const womanBand = (age: number) => (age < 30 ? 'under30' : age < 35 ? '30to34' : age < 40 ? '35to39' : '40to44');
export const conceiveId = (age: number): LifeNumberId => `conceive.${womanBand(age)}`;
/** Rule: no births from this age of the mother on; the numbers end there. */
export const LAST_BIRTH = 45;
/** Having a child within a year when a couple tries, by the age of the mother. */
export const conceiveChance = (run: Run, s: State) => (s.partner && motherAge(run, s) < LAST_BIRTH ? clamp(run.n(conceiveId(motherAge(run, s))) / 100) : 0);

const BIRTHS: Record<ReturnType<typeof womanBand>, LifeNumberId> = {
  under30: 'ordinary.birthUnder30', '30to34': 'ordinary.birth30to34', '35to39': 'ordinary.birth35to39', '40to44': 'ordinary.birth40to44',
};
export const birthId = (age: number): LifeNumberId => BIRTHS[womanBand(age)];
/**
 * Having a child in an ordinary year: today's rate at this age, by the children they already have, moving with the city's births per
 * woman. Trying for a child (`conceiveChance`) goes by age alone: it is about how fast a pregnancy comes, not about wanting one.
 */
export const ordinaryBirth = (run: Run, s: State) =>
  s.partner && motherAge(run, s) < LAST_BIRTH
    ? clamp((run.n(birthId(motherAge(run, s))) / 100) * run.n(s.children === 0 ? 'ordinary.birthFirst' : s.children === 1 ? 'ordinary.birthSecond' : 'ordinary.birthThird', 1) * (run.w.birthsPerWoman[next(s.i)] / run.w.birthsPerWoman[0]))
    : 0;

export const partnerId = (age: number): LifeNumberId => (age < 40 ? 'ordinary.partnerUnder40' : age < 60 ? 'ordinary.partnerOver40' : 'ordinary.partnerOver60');
export const abroadId = (age: number): LifeNumberId => (age < 40 ? 'ordinary.abroadUnder40' : age < 60 ? 'ordinary.abroadOver40' : 'ordinary.abroadOver60');
/** A single person starting to live with a partner: chance, like separation, for the reader as for the 100 lives. */
export const partnerChance = (run: Run, s: State) => (s.partner ? 0 : clamp(run.n(partnerId(s.age)) / 100));
