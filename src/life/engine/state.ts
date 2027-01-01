/*
 * The inner state of one life. Money is a month in 2026 euros unless said otherwise; every index i counts years from 2026.
 *
 * `pay` is what a full-time job in Bucharest pays this person. A four-day week, life abroad, benefits and pensions are worked
 * out from it (see money.ts), so leaving any of them brings back the right amount.
 */
import { FIRST_YEAR, YEARS, type Year } from '../../data/years';
import { EDUCATIONS, type Education, type Factor, type LevelOf } from '../factors';
import { luckOf, quantile } from '../luck';
import type { Answers, Remembered } from '../moments';
import { LIFE_NUMBERS, type HomeSpot, type LifeNumberId, type PlaceId } from '../numbers';
import { pathOf, soonOf, worldOf, type WorldPath } from '../worlds';
import { WORK_KINDS, type Ask, type Character, type CityWorld, type EventKind, type Gender, type Flow, type IfEvent, type LifeContext, type LifeEvent, type PersonId, type Ref, type SavePlan, type Tenure, type Why, type WorkKind } from '../types';

export const LAST = YEARS.length - 1;
export const yearOf = (i: number): Year => FIRST_YEAR + i;

/**
 * Rules by law: the ages of kindergarten, school and high school. Only the age is said, never that a child goes there: about a third of
 * those of 3 do not.
 */
export const STAGES = [
  { age: 3, name: 'kindergarten' },
  { age: 6, name: 'school' },
  { age: 15, name: 'high school' },
] as const;
/** Rule: in the year a child turns 19 the age of school is over. From then on they study, work or do neither, and cost what the numbers for grown children say. */
export const CHILD_GROWN = 19;
/** Rule by law: a parent who lives apart pays for a child who studies until they turn this age (Civil Code, article 499). */
export const STUDY_PAID_UNTIL = 26;
/** Rule: someone who took a course, or changed jobs or kind of work, can choose the same again after three years. */
export const AGAIN_AFTER = 3;
/** Rule: a living parent whose age is not known is at most 105 today; nobody in the model lives past 110. */
export const OLDEST_PARENT = 105;
/** Rule: a partner whose age is not known is 18 to 100. */
export const PARTNER_AGES = [18, 100] as const;
export const OLDEST = 110;
/** A four-day week is four fifths of the hours, the pay and the commutes. */
export const FOUR_DAYS = 0.8;
/** Of the kinds of work, the ones that can be done from home. */
export const REMOTE_KINDS: readonly WorkKind[] = ['office', 'tech', 'public', 'education'];

/** What a life believes of something nobody knows: how likely each level of the factor is now. Left out where that is still the share of people like them. */
export type Beliefs = Partial<Record<Factor, readonly number[]>>;

/**
 * What a life remembers of a child at school (memory.ts); each level is left out while nobody knows it. `track`: the high school.
 * `chooses`, `wants`, `expects`: a high school is to be chosen, they want to leave school, a baby is on the way: decided on the way out of
 * the year. `left`: they left school without finishing it; `luck` is then their luck in finding work, for life. `loved`: the first love has
 * been told. `baby`: their own; `home`: it lives in the reader's home while they do. `lost`: their other parent died.
 */
export type KidMemory = { [F in Exclude<Remembered, 'closeness' | 'outside' | 'mood'>]?: LevelOf<F> } & {
  beliefs?: Beliefs; track?: LevelOf<'track'>; chooses?: boolean; wants?: boolean; expects?: boolean; left?: { luck: number }; loved?: boolean; baby?: { born: number; home: boolean }; lost?: boolean; schoolLived?: boolean;
};

/** What nobody knows yet. Every child has all the same fields from the start: copying them is then a few times as fast, and the 100 lives do it all the time. */
export const NOTHING_KNOWN: KidMemory = {
  school: undefined, near: undefined, company: undefined, skips: undefined, bullied: undefined, drugs: undefined, beliefs: undefined, track: undefined, chooses: undefined, wants: undefined, expects: undefined,
  left: undefined, loved: undefined, baby: undefined, lost: undefined, schoolLived: undefined,
};

/**
 * A child under 19. `n`: the number in their id. `born`: the year (index) in which they entered this life, 0 for the children of 2026.
 * `ex`: pay of the other parent when they live apart and pay maintenance for this child, else 0. `owed`: the reader pays it for them.
 * `ours`: shared with today's partner.
 * `there`: lives abroad while not in the reader's home.
 * `theirs`: the education of their other parent, and `school` how they do at school, where anybody knows; a partner who leaves changes
 * neither. `two`: another parent was in the home when the child came into this life.
 */
export type Kid = { n: number; born: number; age: number; ours: boolean; ex: number; owed: boolean; there: boolean; two: boolean; theirs?: Education } & KidMemory;

/**
 * A child of 19 or over. `until`: the age at which their studies end. `studied`: they have ended them. `luck`: compared with the share who
 * have work, one number for their whole life. `adds`: what they add to the costs at home while they work, as a share of the first adult's.
 * `stayed`: the years from 15 to 18 in which this life saw them stay at school.
 * `other`: the other parent pays for them, not the reader: they come from that home, or it was settled so at a separation. `assumed`: what they do was drawn for 2026, not lived.
 */
export type Grown = Kid & {
  lives: 'withYou' | 'otherParent' | 'own'; does: 'student' | 'working' | 'out'; until: number; studied: boolean; luck: number; adds: number; other: boolean; assumed: boolean; stayed?: number;
};
/** Children of an age and occupation for whom a parent living apart pays. */
export const paidFor = (g: Pick<Grown, 'age' | 'does'>) => g.does === 'student' && g.age < STUDY_PAID_UNTIL;

/**
 * A living parent. `decided`: whether one of the 100 lives gives the daily help is settled; it is from the start for a parent whom the
 * reader has left without help before these lives begin. `told`: the reader has been told that
 * nothing was chosen. `before`: they needed it in 2026 already; nobody was asked, so it is drawn.
 */
export type Parent = { age: number; needs: boolean; before: boolean; given: 'you' | 'paid' | 'none'; decided: boolean; told: boolean };
export type Parents = { mother?: Parent; father?: Parent };
export const PARENTS = ['mother', 'father'] as const;
export type Which = (typeof PARENTS)[number];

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
  /** They left their job to help a parent, and look for no other while they do. */
  leftForCare: boolean;
  /** What the reader said, or a degree from the end of their studies; left out while nobody knows. */
  education?: Education;
  /** Of today's job, as the reader told: nobody knows it of a job that began in this life. */
  contract?: LevelOf<'contract'>;
  /** Whole years in today's job, null while nobody knows (a job of 2026: then at least the years lived here, chances.ts); and where that comes from. */
  jobYears: number | null;
  jobFrom: 'you' | 'life' | 'choice';
  extraHours: number;
  fourDay: boolean;
  remote: boolean;
  side: boolean;
  /** A finished course whose effect on pay and risk already counts. */
  trained: boolean;
  lastCourse: number;
  lastMove: number;
  partner: boolean;
  /** The number in the id of today's partner, or of the last one; partners are counted from 1. */
  partnerN: number;
  /** The year (index) in which today's partner came, 0 for a partner of 2026. */
  partnerFrom: number;
  partnerAge: number;
  partnerIll: boolean;
  /** An illness ended the partner's working life before retirement age. */
  partnerStopped: boolean;
  partnerPay: number;
  partnerLeast: number;
  partnerOut: boolean;
  partnerMonthsOut: number;
  partnerSearch: Search;
  partnerBenefit: number;
  partnerRetired: boolean;
  /** The same as for the reader; all of it leaves with a partner, and a new one is unknown. */
  partnerEducation?: Education;
  partnerContract?: LevelOf<'contract'>;
  partnerJobYears: number | null;
  /** Whether the reader told us of today's partner if they are ill. */
  partnerHealthTold: boolean;
  /** Whole years living with today's partner, null while nobody knows. */
  coupleYears: number | null;
  married?: LevelOf<'married'>;
  /** How the two get on and whether one of them sees someone else, where the reader told or this life showed it; and what it believes where neither did. */
  closeness?: LevelOf<'closeness'>;
  outside?: LevelOf<'outside'>;
  ofUs?: Beliefs;
  /** Of `outside`: it is the partner who sees someone, and the reader knows. */
  partnerSees?: boolean;
  /** A couple of the 100 lives that married as they moved in together: the wedding is paid in the year after. */
  owesWedding?: boolean;
  /** The reader decided their wedding: what was known of them until then. Of the chance of parting only what marrying itself does then counts (chances.ts). */
  choseWedding?: LevelOf<'married'> | 'unknown';
  /** How the reader feels, in the same way. Left out for good where the reader does not want to meet it. */
  mood?: LevelOf<'mood'>;
  beliefs?: Beliefs;
  /** The year (index) in which they lost a partner, by death or separation; null as long as it has not happened here. */
  partedAt: number | null;
  /** Whether anything was left for more than the basics in the year that was paid last. */
  spare?: LevelOf<'spare'>;
  /** What this year asks the reader to decide, and what they answered: both work on the way out of it. */
  asks: readonly Ask[];
  answers?: Answers;
  /** One of the couple is out of work and looks for it, at the start of the year. Undefined while neither of them works or looks for work: nothing is known of how that goes for a couple. */
  jobless: boolean | undefined;
  /** Of the year just paid: what is left of its money for more than the basics, a debt and the plan for saving. Null before the first one. */
  extras: number | null;
  /** The same for today's partner. */
  partnerYearsThere: number;
  partnerPensionThere: number;
  /** Children under 19 who live with the reader. */
  kids: readonly Kid[];
  /** Children under 19 who live with their other parent and are paid for. */
  away: readonly Kid[];
  /** Children of 19 and over, wherever they live. */
  grown: readonly Grown[];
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
  /** What the reader plans to save of the money left, from this year on: set at the start of each year (see run.ts). The 100 lives go on with it. */
  plan: SavePlan;
  /** The money of the year just lived, only where somebody reads it. */
  flow?: Flow;
  owing: boolean;
  /** Debts they struggle with (see `struggles` in money.ts), at the start of the year; left out while nobody knows. And where that comes from. */
  debts?: LevelOf<'debts'>;
  debtsFrom: 'you' | 'life';
  /** Family or friends gave money in the year just lived. */
  givenTo: boolean;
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
  /** Living parents the reader told us about. */
  parents: Parents;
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
  /** In a drawn world its `world` is this life's own, as `w`. */
  ctx: LifeContext;
  w: CityWorld;
  /** The course of a drawn world. */
  path?: WorldPath;
  /** The same run for what is said of a year before it comes: in a drawn world what can be expected of it, not what it will be. See `beforehand`. */
  soon?: Run;
  ordinary: boolean;
  /** Luck, 0 to 1, of one event in year i. */
  d: (key: string, i: number) => number;
  /** "And if?": an event that is made to happen on the way out of year i, wherever this life leaves room for it. */
  force?: Force;
  /** This life's own value of a number. It is asked for only once it takes effect: what it brings, costs or changes is then known. */
  own: (id: LifeNumberId) => number;
  /** The same value without it counting as known: for a rule in which it may not show itself. */
  hidden: (id: LifeNumberId) => number;
  /** A draw made once for a whole life, 0 to 1, asked for like `own`. */
  once: (key: OnceKey) => number;
  /** The values asked for so far, by `own` and `once`, and what a plan for saving came to (money.ts). */
  seen: Map<string, number>;
  /** The average; `neutral` stands in for a number that left with a dropped action. */
  n: (id: LifeNumberId, neutral?: number) => number;
};

/** `done`: it could happen, so it did. `anyway`: it would have happened that year by itself, so nothing was changed. `who`: the parent it happened to. */
export type Force = { event: IfEvent; i: number; done: boolean; anyway?: true; who?: Which };

/** The luck behind each event that can be made to happen. Which of the two parents starts to need help is settled in people.ts. */
const FORCED: Record<string, IfEvent> = {
  jobLoss: 'loseJob', partnerJobLoss: 'partnerLosesJob', illness: 'ill', partnerIllness: 'partnerIll', separation: 'separate', partner: 'meetPartner', partnerDeath: 'partnerDies',
};

/**
 * The luck of an event that happens when it is below p. Where the event is made to happen, luck that lies below p already stays as it is,
 * and any other is moved below it in proportion: spread evenly over 0 to p, as when it happens by itself, because the month in which a
 * job is lost is read from the same number.
 */
export function luckFor(run: Run, key: string, i: number, p: number): number {
  const u = run.d(key, i);
  const { force } = run;
  if (!force || force.i !== i || force.event !== FORCED[key] || p <= 0) return u;
  force.done = true;
  if (u < p) force.anyway = true;
  return below(u, p);
}
export const below = (u: number, p: number) => (u < p ? u : Math.min(p * (1 - 1e-12), (p * (u - p)) / (1 - p)));

/**
 * `payPlace`: where their first pay lies among people in that work. `partner…AbroadPay`: where the pay of that partner lies in western
 * Europe. `careHours`: where the time they give their parents lies among people with a job, or among people without one.
 * `…HelpCost`: where the bill for that parent's daily help lies among families.
 */
export type OnceKey = 'payPlace' | `partner${number}AbroadPay` | 'careHours' | `${Which}HelpCost`;

/** The middle of every number by its name, which is looked up faster than in the object: a year of suggestions asks millions of times. */
const allMiddles = new WeakMap<LifeContext['numbers'], Map<string, number>>();
function middlesOf(numbers: LifeContext['numbers']): Map<string, number> {
  let middles = allMiddles.get(numbers);
  if (!middles) allMiddles.set(numbers, (middles = new Map(Object.entries(numbers).map(([id, { mid }]) => [id, mid]))));
  return middles;
}

/**
 * `known`: what the reader's life has already shown (`Run.seen` of that life). A life that goes on from there is the same person with
 * other luck ahead, so these values stay the reader's, and only the others are drawn anew. `path`: the course of a drawn world; it comes
 * from the seed when left out.
 */
export function newRun(c: Character, ctx: LifeContext, seed: string, ordinary: boolean, known?: ReadonlyMap<string, number>, path = ctx.drawn && pathOf(ctx, seed)): Run {
  const lucky = luckOf(seed);
  const seen = new Map<string, number>(known);
  const middles = middlesOf(ctx.numbers);
  const once = (key: string, value: () => number) => {
    let v = seen.get(key);
    if (v === undefined) seen.set(key, (v = value()));
    return v;
  };
  const drawn = (id: LifeNumberId) => (LIFE_NUMBERS[id].spread === 'people' ? quantile(ctx.numbers[id], lucky(id, 0)) : ctx.numbers[id].mid);
  const run: Run = {
    c,
    ctx,
    w: ctx.world,
    ordinary,
    d: (key, i) => lucky(key, FIRST_YEAR + i),
    n: (id, neutral = 0) => middles.get(id) ?? neutral,
    seen,
    own: (id) => once(id, () => drawn(id)),
    hidden: (id) => seen.get(id) ?? drawn(id),
    once: (key) => once(key, () => lucky(key, FIRST_YEAR)),
  };
  if (!path) return run;
  const inWorld = (w: CityWorld): Run => ({ ...run, ctx: { ...ctx, world: w }, w, path });
  // Most of the 100 lives never ask for the coming year before it comes.
  let soon: Run | undefined;
  return { ...inWorld(worldOf(ctx, path)), get soon() { return (soon ??= inWorld(soonOf(ctx, path))); } };
}

/** The run to ask for a chance of the coming year that is shown before that year comes. A year itself is lived with the run as it is. */
export const beforehand = (run: Run, s: Pick<State, 'i'>): Run => ((s.i < LAST && run.soon) || run);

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
/** Adds a sentence for the reader; left out where nobody reads (the 100 lives). */
export type Say = (kind: EventKind, turning: boolean, text: string, refs: Ref[], who?: PersonId[], why?: Why) => void;

/** The level of factors.ts for whole years in a job, and for years together. */
export const tenureOf = (years: number | null): LevelOf<'tenure'> | undefined => (years === null ? undefined : years < 1 ? 'under1' : years < 5 ? '1to4' : '5plus');
export const togetherOf = (years: number | null): LevelOf<'together'> | undefined => (years === null ? undefined : years < 5 ? 'under5' : years < 15 ? '5to14' : '15plus');
/** The higher education of two parents; where only one is known, that one. */
export const higherOf = (a: Education | undefined, b: Education | undefined): Education | undefined => EDUCATIONS.find((e) => e === a || e === b);

/** The usual age of a partner: in a couple the man is `partner.olderMan` years older, on average. For another gender: the same age. */
export function usualPartnerAge(run: Pick<Run, 'n' | 'c'>, age: number): number {
  const older = run.n('partner.olderMan');
  return Math.max(PARTNER_AGES[0], Math.min(PARTNER_AGES[1], Math.round(age + byGender(run.c.gender, older, -older))));
}

/** The age that counts for having a child: the woman's. For another gender nobody was asked who that is, so the average of the two. */
export const motherAge = (run: Run, s: State) => byGender(run.c.gender, s.age, s.partnerAge);
/** The age of a couple, for numbers that are published for couples: the average of the two. */
export const coupleAge = (s: State) => (s.age + s.partnerAge) / 2;

/** Children in a home of their own abroad. No number was found for what a student there costs, so no money goes either way for them. */
export const ownAbroad = (g: Grown) => g.lives === 'own' && g.there;
/** Children who study and have a home of their own here, after living with the reader: the reader pays for them. */
export const studiesAway = (g: Grown) => g.does === 'student' && g.lives === 'own' && !g.there && !g.other;

/** Children of any age who live with the reader. */
export function childrenAtHome(s: State): number {
  let count = s.kids.length;
  for (const g of s.grown) if (g.lives === 'withYou') count++;
  return count;
}

/** The parents who get daily help in this way. */
export const helped = (s: State, given: Parent['given']): number => PARENTS.reduce((sum, p) => sum + +(s.parents[p]?.needs === true && s.parents[p].given === given), 0);
/**
 * They live in the home that was their parents', none of whom lives any more, as the reader told us or this life showed. Someone who did
 * not say whether their parents live goes on living with them as before.
 */
export const homeWasParents = (run: Run, s: State): boolean => s.tenure === 'parents' && run.c.parents !== undefined && !s.parents.mother && !s.parents.father;
/** Out of work to help a parent: no work comes by chance as long as they help one. */
export const waitsForCare = (s: State): boolean => s.leftForCare && s.status === 'out' && helped(s, 'you') > 0;
/** Their own bill for this parent's daily help has been shown: it is known from then on. */
export const billShown = (run: Run, who: Which): boolean => run.seen.has(`${who}HelpCost`);
/**
 * Whom this action is for: the parent who needs help and has none, or else one who is helped the other way until now; the mother first.
 * Paying is first for the one of two whose bill has not been shown: a bill that is too high for one keeps nobody from the other. `help` tells of a parent who needs it, from the state or from a view.
 */
export function toHelp(id: 'care' | 'payCare', help: (who: Which) => { given: Parent['given']; billShown: boolean } | undefined): Which | undefined {
  const who = (given: Parent['given']) => {
    const all = PARENTS.filter((p) => help(p)?.given === given);
    return (id === 'payCare' && all.find((p) => !help(p)!.billShown)) || all[0];
  };
  return who('none') ?? who(id === 'care' ? 'paid' : 'you');
}
