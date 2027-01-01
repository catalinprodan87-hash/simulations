/* How likely the things nobody chooses are, for this person in the year from i to i + 1. All are shares from 0 to 1. */
import type { LifeNumberId } from '../numbers';
import { EDUCATIONS, FACTORS, type Education, type LevelOf, type Start } from '../factors';
import { chanceOf, dyingOf, illAlready, isPlain, type Dying, type Known } from '../odds';
import { WORK_KINDS, type Gender, type LifeContext, type WorkKind } from '../types';
import { city, numbers } from '../words';
import { next, passOn } from './money';
import { OLDEST, byGender, coupleAge, higherOf, motherAge, tenureOf, togetherOf, waitsForCare, type Run, type Search, type State } from './state';
import { oddsOf, ofPartner, ofReader, schooling, stepped, unsureOf, usually, withBeliefs, withKnown, type Origin, type Trail, type Unsure } from './why';

const PUBLIC: readonly WorkKind[] = ['public', 'education', 'care'];
/** Nothing but dying and going on to study is ever sure: the most of 100 that luck can bring. */
const MOST = 0.98;
const clamp = (p: number, max = MOST) => Math.max(0, Math.min(max, p));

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

const ageRiskId = (age: number): LifeNumberId | null => (age < 30 ? 'jobLoss.under30' : age >= 50 ? 'jobLoss.over50' : null);
/** Losing a job at this age: the usual rate, before anything else is known. */
function usualLoss(run: Run, age: number, why: Trail | undefined): number {
  const id = ageRiskId(age);
  const usual = (run.n('jobLoss.base') / 100) * (id ? run.n(id) : 1);
  if (why) usually(why, usual, `employees ${age < 30 ? 'under 30' : age < 50 ? 'of 30 to 49' : 'of 50 and over'}`, numbers('jobLoss.base', ...(id ? [id] : [])));
  return usual;
}
const UNEMPLOYMENT = 'unemployment this year';

/**
 * Losing the job in the coming year. `why`: filled with the steps to it, as in all chances below. Years in the job that nobody knows are those
 * of a job of 2026, since every later one began here: at least as many as were lived here (`atLeast`; the same for a partner and a couple).
 */
export function lossChance(run: Run, s: State, why?: Trail): number {
  if (s.status !== 'working' || !s.kind) return 0;
  const to = next(s.i);
  const isPublic = PUBLIC.includes(s.kind);
  const usual = usualLoss(run, s.age, why);
  const sector = run.n(isPublic ? 'jobLoss.public' : 'jobLoss.private');
  if (why) stepped(why, isPublic ? 'work in public administration, education or health' : 'a job in the private sector', sector, s.kind === run.c.work ? 'you' : 'life', numbers(isPublic ? 'jobLoss.public' : 'jobLoss.private'));
  const course = s.trained ? Math.max(0, 1 + run.n('act.course.jobLoss') / 100) : 1;
  const unemployment = passOn(run.w.unemployment, to, run.n('jobLoss.unemploymentPass'));
  const tasks = machines(run, to, s.kind);
  const known: Known = { age: s.age, education: s.education, contract: s.contract, tenure: tenureOf(s.jobYears), atLeast: s.i };
  const chance = oddsOf(run, 'loseJob', known, usual * sector * unemployment * tasks * course, MOST, why, why && ofReader(run, s));
  if (why) {
    stepped(why, 'a finished course in digital skills', course, 'choice', numbers('act.course.jobLoss'));
    stepped(why, UNEMPLOYMENT, unemployment, 'world', [...numbers('jobLoss.unemploymentPass'), ...city('unemployment')]);
    stepped(why, 'what machines do in this kind of work', tasks, 'world', [...numbers(`exposure.${s.kind}`, 'jobLoss.aiPass'), ...city('tasksAutomatedShare')]);
  }
  return chance;
}

/**
 * The schooling of a partner, or where nobody told it that of the reader, which says something about it (odds.ts). Of the partner of
 * 2026 it is the one the reader told: a degree finished since says nothing about them.
 */
function partnersSchooling(run: Run, s: State): Pick<Known, 'education' | 'livesWith'> {
  const { partnerEducation: education } = s;
  return education === undefined ? { livesWith: s.partnerFrom === 0 ? run.c.start?.education : s.education } : { education };
}

/** Where that comes from: a degree finished in this life was not told. */
const partnersOrigin = (run: Run, s: State): Origin => {
  const { education, livesWith } = partnersSchooling(run, s);
  return (factor) => (factor === 'education' ? schooling(run, education ?? livesWith)(factor) : ofPartner(factor));
};

/** The same for a partner, whose kind of work we don't know: no extra effect of machines. */
export function partnerLossChance(run: Run, s: State, why?: Trail): number {
  if (!s.partner || s.partnerOut || s.partnerRetired || s.partnerStopped || s.partnerPay <= 0) return 0;
  const usual = usualLoss(run, s.partnerAge, why);
  const unemployment = passOn(run.w.unemployment, next(s.i), run.n('jobLoss.unemploymentPass'));
  const known: Known = { age: s.partnerAge, ...partnersSchooling(run, s), contract: s.partnerContract, tenure: tenureOf(s.partnerJobYears), atLeast: s.i - s.partnerFrom };
  const chance = oddsOf(run, 'loseJob', known, usual * unemployment, MOST, why, why && partnersOrigin(run, s));
  if (why) stepped(why, UNEMPLOYMENT, unemployment, 'world', [...numbers('jobLoss.unemploymentPass'), ...city('unemployment')]);
  return chance;
}

type Seeker = Pick<State, 'i' | 'age' | 'stopped' | 'monthsOut' | 'search'> & Pick<Known, 'education' | 'livesWith'>;
/** The partner's search, in the same shape. */
export const partnerSeeks = (run: Run, s: State): Seeker => ({ i: s.i, age: s.partnerAge, stopped: false, monthsOut: s.partnerMonthsOut, search: s.partnerSearch, ...partnersSchooling(run, s) });

/** Which number says how likely it is to find work now. */
export const findId = (s: { monthsOut: number; search: Search }): LifeNumberId =>
  s.monthsOut >= 12 ? 'jobFind.later' : s.search === 'first' ? 'jobFind.firstJob' : 'jobFind.year';

/**
 * Finding work in the coming year: the chance, and when it happens (in years) given their luck v. The chance is the same in every
 * week of the first year without work, and another one in every week after it.
 */
export function finding(run: Run, s: Seeker, why?: Trail): { chance: number; wait: (v: number) => number } {
  if (s.stopped) return { chance: 0, wait: () => Infinity };
  const aged = s.age >= 50 ? run.n('jobFind.over50') : 1;
  const unemployment = passOn(run.w.unemployment, next(s.i), -run.n('jobFind.unemploymentPass'));
  /** The part of the coming year at the first pace. */
  const part = Math.max(0, Math.min(1, 1 - s.monthsOut / 12));
  const paces = (known: Known, effects: number) => {
    const of = (id: LifeNumberId) => -Math.log(1 - chanceOf(run.ctx.numbers, 'findJob', known, (run.n(id) / 100) * effects, MOST));
    return [of(findId(s)), of('jobFind.later')] as const;
  };
  const within = ([first, later]: readonly [number, number]) => 1 - Math.exp(-first * part - later * (1 - part));
  const known: Known = { age: s.age, education: s.education, livesWith: s.livesWith };
  const [first, later] = paces(known, aged * unemployment);
  if (why) {
    // An effect works on the pace of each part of the year, so a step is what it makes of the chance of the whole year.
    usually(why, within(paces({ age: s.age }, aged)), seekers(s), numbers(findId(s), ...(part < 1 && s.monthsOut < 12 ? (['jobFind.later'] as const) : []), ...(s.age >= 50 ? (['jobFind.over50'] as const) : [])));
    const before = withKnown(run, 'findJob', known, (k) => within(paces(k, aged)), why, schooling(run, s.education ?? s.livesWith));
    if (before > 0) stepped(why, UNEMPLOYMENT, within([first, later]) / before, 'world', [...numbers('jobFind.unemploymentPass'), ...city('unemployment')]);
  }
  return {
    chance: within([first, later]),
    wait: (v) => {
      const needed = -Math.log(1 - v);
      if (needed <= first * part) return first > 0 ? needed / first : 0;
      return later > 0 ? part + (needed - first * part) / later : Infinity;
    },
  };
}
const seekers = (s: Seeker) => {
  const of = s.age >= 50 ? ' of 50 and over' : '';
  return s.monthsOut >= 12 ? `people${of} out of work for a year or more` : s.search === 'first' ? `new graduates${of}` : `people${of} who lost a job`;
};

/** Chance (%) of having work a year from now; none for someone who looks for none while they help a parent. A job can be lost at any moment of the year and a new one found before its end. */
export function workNextYear(run: Run, s: State): number | null {
  if (s.status === 'student' || s.status === 'retired' || waitsForCare(s)) return null;
  if (s.status === 'out') return 100 * finding(run, s).chance;
  const find = finding(run, { ...s, monthsOut: 0, search: 'lost' }).chance;
  const again = find > 0 ? 1 + find / Math.log(1 - find) : 0;
  return 100 * (1 - lossChance(run, s) * (1 - again));
}

const PEOPLE: Record<Gender, string> = { woman: 'women', man: 'men', other: 'people' };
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

const AIR = 'fine dust in the air this year';
const airRefs = () => [...numbers('illness.airPass'), ...city('airQualityPm25')];
const usualIllness = (run: Run, g: Gender, age: number, why: Trail | undefined): number => {
  const usual = illnessRate(run, g, age);
  if (why) usually(why, usual, `${PEOPLE[g]} ${byAge(age, [[30, 'under 30'], [45, 'of 30 to 44'], [60, 'of 45 to 59'], [Infinity, 'of 60 and over']])}`, numbers(illnessId(age), ...(g === 'other' ? [] : (['illness.women'] as const))));
  return usual;
};

/** What the reader said of their health and habits; their mood is what the life knows of it now (memory.ts). Whether they feel lonely stays as they told it: closeness to friends in this life has a scale of its own. */
const healthOf = ({ c }: Run, s: State): Known => {
  const { smoking, alcohol, sport, sleep, childhood, lonely } = c.start ?? NOTHING;
  return { age: s.age, gender: c.gender, education: s.education, smoking, alcohol, sport, sleep, mood: s.mood, childhood, lonely, debts: s.debts };
};
const NOTHING: Start = {};

/**
 * Sport that began in this life counts by what studies call its effect, not by the whole difference between people who exercise and
 * others: the answer of 2026 stays what it was, also when it was not given. To take from beginning that they did not exercise before would
 * raise their chances, of dying too, by a choice of which no study says that. Who said they exercise already is not offered it.
 */
export function illnessChance(run: Run, s: State, why?: Trail): number {
  if (s.ill) return 0;
  const usual = usualIllness(run, run.c.gender, s.age, why);
  const sport = s.sport ? Math.max(0, 1 + run.n('act.sport.illness') / 100) : 1;
  const check = s.checked ? Math.max(0, 1 + run.n('act.check.illness') / 100) : 1;
  const air = airRisk(run, s.i);
  const chance = withBeliefs(run, 'ill', healthOf(run, s), unsureOf('ill', s.beliefs), (k) => chanceOf(run.ctx.numbers, 'ill', k, usual * air * sport * check, MOST), why, why && ofReader(run, s));
  if (why) {
    stepped(why, 'running or exercising twice a week', sport, 'choice', numbers('act.sport.illness'));
    stepped(why, 'a full health check', check, 'choice', numbers('act.check.illness'));
    stepped(why, AIR, air, 'world', airRefs());
  }
  return chance;
}

/** The same for the partner, whose gender and habits are not known. */
export function partnerIllnessChance(run: Run, s: State, why?: Trail): number {
  if (!s.partner || s.partnerIll) return 0;
  const usual = usualIllness(run, 'other', s.partnerAge, why);
  const air = airRisk(run, s.i);
  const chance = oddsOf(run, 'ill', { age: s.partnerAge, ...partnersSchooling(run, s) }, usual * air, MOST, why, why && partnersOrigin(run, s));
  if (why) stepped(why, AIR, air, 'world', airRefs());
  return chance;
}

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

/** The same for someone of whom more is known: their schooling and habits make it more or less likely. */
export const illNow = (run: Pick<Run, 'n' | 'ctx'>, known: Known): number => illAlready(run.ctx.numbers, known, illShare(run, known.gender ?? 'other', known.age));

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

/** Dying within a year with these answers, for someone ill, someone well, or someone of whom that is not known. */
export function dyingWith(run: Run, known: Known, ill: boolean | undefined): number {
  const { numbers } = run.ctx;
  const g = known.gender ?? 'other';
  if (isPlain(numbers, known)) return deathRisks(run, g, known.age)[ill === undefined ? 'all' : ill ? 'ill' : 'well'];
  const dying: Dying = { all: deathChance(run, g, known.age), ill: illShare(run, g, known.age), times: run.n(illDeathId(known.age), 1) };
  return dyingOf(numbers, known, ill, dying);
}

/**
 * The risk of this life. Whoever did not say whether they are ill has the one of ill and well people together all their life: to raise it
 * once they fall ill would count the illnesses inside it a second time.
 */
export const dyingChance = (run: Run, s: State): number => dyingWith(run, healthOf(run, s), run.c.ill === undefined ? undefined : s.ill);

/** The same for the partner, of whom only schooling is asked, and for the partner of 2026 whether they are ill. Nobody in the model lives past `OLDEST`. */
export function partnerDyingChance(run: Run, s: State, why?: Trail): number {
  const age = s.partnerAge;
  if (age + 1 >= OLDEST) return atTheEnd(age, why);
  const all = deathChance(run, 'other', age);
  if (why) usualDeath(why, 'other', age, all);
  const ill = s.partnerHealthTold ? s.partnerIll : undefined;
  if (why && ill !== undefined && all > 0) {
    stepped(why, ill ? 'a long-lasting illness' : 'no long-lasting illness', dyingWith(run, { age }, ill) / all, ill && !run.c.start?.partnerIll ? 'life' : 'you', numbers(...illDeathIds(age)));
  }
  return withKnown(run, 'die', { age, ...partnersSchooling(run, s) }, (known) => dyingWith(run, known, ill), why, why && partnersOrigin(run, s));
}

const DEATH_AGES: Record<DeathBand, string> = { '18to29': '18 to 29', '30to44': '30 to 44', '45to59': '45 to 59', '60to69': '60 to 69', '70to79': '70 to 79', '80plus': '80 to 89', '90plus': '90 and over' };
/** No luck any more, but where the model stops. */
function atTheEnd(age: number, why: Trail | undefined): number {
  if (why) usually(why, 1, `people of ${age}, because no life here goes on past ${OLDEST - 1}`, numbers(...deathIds(age)));
  return 1;
}
const usualDeath = (why: Trail, g: Gender, age: number, all: number) =>
  usually(why, all, `${PEOPLE[g]} of ${DEATH_AGES[deathBand(age)]}`, numbers(...deathIds(age).filter((_, k) => g === 'other' || (g === 'woman') === (k === 0))));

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

/** A parent's risk of dying in the coming year, by whether they need daily help. */
export function parentDyingChance(run: Run, g: 'woman' | 'man', { age, needs }: { age: number; needs: boolean }, why?: Trail): number {
  if (age + 1 >= OLDEST) return atTheEnd(age, why);
  const risks = parentRisks(run, g, age);
  const own = needs ? risks.needs : risks.others;
  if (why) {
    usualDeath(why, g, age, risks.all);
    if (risks.all > 0) stepped(why, needs ? 'needs help every day' : 'needs no daily help', own / risks.all, 'life', numbers('help.dies', helpNowId(age)));
  }
  return own;
}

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

/** The same for one parent, with what it rests on. */
export function needStarts(run: Run, g: 'woman' | 'man', age: number, why?: Trail): number {
  const chance = needChance(run, g, age);
  if (why) usually(why, chance, `${PEOPLE[g]} of ${age} who do not need daily help yet`, numbers(helpNowId(age), 'help.dies'));
  return chance;
}

export const separationId = (age: number): LifeNumberId => (age < 40 ? 'separation.under40' : 'separation.over40');
/**
 * The number is per couple, with divorces placed by the ages of women and men together: the couple's average age counts. Of the two
 * educations the reader's counts, as in the table; work, debts and how the two get on are as they were when the year began.
 */
export function separationChance(run: Run, s: State, why?: Trail): number {
  if (!s.partner) return 0;
  const age = coupleAge(s);
  const usual = run.n(separationId(age)) / 100;
  if (why) usually(why, usual, `couples whose average age is ${age < 40 ? 'under 40' : '40 or more'}`, numbers(separationId(age)));
  const known: Known = { age: s.age, education: s.education, together: togetherOf(s.coupleYears), closeness: s.closeness, outside: s.outside, jobless: s.jobless === undefined ? undefined : s.jobless ? 'yes' : 'no', debts: s.debts, atLeast: s.i - s.partnerFrom };
  const of = (married: LevelOf<'married'> | undefined, trail?: Trail) =>
    withBeliefs(run, 'separate', { ...known, married }, unsureOf('separate', s.ofUs), (k) => chanceOf(run.ctx.numbers, 'separate', k, usual, MOST), trail, trail && ofReader(run, s));
  // Married couples part less often for two reasons, which multiply to the published gap: who marries, and marrying itself. The first
  // counts from the year in which a wedding comes, whatever they then do, and the second from the wedding.
  const { married, weds } = s;
  const before = s.partnerFrom === 0 && run.c.start?.married === 'yes';
  if (married === undefined || (married === 'no' && !weds) || (married === 'yes' && weds && (before || !why))) return of(married, why);
  const [yes, no] = [of('yes'), of('no')];
  // Marrying itself cannot do more than the whole gap.
  const effect = yes > 0 ? Math.min(Math.max(0.1, run.n('act.marry.effect', 1)), no / yes) : 1;
  const base = of(weds === undefined ? undefined : 'no', why);
  // Of a couple of whom nobody told: no less than of one known to be married.
  const chance = weds === undefined ? Math.max(base / effect, yes) : married === 'no' ? yes * effect : weds ? yes : no / effect;
  if (why && base > 0) {
    if (married === 'yes') for (const step of why.steps) if (step.what === FACTORS.married.names.no) step.what = 'lived together unmarried until then';
    if (weds) stepped(why, 'a couple that comes to marry, also before the wedding', (yes * effect) / no, 'life', numbers('odds.separate.married.no', 'act.marry.effect'));
    if (married === 'yes') stepped(why, 'marrying', weds === undefined ? chance / base : 1 / effect, 'life', numbers('act.marry.effect'));
  }
  return chance;
}

/** Our assumption: the rate is that of all people of 19, whose parents are mostly 35 to 54, so it is the schooling of that age that theirs is compared with. */
export const PARENT_AGE = 45;
/** The schooling of the reader and of the child's other parent, as far as told. `two`: there was another parent in the home. */
export type ParentsSchooling = { own: Education | undefined; other: Education | undefined; two: boolean };
/**
 * Going on to study at 19. Of two parents the higher schooling counts. Where one parent told theirs, the other's stays open; where only
 * one was ever in this life, it is theirs. All are compared with the homes of all children, of one parent and of two, as the rate is
 * about all of them.
 */
export function studyChance(run: Run, parents: ParentsSchooling, school: LevelOf<'school'> | undefined, why?: Trail, more: Studying = {}): number {
  const { track, unsure = [], baby, stayed = 0 } = more;
  const usual = run.n('grown.study') / 100;
  if (why) usually(why, usual, 'people of 19 in Bucharest', numbers('grown.study'));
  // The published share holds those who left school too, and they do not study: whoever was seen to stay does a little more often.
  const stays = 1 / Math.max(0.5, 1 - leftBy(run, stayed));
  if (why) stepped(why, 'stayed at school to the end', stays, 'life', numbers('moment.wantsToQuit', 'moment.quits'));
  const withBaby = baby ? run.n('grown.studyWithBaby', 1) : 1;
  const chance = withBeliefs(run, 'study', { ...schoolingOf(parents), school, track }, unsure, (k) => chanceOf(run.ctx.numbers, 'study', k, usual * stays * withBaby, 1), why, (factor) => (factor === 'track' ? 'life' : factor === 'school' && more.schoolLived ? 'life' : schooling(run, higherOf(parents.own, parents.other))(factor)));
  if (why) stepped(why, 'a child of their own', withBaby, 'life', numbers('grown.studyWithBaby'));
  return chance;
}
/** What else the life has seen of a child before they turned 19. `stayed`: the years from 15 to 18 in which they could have left school here. */
export type Studying = { track?: LevelOf<'track'>; unsure?: readonly Unsure[]; baby?: boolean; stayed?: number; /** How they do at school is no longer what the reader told. */ schoolLived?: boolean };
/** The share of pupils who have left school after so many of those years. */
export const leftBy = (run: Run, years: number): number => 1 - (1 - (run.n('moment.wantsToQuit') * run.n('moment.quits')) / 10_000) ** years;
/** The same schooling as the odds take it: see `Known.ofTwo`. One object for each, as the 100 lives ask for it for every child in every year. */
export function schoolingOf({ own, other, two }: ParentsSchooling): Known {
  const key = (own === undefined ? 0 : 1 + EDUCATIONS.indexOf(own)) + 4 * ((other === undefined ? 0 : 1 + EDUCATIONS.indexOf(other)) + 4 * +two);
  const education = higherOf(own, other);
  return (schoolings[key] ??= !two ? { age: PARENT_AGE, education } : own !== undefined && other !== undefined ? { age: PARENT_AGE, education, ofTwo: true } : { age: PARENT_AGE, ofTwo: education ?? true });
}
const schoolings: Known[] = [];

const womanBand = (age: number) => (age < 30 ? 'under30' : age < 35 ? '30to34' : age < 40 ? '35to39' : '40to44');
export const conceiveId = (age: number): LifeNumberId => `conceive.${womanBand(age)}`;
/** Rule: no births from this age of the mother on; the numbers end there. */
export const LAST_BIRTH = 45;
/** Having a child within a year when a couple tries, by the age of the mother. */
export function conceiveChance(run: Run, s: State, why?: Trail): number {
  const age = motherAge(run, s);
  if (!s.partner || age >= LAST_BIRTH) return 0;
  const chance = clamp(run.n(conceiveId(age)) / 100);
  if (why) usually(why, chance, `couples who try, with a mother ${age < 30 ? 'under 30' : `of ${age < 35 ? '30 to 34' : age < 40 ? '35 to 39' : '40 to 44'}`}`, numbers(conceiveId(age)));
  return chance;
}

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
export function partnerChance(run: Run, s: State, why?: Trail): number {
  if (s.partner) return 0;
  const chance = clamp(run.n(partnerId(s.age)) / 100);
  if (why) usually(why, chance, `people without a partner ${s.age < 40 ? 'under 40' : s.age < 60 ? 'of 40 to 59' : 'of 60 and over'}`, numbers(partnerId(s.age)));
  return chance;
}
