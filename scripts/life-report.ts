/*
 * The balance report of Your 2040: docs/mankind-2040/life-balance.md.
 *   npm run life:report      (about three minutes on four free cores)
 * It plays a fixed set of people through drawn worlds and the three written futures and writes down what happens to them, next to the numbers put in and to
 * figures known from outside. No share has a target: a person reads the tables and looks for the cause of what seems wrong.
 * What that person found, and the list of what the model leaves out, stand between marks in the file; the script keeps them.
 */
import { fork } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FUTURE_IDS, LAST_YEAR, YEARS } from '../src/data/schema';
import { ACTION_IDS, LIFE_NUMBERS, LIFE_NUMBER_IDS, PLACE_IDS, PLACE_NAMES, SECTOR_PEOPLE, isMove, type ActionId, type LifeNumberId, type PlaceId } from '../src/life/numbers';
import { LAST, newRun } from '../src/life/engine/state';
import { step as live } from '../src/life/engine/step';
import { start, viewOf } from '../src/life/engine/view';
import { MATTERS, type Character, type LifeContext, type LifeView, type Matter, type WorldId } from '../src/life/types';
import { EDUCATIONS, type Chance, type Education } from '../src/life/factors';
import { usualPrice } from '../src/life/homes';
import { MATTER_LABELS } from '../src/life/meters';
import {
  COST_AGES, PARENT_AGES, PARTNER_BANDS, childYears, emptyFamily, familyMonths, peopleWhoseParentNeedsHelp, type ChildYears, type Family, type FamilyRateId, type ParentAge, type PartnerBand,
} from './life-family';
import { TYPICAL, answered, cityPeople, surprisePeople } from './life-people';
import { BANDS, byChances, chainsOf, worldsOf, type Chains, type Count, type Worlds } from './life-report-chains';
import { QUESTIONS, answersTo, askedOf } from './life-answers';
import { listOf, toCopy } from './life-compared';
import { memoryOf, type Memory } from './life-memory';
import { eachWays, recessionsOf, release6Text, speedOf, type Only6, type Speed } from './life-report-release6';
import { PLANS, childByAge, planResults, type PlanResult } from './life-report-money';
import { ACTIONS, EDUCATION_NAMES, NAMES, at, euros, mean, middle, n0, n1, pct, pct1, share, table } from './life-report-words';
import { AGES, RATES, context, emptyDeaths, emptyRates, liveAll, illRatio, testActions, type AgeId, type Deaths, type Lived, type Rate, type RateId, type Tested } from './life-measure';

const FILE = 'docs/mankind-2040/life-balance.md';
/** The parts written by a person, with the mark before and after each. */
const FINDINGS = ['<!-- findings: written by a person, kept by the script -->', '<!-- end of findings -->'] as const;
const LEFT_OUT = ['<!-- left out: written by a person, kept by the script -->', '<!-- end of left out -->'] as const;
const keptFrom = (old: string, [from, to]: readonly [string, string]) => `${from}\n${old.includes(from) && old.includes(to) ? old.slice(old.indexOf(from) + from.length, old.indexOf(to)).trim() : 'Not written yet.'}\n${to}`;
/** Drawn worlds, where nobody knows which future comes, are the main case; the three written futures stand beside them. */
const MAIN: WorldId = 'drawn';
const IDS: readonly WorldId[] = [MAIN, ...FUTURE_IDS];
/** Actions are slow to try: by every fourth person in the main case and every eighth in a written future. */
const TRIED: Record<WorldId, number> = { drawn: 4, 'ai-boom': 8, fractured: 8, managed: 8 };
/**
 * The chances and chains are counted over many more people than the other tables, because each person's answers are drawn once: the
 * city's people and people as "Surprise me" makes them, their lives each, and how many are asked for the chances of 2026 alone.
 */
const CHAIN_PEOPLE = 3000;
const CHAIN_LIVES = 2;
const START_PEOPLE = 8000;
const WORLDS = 2000;
/** What happens between people is counted over more people still, and a child who grows up in the years counted over more lives: both are rare. */
const MEMORY_PEOPLE = 8000;
const MEMORY_LIVES = 2;
const MEMORY_MORE = 8;
/** Lives for each answer, the lives in which its question comes up, and the lives of the reader's own kind in which questions are counted, per person. */
const ANSWER_LIVES = 1000;
const ANSWER_SITUATIONS = 50;
const ASKED_LIVES = 4;
/** Processes the ranges are shared over. */
const LEAN_PARTS = 2;
/** Lives per person for what simply happens; actions are always tried over 100. */
const LIVES = 30;
const END = YEARS.length - 1;
/** Tried apart, by at least this many people whose parent already needs help every day: too few of the 300 have one in 2026. */
const CARE: readonly ActionId[] = ['care', 'payCare'];
const CARERS = 100;
/** Lives for each plan for saving: per person of the city, and per typical person. */
const PLAN_LIVES = 10;
const PLAN_TYPICAL_LIVES = 200;

const works = (v: LifeView) => v.work.status === 'working';
const owns = (v: LifeView) => v.home.tenure === 'own' || v.home.tenure === 'loan';
const inShort = (v: LifeView) => v.money.left < 0;
/** Looking for work in Bucharest: people abroad or too ill to work are not in the city's figure. */
const looking = (v: LifeView) => v.work.status === 'out' && v.work.chance !== 0;

/* ---------- what one future gives: worked out in a process of its own ---------- */

type Group = { name: string; start: number; end: number; startCount: number; endCount: number };
type Result = {
  future: WorldId;
  chains: Chains;
  memory: Memory;
  /** Only in the main case. */
  surprise?: Chains;
  starts?: { city: Chains; surprise: Chains };
  worlds?: Worlds;
  rates: Record<RateId, Rate>;
  groups: Group[];
  facts: Record<string, number>;
  tested: Tested[];
  deaths: Deaths;
  pensions: Pensions;
  family: Family;
  /** Helping a parent and paying for help, tried by people whose parent already needs it in 2026. */
  care: { people: number; tested: Tested[] };
  /** In the main case only: everyone put in each neighbourhood in turn. */
  places?: Record<PlaceId, { now: AtPlace; then: AtPlace }>;
  typical: { left: number[]; saved: number[]; reached: number; actions: Tested[] }[];
  /** Each plan for saving, over all the people of the city. */
  plans: PlanResult[];
  /** In the main case only: the same for each typical person. */
  typicalPlans?: PlanResult[][];
};

/** A child who studies, at home or in a home of their own here: the reader pays towards their costs. */
const paidStudent = (p: LifeView['people'][number]) => p.role === 'child' && p.does === 'student' && (p.lives === 'withYou' || p.lives === 'own');

const GROUPS: [string, (v: LifeView) => boolean][] = [
  ['Everyone', () => true],
  ['Working', works],
  ['Out of work', (v) => v.work.status === 'out'],
  ['Studying', (v) => v.work.status === 'student'],
  ['Retired, alone', (v) => v.work.status === 'retired' && !v.household.partner],
  ['Retired, with a partner', (v) => v.work.status === 'retired' && v.household.partner],
  ['Rents', (v) => !v.abroad && v.home.tenure === 'rent'],
  ['Pays a home loan', (v) => !v.abroad && v.home.tenure === 'loan'],
  ['Owns without a loan', (v) => !v.abroad && v.home.tenure === 'own'],
  ['With parents, or in the home that was theirs', (v) => !v.abroad && v.home.tenure === 'parents'],
  ['Alone with children under 19', (v) => !v.household.partner && v.household.children.some((a) => a < 19)],
  ['With a child who studies', (v) => v.people.some(paidStudent)],
  ['Alone, with a child who studies', (v) => !v.household.partner && v.people.some(paidStudent)],
  ['Abroad', (v) => v.abroad],
];

function factsOf(lived: Lived[], ctx: LifeContext): Record<string, number> {
  const year = (i: number) => lived.filter((l) => l.views[i]).map((l) => l.views[i]);
  const labour = (i: number, who = lived) => who.filter((l) => l.views[i]).map((l) => l.views[i]).filter((v) => !v.abroad && (works(v) || looking(v)));
  const [first, last] = [year(0), year(END)];
  const pay = (vs: LifeView[]) => mean(vs.filter((v) => works(v) && !v.abroad).map((v) => v.work.pay));
  const steps = lived.flatMap((l) => l.views.slice(1).map((b, i) => [l.views[i], b] as const));
  const tenants = steps.filter(([a]) => !a.abroad && !owns(a));
  const movers = (test: (v: LifeView) => boolean) => share(steps.filter(([a]) => !a.abroad && test(a)), ([, b]) => b.abroad);
  const women = steps.filter(([a], k) => k >= 0 && a.year < 2031 && a.age >= 20 && a.age < 45);
  const isWoman = new Set(lived.filter((l) => l.character.gender === 'woman').flatMap((l) => l.views));
  const graduates = lived.filter((l) => l.character.work === 'student').flatMap((l) => {
    const end = l.views.findIndex((v) => v.work.status !== 'student');
    return [1, 2, 3].flatMap((k) => (end >= 0 && l.views[end + k] && !l.views[end + k].abroad ? [l.views[end + k]] : []));
  });
  const oneYear = lived.filter((l) => l.views[1]);
  const pensions = lived.filter((l) => l.character.work === 'retired' && l.views[END]).map((l) => l.pay[END] / l.pay[0]);
  const ill = (from: number, to: number) => share(last.filter((v) => v.age >= from && v.age < to), (v) => v.health.ill);
  const paired = (from: number, to: number) => share(last.filter((v) => v.age >= from && v.age < to), (v) => v.household.partner);
  const parents = lived.filter((l) => l.character.home === 'parents' && l.views[END]);
  return {
    pay2026: pay(first), payChange: 100 * (pay(last) / pay(first) - 1), gdpChange: 100 * (ctx.world.gdpPerPerson[END] / ctx.world.gdpPerPerson[0] - 1),
    pensionChange: 100 * (middle(pensions) - 1),
    out: mean(YEARS.slice(1).map((_, i) => share(labour(i + 1), looking))),
    outOld: mean(YEARS.slice(1).map((_, i) => share(labour(i + 1, lived.filter((l) => l.character.work !== 'student')), looking))),
    outCity: mean(ctx.world.unemployment.slice(1)),
    graduates: share(graduates, works),
    births: 10 * share(women.filter(([a]) => isWoman.has(a)), ([, b]) => b.household.children.includes(0)),
    deaths: 10 * share(lived, (l) => l.views.length < 2),
    died: share(lived, (l) => l.views.length <= END),
    ill55: ill(55, 65), ill65: ill(65, 75), ill75: ill(75, 85), ill85: ill(85, 200), ill45to64: ill(45, 65), ill65on: ill(65, 200),
    paired35: paired(35, 45), paired45: paired(45, 65), paired65: paired(65, 200),
    ownStart: share(first, owns), ownEnd: share(last.filter((v) => !v.abroad), owns), buys: share(tenants, ([, b]) => !b.abroad && owns(b)),
    couldBuy: share(lived.flatMap((l) => l.views.slice(0, -1).map((v, i) => [v, l.couldBuy[i]] as const)).filter(([v]) => !v.abroad && !owns(v)), ([, could]) => could),
    loanMean: mean(lived.flatMap((l) => l.loans)), loanMiddle: middle(lived.flatMap((l) => l.loans)),
    stillWithParents: share(parents, (l) => l.views[END].home.tenure === 'parents' && !l.views[END].home.wasParents && !l.views[END].abroad),
    inTheirHome: share(parents, (l) => l.views[END].home.wasParents === true && !l.views[END].abroad),
    abroad: share(last, (v) => v.abroad), leaveWorking: movers((v) => v.work.status !== 'retired'), leaveRetired: movers((v) => v.work.status === 'retired'),
    savedStart: middle(first.map((v) => v.money.savings)), savedEnd: middle(last.map((v) => v.money.savings)), savedMean: mean(last.map((v) => v.money.savings)),
    savedMeanStart: mean(first.map((v) => v.money.savings)),
    savingWorker: 100 * middle(oneYear.filter((l) => works(l.views[0])).map((l) => (l.views[1].money.savings - l.views[0].money.savings) / (12 * l.views[0].money.income))),
    savingAll: (100 * mean(oneYear.map((l) => l.views[1].money.savings - l.views[0].money.savings))) / (12 * mean(oneYear.map((l) => l.views[0].money.income))),
    income2026: middle(first.map((v) => v.money.income)), income2040: middle(last.map((v) => v.money.income)),
    left2026: middle(first.map((v) => v.money.left)), left2040: middle(last.map((v) => v.money.left)),
    owes: share(last, (v) => v.money.savings < -5),
    lessThanBasic: share(lived.filter((l) => l.views[END]), (l) => l.short[END]), everLess: share(lived.filter((l) => l.views[END]), (l) => l.short.some(Boolean)),
  };
}

/** How many of the lives that reach 2040 have a pension from abroad, and what it is a month, in the middle. */
type Pensions = { reached: number; own: number; paid: number; partner: number; middle: number };

function pensionsOf(lived: Lived[]): Pensions {
  const reached = lived.filter((l) => l.views[END]);
  const earned = reached.filter((l) => l.abroadPension >= 2.5);
  const paid = earned.filter((l) => l.views[END].work.status === 'retired');
  return {
    reached: reached.length, own: share(reached, (l) => l.abroadPension >= 2.5), paid: share(reached, (l) => l.abroadPension >= 2.5 && l.views[END].work.status === 'retired'),
    partner: share(reached, (l) => l.partnerAbroadPension >= 2.5), middle: middle(paid.map((l) => l.abroadPension)),
  };
}

type AtPlace = { rent: number; loan: number; price: number; trip: number; free: number; leftMiddle: number; leftMean: number; short: number };

/** What the same people pay, travel and have left when all of them live in one neighbourhood. Those abroad are not counted. */
function atPlace(views: LifeView[], ctx: LifeContext, place: PlaceId, i: number): AtPlace {
  const here = views.filter((v) => !v.abroad);
  const of = (test: (v: LifeView) => boolean, value: (v: LifeView) => number) => mean(here.filter(test).map(value));
  return {
    rent: of((v) => v.home.tenure === 'rent', (v) => v.money.home),
    // The payment and what the flat costs its owner besides.
    loan: of((v) => v.home.tenure === 'loan', (v) => v.money.home),
    price: usualPrice(ctx, place, YEARS[i]),
    trip: ctx.world.commuteMinutes[i] + ctx.numbers[`commute.${place}`].mid,
    free: of(works, (v) => v.free),
    leftMiddle: middle(here.map((v) => v.money.left)), leftMean: mean(here.map((v) => v.money.left)), short: share(here, inShort),
  };
}

/** Lives per person and neighbourhood for the last year of that table. */
const PLACE_LIVES = 10;

function placesOf(people: Character[], ctx: LifeContext): NonNullable<Result['places']> {
  return Object.fromEntries(
    PLACE_IDS.map((place) => {
      const there = people.map((c) => ({ ...c, place }));
      const now = there.map((c, who) => {
        const run = newRun(c, ctx, `report${who}-0`, true);
        return viewOf(run, start(run));
      });
      const then = liveAll(there, ctx, PLACE_LIVES).flatMap((l) => (l.views[END] ? [l.views[END]] : []));
      return [place, { now: atPlace(now, ctx, place, 0), then: atPlace(then, ctx, place, END) }];
    }),
  ) as NonNullable<Result['places']>;
}

/** The people of the city, with the answers "Surprise me" would draw for them. */
const played = (ctx: LifeContext, count?: number) => answered(cityPeople(ctx.numbers, count), ctx);

function resultOf(future: WorldId): Result {
  const ctx = context(future);
  const people = played(ctx);
  const step = TRIED[future];
  const tried = people.filter((_, who) => who % step === 0);
  // Each keeps their number in the whole list, and with it their luck.
  const tries = (only: readonly ActionId[], choices: Parameters<typeof testActions>[3] = {}, year: Parameters<typeof testActions>[4] = 2026) =>
    testActions(tried, ctx, only, choices, year, (who) => `report${who * step}`).map((t) => ({ ...t, who: t.who * step }));
  const rates = emptyRates();
  const deaths = emptyDeaths();
  const family = emptyFamily();
  const lived = liveAll(people, ctx, LIVES, rates, deaths, family);
  const carers = peopleWhoseParentNeedsHelp(people, ctx, CARERS);
  const [first, last] = [0, END].map((i) => lived.filter((l) => l.views[i]).map((l) => l.views[i]));
  return {
    future, chains: chainsOf(played(ctx, CHAIN_PEOPLE), ctx, CHAIN_LIVES), memory: memoryOf(played(ctx, MEMORY_PEOPLE), ctx, MEMORY_LIVES, MEMORY_MORE),
    ...(future === MAIN
      ? {
          surprise: chainsOf(surprisePeople(ctx, CHAIN_PEOPLE), ctx, CHAIN_LIVES),
          starts: { city: chainsOf(played(ctx, START_PEOPLE), ctx, 0), surprise: chainsOf(surprisePeople(ctx, START_PEOPLE), ctx, 0) },
          worlds: worldsOf(ctx, WORLDS),
        }
      : {}),
    rates, deaths, facts: factsOf(lived, ctx), pensions: pensionsOf(lived), family,
    care: { people: carers.length, tested: testActions(carers.map((c) => c.character), ctx, CARE, {}, 2026, (k) => carers[k].seed) },
    ...(future === MAIN ? { places: placesOf(people, ctx), typicalPlans: TYPICAL.map(({ character }) => planResults([character], ctx, PLAN_TYPICAL_LIVES)) } : {}),
    plans: planResults(people, ctx, PLAN_LIVES),
    groups: GROUPS.map(([name, test]) => {
      const [a, b] = [first.filter(test), last.filter(test)];
      return { name, start: share(a, inShort), end: share(b, inShort), startCount: a.length / LIVES, endCount: b.length / LIVES };
    }),
    // Coming back is only possible for someone abroad: tried in 2029 by those who left in 2026.
    tested: [...tries(ACTION_IDS.filter((id) => !CARE.includes(id))), ...tries(['back'], { 2026: 'abroad' }, 2029)],
    typical: TYPICAL.map(({ character }) => {
      const reach = liveAll([character], ctx, 200).filter((l) => l.views[END]).map((l) => l.views[END].money);
      const of = (list: number[]) => [0.1, 0.5, 0.9].map((p) => at(list, p));
      return { left: of(reach.map((m) => m.left)), saved: of(reach.map((m) => m.savings)), reached: reach.length / 2, actions: testActions([character], ctx) };
    }),
  };
}

/** The parts of release 6 that are for drawn worlds only, without the time it takes. */
function release6(): Omit<Only6, 'speed'> {
  const ctx = context(MAIN);
  return { answers: QUESTIONS.map((q) => answersTo(q, ctx, ANSWER_LIVES, ANSWER_SITUATIONS)), asked: askedOf(played(ctx), ctx, ASKED_LIVES), each: eachWays(ctx), recessions: recessionsOf(ctx, WORLDS) };
}

/** How the same lives as elsewhere stand in 2040, and nothing on the way there: this is asked hundreds of times. */
const endsOf = (people: readonly Character[], ctx: LifeContext, lives: number): LifeView[] =>
  people.flatMap((c, who) => Array.from({ length: lives }, (_, k) => {
    const run = newRun(c, ctx, `report${who}-${k}`, true);
    const s = start(run);
    while (s.alive && s.i < LAST) live(run, s, undefined, undefined);
    return s.alive ? [viewOf(run, s)] : [];
  }).flat());

type Lean = { id: LifeNumberId; short: [number, number]; saved: [number, number] };
/** The main case again, with one number at a time at its low and its high value: which numbers do the results lean on? */
function leansOf(part: number): { base: { short: number; saved: number }; leans: Lean[] } {
  const ctx = context(MAIN);
  const people = played(ctx);
  const outcome = (numbers: LifeContext['numbers']) => {
    const last = endsOf(people, { ...ctx, numbers }, 2);
    return { short: share(last, inShort), saved: middle(last.map((v) => v.money.savings)) };
  };
  const base = outcome(ctx.numbers);
  // Left out: numbers that money does not depend on or hardly, those of actions nobody takes unasked, and of answers, which these lives do not give.
  // Those of illness, dying, separating and children were tried on 1 January 2027: none moved the share short of money by more than 0.8 points or the savings by more than €500.
  const money = (id: LifeNumberId) =>
    !/^(share|odds|ends|moment|answer|spare|commute|illness|death|separation|conceive|child|partner|little|family|friends|learning|safety|level|time|help|parents|grown|student|wedding|act\.(?!course|raise|abroad|back|care\.stopsWork))/.test(id);
  const leans = LIFE_NUMBER_IDS.filter(money).filter((_, k) => k % LEAN_PARTS === part).flatMap((id): Lean[] => {
    const number = ctx.numbers[id];
    if (!number || number.low === number.high) return [];
    // For numbers that differ between people the whole range moves; for averages the value itself.
    const moved = (to: number) => ({ ...number, low: number.low + to - number.mid, mid: to, high: number.high + to - number.mid });
    const [low, high] = [number.low, number.high].map((v) => outcome({ ...ctx.numbers, [id]: moved(v) }));
    return [{ id, short: [low.short, high.short], saved: [low.saved, high.saved] }];
  });
  return { base, leans };
}

/* ---------- the text ---------- */

/** The family whose month is shown. */
const EXAMPLE: Character = {
  place: 'titan', gender: 'woman', age: 46, work: 'office', pay: 1200, partner: true, partnerAge: 49, partnerPay: 1200, children: [], home: 'rent', savings: 3000, matters: ['money'],
};
const PLAN_NAMES: Record<PlanResult['plan'], string> = { usual: 'As usual', 0: 'Plan: nothing', 25: 'Plan: a quarter', 50: 'Plan: half', 75: 'Plan: three quarters' };
const three = (t: Tested[]) => {
  const [helped, hurt] = [mean(t.map((x) => x.helped)), mean(t.map((x) => x.hurt))];
  const h = Math.round(helped);
  const u = Math.round(hurt);
  return t.length === 0 ? '–' : `${h} / ${100 - h - u} / ${u}`;
};

/** helped / little / hurt, and how many it is counted over. */
const counted = (t: Tested[], of?: number) => (t.length === 0 ? (of ? `– (0 of ${of})` : '–') : `${three(t)} (${t.length}${of ? ` of ${of}` : ''})`);

const AGE_NAMES: Record<AgeId, string> = { under45: 'under 45', '45to64': '45 to 64', '65plus': '65 and over' };

/** What moves most often: every thing with at least 1 life in 100 closer or further away. */
function drivers(t: Tested[]): string {
  const parts = MATTERS.flatMap((m: Matter) => {
    const of = t.flatMap((x) => (x.by[m] ? [x.by[m]] : []));
    if (of.length === 0) return [];
    const [up, down] = [mean(of.map(([a]) => a)), mean(of.map(([, b]) => b))];
    return up >= 0.95 || down >= 0.95 ? [{ size: up + down, text: `${MATTER_LABELS[m].toLowerCase()} ${[up >= 0.95 ? `+${n0(up)}` : '', down >= 0.95 ? `-${n0(down)}` : ''].filter(Boolean).join(' ')}` }] : [];
  });
  return parts.sort((a, b) => b.size - a.size).map((p) => p.text).join(', ') || 'nothing in 1 life of 100';
}

const EVENTS: Record<RateId, string> = {
  jobLoss: 'Loses the job (people with a job)', illness: 'Falls ill for long (people who are not)', death: 'Dies', separation: 'Separates (couples)',
  partner: 'Starts living with a partner (single people)', birth: 'Has a child (couples under 45)',
};

const FAMILY_EVENTS: Record<FamilyRateId, [what: string, note: string]> = {
  study: ['Goes on to study (children who turn 19)', 'own estimate for Bucharest'],
  leave19: ["Leaves the parents' home for any reason, 19 to 24", 'set from the shares at home, below'],
  leave25: ['the same, 25 to 29', 'the same'],
  leave30: ['the same, from 30', 'the same'],
  abroad19: ['Moves abroad, 19 to 29 (children)', 'people of 20 to 29 who left Bucharest, 2020 to 2024'],
  abroad30: ['the same, from 30', 'as for all adults'],
  partnerIll: ['Partner falls ill for long (partners who are not)', 'as for the reader'],
  partnerStops: ['A partner who falls ill stops working (those with a job)', 'as for the reader'],
  partnerDies: ['Partner dies', 'Eurostat, women and men together'],
  needStarts: ['Parent starts to need help every day (parents who do not)', 'worked out from the shares, below'],
  parentDies: ['Parent dies', 'Eurostat, mothers and fathers apart'],
  careGiven: ['Gives the help (once for each parent who needs it)', 'no figure for Romania'],
  careStops: ['Care ends a job (once, those with a job)', 'no figure for Romania'],
  maintenance: ['Maintenance is paid (once for each separation with children)', 'single parents who got it: 18% in 2021, 13% on average since 2015 (OECD)'],
};

/** What a plan for saving leads to, and what a child costs by age. */
function moneyText(results: Result[], heads: string[], ctx: LifeContext): string {
  const kept = ctx.numbers['plan.kept'];
  const usual = ctx.numbers['cost.savedShare'];
  const cell = (p: PlanResult) => `${p.saved.map(euros).join(' / ')}, ${pct(p.debt)}`;
  const typical = results.find((r) => r.typicalPlans)!.typicalPlans!;
  const ages = childByAge(ctx);
  const sum = (i: number) => ages.reduce((a, c) => a + c.total[i], 0);
  const whole = (v: number) => `€${n0(v)}`;
  const range = (v: readonly number[], show: (x: number) => string) => `${show(v[1])} (${show(v[0])} to ${show(v[2])})`;
  return `## Plans for saving

A plan made in 2026 and kept to until 2040, beside no plan, with the same luck. Of a plan people keep ${kept.mid}% in the middle (one in ten ${kept.low}% or less, one in ten ${kept.high}% or more, cut at 100); without one they save ${usual.mid}% of what is left (${usual.low} to ${usual.high}). Both numbers are speculative (\`plan.kept\`, \`cost.savedShare\`). Each cell: savings in 2040 (one in ten has less than the first amount, half less than the second, nine in ten less than the third; below zero = owed; a home is not in it), then the share of lives that owe money, home loans not counted. Over the lives that reach 2040.

All ${cityPeople(ctx.numbers).people.length} people, ${PLAN_LIVES} lives each:

${table(['', ...heads], PLANS.map((plan, i) => [PLAN_NAMES[plan], ...results.map((r) => cell(r.plans[i]))]))}

The typical people, drawn worlds, ${PLAN_TYPICAL_LIVES} lives each:

${table(['', ...PLANS.map((p) => PLAN_NAMES[p])], TYPICAL.map(({ name }, i) => [name, ...typical[i].map(cell)]))}

## What a child costs by age

A child at home, in euros of 2026, after the state child allowance. The middle, and in brackets with the adult's costs and the child's share both at their low and both at their high value. Every future alike. Not in it: a car, the dearer rent or price of a flat for a family and the change in a parent's pay after a birth (the last two are counted apart in a life). A budget or life abroad changes it.

${table(['Age', "Share of an adult's basic costs", 'A month', 'All these years'], [
    ...ages.map((c) => [`${c.from} to ${c.to}`, range(c.share, (v) => `${n0(v)}%`), range(c.month, whole), range(c.total, whole)]),
    ['Birth to 18', '', '', range([sum(0), sum(1), sum(2)], whole)],
  ])}

From birth to 18 means the ${ages.reduce((a, c) => a + c.to - c.from + 1, 0)} years at the ages 0 to 18. Studies and help to grown children come after and are not in the total.`;
}

/** Partners, children and parents: what goes in, what happened, and what is known from outside. */
function familyText(results: Result[], families: Family[], heads: string[], ctx: LifeContext): string {
  const { numbers } = ctx;
  const add = (list: { cases: number; expected: number; hits: number }[]) =>
    list.reduce((a, b) => ({ cases: a.cases + b.cases, expected: a.expected + b.expected, hits: a.hits + b.hits }), { cases: 0, expected: 0, hits: 0 });
  const total = (of: (f: Family) => number) => families.reduce((a, f) => a + of(f), 0);
  const each = (show: (v: number) => string, of: (f: Family) => number) => families.map((f) => show(of(f)));
  const kids = (from: number, to: number, of: keyof ChildYears, notStudying = false) =>
    each(pct, (f) => {
      const c = childYears([f], from, to);
      return (100 * c[of]) / (c.all - (notStudying ? c.student : 0));
    });
  const childRows: [string, number, number][] = [...[19, 20, 21, 22, 23, 24].map((a): [string, number, number] => [String(a), a, a]), ['25 to 29', 25, 29], ['30 to 32', 30, 32]];
  const middleAged = (of: 'parent' | 'needs' | 'cares') => each(pct1, (f) => (100 * f.middleAged[of]) / f.middleAged.all);
  const illAtEnd = (a: PartnerBand) => each(pct, (f) => (100 * f.partnersAtEnd[a].ill) / f.partnersAtEnd[a].all);
  const helpNow: Record<ParentAge, string> = {
    'under 65': '–', '65 to 74': pct1(numbers['help.now65to74'].mid), '75 to 84': pct1(numbers['help.now75to84'].mid), '85 and over': pct1(numbers['help.now85plus'].mid),
  };
  const thousand = (hits: number, cases: number) => n1((1000 * hits) / cases);
  const deathRow = (who: string, r: Rate) => [who, thousand(r.hits, r.cases), thousand(r.expected, r.cases), n0(r.cases)];
  const [rents, ownsIt] = (['rent', 'own'] as const).map((home) => familyMonths({ ...EXAMPLE, home }, ctx));
  const partnerOf = (g: 'woman' | 'man') => (['hits', 'other'] as const).map((k) => thousand(total((f) => f.partnerOf[g][k]), total((f) => f.partnerOf[g].cases)));
  const [ofWomen, men] = partnerOf('woman');
  const [ofMen, women] = partnerOf('man');
  /** To the nearest €10, also above €1,000: here the difference between the lines counts. */
  const tens = (v: number) => `${v <= -5 ? '-' : ''}€${n0(10 * Math.round(Math.abs(v) / 10))}`;
  const lives = (k: 'needed' | 'helped' | 'jobEnded') => n1((100 * total((f) => f.lives[k])) / total((f) => f.lives.all));

  return `## Partners, children and parents

The people close to those played, in the same ${LIVES} lives each. All four sets of lives together where none is named; the luck is the same in all of them, so four times the cases are not four times the proof.

${table(['Event', 'Goes in, of 100', 'Happened', 'Cases', 'The number comes from'], (Object.keys(FAMILY_EVENTS) as FamilyRateId[]).map((id) => {
    const r = add(families.map((f) => f.rates[id]));
    return [FAMILY_EVENTS[id][0], n1((100 * r.expected) / r.cases), n1((100 * r.hits) / r.cases), n0(r.cases), FAMILY_EVENTS[id][1]];
  }))}

A chance is for one year, unless the line says once.

**Children who turned 19 after 2026**, of 100 of that age. "With a parent" is with the reader or with the other parent.

${table(['Age', 'Study', 'Work', 'Neither', 'With a parent', 'A home of their own here', 'Abroad', 'Years counted'], childRows.map(([name, from, to]) => {
    const c = childYears(families, from, to);
    return [name, ...[c.student, c.working, c.out, c.home, c.own, c.abroad].map((v) => n0((100 * v) / c.all)), n0(c.all)];
  }))}

Beside figures from outside. A number of the model was set from those marked *, so they are no separate check.

${table(['', ...heads, 'Known'], [
    ['Children of 19 to 22 who study', ...kids(19, 22, 'student'), '46% of people of that age in Bucharest-Ilfov were in education (census 2021) *'],
    ['Children of 20 to 24 who live with a parent', ...kids(20, 24, 'home'), '74% in Romania (survey, 2022 to 2025); 62% of the children of Bucharest-Ilfov (census) *'],
    ['Children of 25 to 29 who live with a parent', ...kids(25, 29, 'home'), '48% in Romania (survey, 2022 to 2025); 37% of the children of Bucharest-Ilfov (census) *'],
    ['Children of 30 to 32 who live with a parent', ...kids(30, 32, 'home'), 'at 30 to 34: about 27% (survey); 26% (census) *'],
    ['Children of 19 to 24 who do not study: with work', ...kids(19, 24, 'working', true), '73% (survey, 2022 to 2025), 88% (census 2021) *'],
    ['Children of 25 to 29 who do not study: with work', ...kids(25, 29, 'working', true), '88% (survey), 92% (census) *'],
    ['Children of 25 to 29 who live abroad', ...kids(25, 29, 'abroad'), 'not published'],
    ['People of 45 to 64 with a living parent, 2027 to 2040', ...middleAged('parent'), 'not found for Romania'],
    ['People of 45 to 64 with a parent who needs help every day, 2027 to 2040', ...middleAged('needs'), 'not published'],
    ['People of 45 to 64 who help a parent every week, 2027 to 2040', ...middleAged('cares'), "7.3% care for a relative of any kind at least once a week (Romania's cities, 2019)"],
    ['Hours a week of those who help and have a job, average', ...each(n1, (f) => f.hours.job / f.hours.jobCases), `half give less than ${numbers['act.care.hoursJob'].mid} (put in)`],
    ['Hours a week of those who help and have no job, average', ...each(n1, (f) => f.hours.noJob / f.hours.noJobCases), `half give less than ${numbers['act.care.hoursNoJob'].mid} (put in)`],
    ['Single parents of a child under 18 who get maintenance, 2027 to 2040', ...each(pct, (f) => (100 * f.lone.paid) / f.lone.all), '18% in 2021, 13% on average since 2015 (Romania, OECD) *'],
    ['Single parents who separated after 2026: with maintenance', ...each(pct, (f) => (100 * f.parted.paid) / f.parted.all), 'the same *'],
    ['Partners of 2026 with a long illness in 2040, at 45 to 64', ...illAtEnd('45 to 64'), `the people played themselves: ${results.map((r) => pct(r.facts.ill45to64)).join(', ')}`],
    ['Partners of 2026 with a long illness in 2040, at 65 and over', ...illAtEnd('65 and over'), `the people played themselves: ${results.map((r) => pct(r.facts.ill65on)).join(', ')}`],
  ])}

**Parents who need help every day**

${table(['Age of the parent', 'Published for the age group', 'Goes in, at the ages lived', 'In the lives', 'Of them, helped by the reader', 'Years counted'], PARENT_AGES.map((a) => {
    const [all, needs, expected, you] = (['all', 'needs', 'expected', 'you'] as const).map((k) => total((f) => f.parents[a][k]));
    return [a, helpNow[a], pct1((100 * expected) / all), pct1((100 * needs) / all), pct((100 * you) / needs), n0(all)];
  }))}

Of 100 lives, ${lives('needed')} have a parent who needs help every day at some time up to 2040, in ${lives('helped')} the reader helps every week, and in ${lives('jobEnded')} that ends a job.

**Deaths**, per 1,000 a year

${table(['Who, by age', 'Died', 'Published for the same years', 'Years counted'], [
    ...PARENT_AGES.map((a) => deathRow(`Parents, ${a}`, add(families.map((f) => f.parentDeaths[a])))),
    ...PARTNER_BANDS.map((a) => deathRow(`Partners, ${a}`, add(families.map((f) => f.partnerDeaths[a])))),
  ])}

Parents who need help every day died ${n1(illRatio(families.flatMap((f) => Object.values(f.parentCells))))} times as often as others of the same age and sex; ${numbers['help.dies'].mid} times is put in. The partner's gender is not asked, so the rate of women and men together is used. Partners of women died ${ofWomen} per 1,000 a year; for men of the same ages ${men} is published. Partners of men died ${ofMen}; for women of the same ages it is ${women}.

**A family's month** in 2026, for a couple with one child in Titan, every number in the middle. "Goes out" is housing, energy and basic costs for all of them.

${table(['The child', 'Adds at home', 'Paid while they study elsewhere', 'Goes out: rents', 'Goes out: owns without a loan'], rents.map((m, i) => [m.step, ...[m.child, m.study, m.out, ownsIt[i].out].map(tens)]))}

In the lives of drawn worlds, an only child costs a month on average, wherever the child lives: ${COST_AGES.map((a) => { const c = results[0].family.childCosts[a]; return `${euros(c.sum / c.cases)} at ${a}`; }).join(', ')}. The dearer rent for a family is not in it.`;
}

/*
 * Real shares for Romania that the chains are set beside. None of them was used to set a rule of a chain. Eurostat figures were read
 * from its data service on 31 December 2026; the study from a search extract.
 */
const REAL = {
  arrears: '18.5% of people lived in a household behind with rent, a home loan, bills or instalments in 2025, 15.3% in 2024 (Eurostat ilc_mdes05)',
  toOut: '0.5 to 0.9% of the employed were unemployed a year later, 2022 to 2025; 1.7% in 2020 (Eurostat lfsi_long_a). The model\'s rate of job loss was set from these, so it is no separate check',
  toWork: 'Two surveys of Romania disagree: 11 to 21% of the unemployed had work a year later, 2022 to 2025 (labour force survey, Eurostat lfsi_long_a), and 35 to 43% (income survey, Eurostat ilc_lvhl30)',
  lone: 'of households with dependent children, 7% have one adult (146,000 of 2,019,000 in 2025, Eurostat lfst_hhnhtych); a parent who lives with their own parents is not counted there',
  apartJob: '11% more divorces where the husband\'s plant closed (Norway, rege-closure-divorce-2007), 13% after a lost job over 12 years (Sweden, eliason-divorce-2012)',
  apartIll: '43% more separations when both partners had a serious physical illness, 22% when only he had, 11% when only she had (Finland, couples of 40 to 70; Metsä-Simola and others, Journal of Epidemiology and Community Health 75, 2021, read in a search extract)',
  ill: { high: '9.6%', middle: '17.7%', low: '23.6%' } as Record<Education, string>,
  /** Years left at 30 in 2017, the last year published (Eurostat demo_mlexpecedu). */
  years: { man: { high: 46.3, middle: 41.7, low: 39.9 }, woman: { high: 49.0, middle: 50.7, low: 48.1 } },
  /** Years in which output per person fell, 1996 to 2025 (Eurostat nama_10_pc). */
  falls: '1997 to 1999, 2009, 2010 and 2020, so every stretch of 14 years from 1996 to 2025 had at least one fall',
};

const of100 = (c: Count) => pct1((100 * c.hits) / c.cases);
/** The chances that are counted so. What a life remembers is set beside its published shares instead, in the part on release 6. */
const CHANCE_NAMES = { loseJob: 'Losing a job', findJob: 'Finding work', ill: 'A new long illness', die: 'Dying', separate: 'Separating', study: 'A child going on to study' } as const satisfies Partial<Record<Chance, string>>;

/** The chances averaged against the published ones, and what long chains of luck come to beside real shares. */
function chainsText(results: Result[], ctx: LifeContext): string {
  const main = results[0];
  const city = main.chains;
  const surprise = main.surprise!;
  const worlds = main.worlds!;
  const heads = results.map((r) => NAMES[r.future]);
  /** How many times the published rate the chances come to; '–' where there are too few cases to say. */
  const times = (x: { cases: number; chance: number; published: number }) => (x.cases >= 50 ? (x.chance / x.published).toFixed(2) : '–');
  const starts = main.starts!;
  const averages = ([['atStart', starts.city, starts.surprise], ['lived', city, surprise]] as const).map(([when, a, b]) => table(
    ['Chance', ...BANDS.map((band) => `City people, ${band}`), ...BANDS.map((band) => `"Surprise me", ${band}`)],
    (Object.keys(CHANCE_NAMES) as (keyof typeof CHANCE_NAMES)[]).map((c) => [CHANCE_NAMES[c], ...a[when][c].map(times), ...b[when][c].map(times)]),
  ));
  const all = [...results.map((r) => r.chains), surprise];
  const row = (name: string, show: (c: Chains) => string, real: string) => [name, ...all.map(show), real];
  const apart = (a: 'lostJob' | 'fellIll', b: 'noLostJob' | 'notFellIll') => (c: Chains) => {
    const r = c.apart[a].chance / c.apart[a].published / (c.apart[b].chance / c.apart[b].published);
    return Number.isFinite(r) ? `${r.toFixed(2)} times` : '–';
  };
  const chains = table(['', ...heads, '"Surprise me", nobody knows', 'Real, Romania unless said'], [
    row('Owe money beyond a home loan, share of the years 2027 to 2040', (c) => of100(c.owes), REAL.arrears),
    row('Struggle with debts, the same years', (c) => of100(c.struggles), 'about 6 in 100 at the start, which the answers are drawn from'),
    row('Live on less than the basic costs, the same years', (c) => of100(c.short), REAL.arrears),
    row('Owe money three years in a row or more, of lives that reach 2040', (c) => of100(c.longDebt), 'not found'),
    row('With a job: out of work and looking a year later', (c) => of100(c.toOut), REAL.toOut),
    row('Out of work: with a job a year later', (c) => of100(c.toWork), REAL.toWork),
    row('With a job in 2026, under 50: lose it at least once by 2040', (c) => of100(c.lost[0]), 'not found'),
    row('the same: twice or more', (c) => of100(c.lost[1]), 'not found'),
    row('the same: three times or more', (c) => of100(c.lost[2]), 'not found'),
    row('With a child under 18: no partner, 2026', (c) => of100(c.lone.start.alone), REAL.lone),
    row('With a child under 18: no partner, 2027 to 2040', (c) => of100(c.lone.later.alone), REAL.lone),
    row('Chance of separating in the three years after a lost job, against other couples (usual rate of the age taken out)', apart('lostJob', 'noLostJob'), REAL.apartJob),
    row('the same after their own new long illness', apart('fellIll', 'notFellIll'), REAL.apartIll),
    ...EDUCATIONS.map((e) => row(`Long illness at 45 to 64, ${EDUCATION_NAMES[e].toLowerCase()}, 2027 to 2040`, (c) => of100(c.ill[e]), `${REAL.ill[e]} in 2025 (Eurostat hlth_silc_05, all Romania)`)),
  ]);
  const given = EDUCATIONS.map((e) => ({ e, man: byChances(ctx, 'man', e), woman: byChances(ctx, 'woman', e) }));
  const years = table(['Schooling', 'Men, game', 'Men, published', 'Women, game', 'Women, published', 'Long illness at 45 to 64, game', 'published'], given.map(({ e, man, woman }) => [
    EDUCATION_NAMES[e], n1(man.years), n1(REAL.years.man[e]), n1(woman.years), n1(REAL.years.woman[e]), pct1((man.ill + woman.ill) / 2), REAL.ill[e],
  ]));
  const share = (v: number) => n0((100 * v) / worlds.worlds);
  return `## Does every chance still average its published rate?

The chances of the lives, added up and divided by the same chances with no answer counted (for dying: by the published rate of the age and gender). 1.00 means the answers and circumstances move people around the published rate and not the rate itself. In drawn worlds; "–" where fewer than 50 cases count. 2026: ${n0(START_PEOPLE)} people of each kind. Lived: ${n0(CHAIN_PEOPLE)} of each, ${CHAIN_LIVES} lives each.

**In 2026,** before anything has happened:

${averages[0]}

**Over all the years lived.** People change as their lives go on: they stay longer in a job and with a partner, fall ill, run into debt, and the unlucky leave the groups.

${averages[1]}

## Chains of luck, beside real shares

What one thing leading to another comes to. ${n0(CHAIN_PEOPLE)} people who resemble the city, with ${CHAIN_LIVES} lives each in every set of worlds, and as many "Surprise me" people in drawn worlds. "Surprise me" spreads ages and work evenly and is no picture of the city. A real figure is rarely the same measure.

${chains}

**By schooling,** worked out from the game's own chances, not from played lives: for someone who told only their schooling and whether they are ill, in the air of 2026. Years left at 30, published for Romania in 2017, the last year; over 2007 to 2017 the gap between a degree and at most ten classes averaged 7.3 years for men and 1.9 for women there. Long illness: the average of women and men in the game, all Romania in 2025 (Eurostat hlth_silc_05). In a played life, who is ill already in 2026 is drawn by age, gender, schooling and habits.

${years}

**Drawn worlds.** Of 100 worlds, ${share(worlds.recession)} have at least one recession from 2027 to 2040, ${share(worlds.falls)} at least one year in which output per person falls, and ${share(worlds.energy)} at least one energy crisis (${worlds.worlds} worlds counted). Real, Romania: output per person fell in ${REAL.falls}.`;
}

function write(results: Result[], lean: ReturnType<typeof leansOf>, only: Only6, old: string): string {
  const ctx = context(MAIN);
  const { leftOut } = cityPeople(ctx.numbers);
  const people = played(ctx);
  const f = (key: string, show: (v: number) => string) => results.map((r) => show(r.facts[key]));
  const sum = (id: RateId) => results.reduce((a, r) => ({ cases: a.cases + r.rates[id].cases, expected: a.expected + r.rates[id].expected, hits: a.hits + r.rates[id].hits }), { cases: 0, expected: 0, hits: 0 });
  const some = (test: (c: Character) => boolean) => pct(share(people, test));
  const heads = results.map((r) => NAMES[r.future]);
  const gaps = people.flatMap((c) => (c.partnerAge === undefined ? [] : [c.gender === 'man' ? c.age - c.partnerAge : c.partnerAge - c.age]));
  const livingAt = (from: number, to: number) => {
    const of = people.filter((c) => c.age >= from && c.age < to);
    return `${pct(share(of, (c) => c.parents?.mother !== undefined))} / ${pct(share(of, (c) => c.parents?.father !== undefined))}`;
  };
  const families = results.map((r) => r.family);
  const byAction = [...new Set(results.flatMap((r) => r.tested.map((t) => t.action)))];
  const main = results.find((r) => r.future === MAIN)!;
  const tried = people.filter((_, who) => who % TRIED[MAIN] === 0);
  const ages: [string, (c: Character) => boolean][] = [['18 to 39', (c) => c.age < 40], ['40 to 64', (c) => c.age >= 40 && c.age < 65], ['65 and over', (c) => c.age >= 65]];
  const top = (key: 'short' | 'saved') => [...lean.leans].sort((a, b) => Math.abs(b[key][1] - b[key][0]) - Math.abs(a[key][1] - a[key][0])).slice(0, 8);
  const places = main.places!;
  const placeHeads = PLACE_IDS.map((p) => PLACE_NAMES[p]);
  const placeRows = (when: 'now' | 'then'): string[][] => {
    const row = (name: string, show: (a: AtPlace) => string) => [name, ...PLACE_IDS.map((p) => show(places[p][when]))];
    return [
      row('A tenant pays for the flat a month, average', (a) => euros(a.rent)),
      row('Someone with a loan pays a month, average', (a) => euros(a.loan)),
      row('A two-room flat costs', (a) => euros(a.price)),
      row('Trip to work each way, minutes', (a) => n0(a.trip)),
      row('Free hours a week of those who work, average', (a) => n1(a.free)),
      row('Left a month after basic costs, middle', (a) => euros(a.leftMiddle)),
      row('Left a month after basic costs, average', (a) => euros(a.leftMean)),
      row('Short of money each month', (a) => pct1(a.short)),
    ];
  };
  const moves = byAction.filter(isMove);
  const movedTo = (id: ActionId) => PLACE_IDS.find((p) => `move-${p}` === id)!;
  const TENURES: [string, Character['home']][] = [['Rents', 'rent'], ['Owns without a loan', 'own'], ['Pays a loan', 'loan']];
  const deathsOf = (health: 'ill' | 'well' | null, ages: readonly AgeId[]) =>
    results.flatMap((r) => (health ? [r.deaths[health]] : [r.deaths.ill, r.deaths.well])).flatMap((d) => ages.map((a) => d[a]))
      .reduce((a, b) => ({ cases: a.cases + b.cases, expected: a.expected + b.expected, hits: a.hits + b.hits }), { cases: 0, expected: 0, hits: 0 });
  const per1000 = (r: Rate, what: 'hits' | 'expected') => n1((1000 * r[what]) / r.cases);
  const ageOf = (age: number): AgeId => (age < 45 ? 'under45' : age < 65 ? '45to64' : '65plus');
  const times = (ages: AgeId) => n1(illRatio(results.flatMap((r) => Object.values(r.deaths.cells).filter((c) => ageOf(c.age) === ages))));
  const label = (id: LifeNumberId) => `${LIFE_NUMBERS[id].what} (\`${id}\`)`;

  return `# Your 2040: what the model gives

Made by \`npm run life:report\`. The tables are counted anew each time; the findings are written by a person and kept.
Nothing here is a target. A share that looks odd is a reason to look at a number or a rule, never at the result itself.

## Findings

${keptFrom(old, FINDINGS)}

## What the model leaves out

${keptFrom(old, LEFT_OUT)}

## Who was played

${people.length} people who together resemble the adults of Bucharest and Ilfov aged 18 to 90, ${LIVES} lives each in drawn worlds ("Nobody knows", the main case) and in each written future, making ordinary decisions as often as people do; and ${TYPICAL.length} typical people. The same people and the same luck come back in every run.

${table(['Trait', 'Share', 'After'], [
    ['Women', some((c) => c.gender === 'woman'), 'Eurostat, 1 January 2025'],
    [`Neighbourhood: ${placeHeads.join(' / ')}`, PLACE_IDS.map((p) => some((c) => c.place === p)).join(' / '), `the six sectors, census 2021: ${PLACE_IDS.map((p) => pct((100 * SECTOR_PEOPLE[p]) / PLACE_IDS.reduce((a, q) => a + SECTOR_PEOPLE[q], 0))).join(' / ')}`],
    ['18 to 29 / 30 to 44 / 45 to 59 / 60 and over', [[0, 30], [30, 45], [45, 60], [60, 200]].map(([a, b]) => some((c) => c.age >= a && c.age < b)).join(' / '), 'Eurostat, 1 January 2025'],
    ['With a job / looking / studying / retired', [some((c) => !['looking', 'student', 'retired'].includes(c.work)), some((c) => c.work === 'looking'), some((c) => c.work === 'student'), some((c) => c.work === 'retired')].join(' / '), 'Eurostat labour survey, 2025'],
    ['Living with a partner', some((c) => c.partner), 'Census 2021'],
    ['Own / pay a loan / rent / with parents', (['own', 'loan', 'rent', 'parents'] as const).map((h) => some((c) => c.home === h)).join(' / '), 'Census 2021; loans are an own estimate'],
    ['Couples with a child under 19', pct(share(people.filter((c) => c.partner), (c) => c.children.some((a) => a < 19))), 'own estimate; census 42% with one under 25'],
    ['Women of 30 to 49 without a partner who live with a child under 19', pct(share(people.filter((c) => c.gender === 'woman' && !c.partner && c.age >= 30 && c.age < 50), (c) => c.children.some((a) => a < 19))), 'census 27 to 45%, by age, children of any age'],
    ['Living with a child of 19 to 25', some((c) => c.children.some((a) => a >= 19)), 'own estimate, with the app\'s own rate of leaving home'],
    ['Couples: the man is older by, average / the woman is older', `${n1(mean(gaps))} years / ${pct(share(gaps, (g) => g < 0))}`, 'the app\'s number for the average; the spread is an own estimate'],
    ['With a living mother / father, at 18 to 44', livingAt(18, 45), 'own estimate, from death rates; no figure for Romania was found'],
    ['the same at 45 to 64', livingAt(45, 65), 'the same; at 45 to 49 in the United States 74% / 55%, at 60 to 64 30% / 13% (2014)'],
    ['Average pay of those who work', euros(results[0].facts.pay2026), 'the app\'s pay numbers; INS has €1,398'],
    ['Savings: middle / average', `${euros(results[0].facts.savedStart)} / ${euros(results[0].facts.savedMeanStart)}`, 'survey of 2026, whole country'],
  ], true)}

The answers beyond the first questions are drawn as "Surprise me" draws them (\`src/ui/life/drawStart.ts\`): schooling by age, the rest from the published shares. Kinds of work and pay go with schooling as they do in Romania (\`src/ui/life/drawWork.ts\`), while each kind of work keeps its published pay over everybody. Savings do not go with schooling, and the two of a couple have theirs apart from each other. No share is published for help from family or friends, so it is yes or no with even odds. The typical people answered none of them, so the average of people like them counts.

Left out: about ${n0(100 * leftOut)}% of adults, aged 25 to 54, who neither work, look for work, study nor are retired. The questions of the app have no answer for them. ${some((c) => c.ill === true)} start with a long-lasting illness, by age and sex as the model reckons it for Romania's cities. Nobody told what they pay for their home, so the usual rent and loan of their neighbourhood count. Pay does not differ by neighbourhood. The typical people all live in Titan.

${chainsText(results, ctx)}

${release6Text(results.map((r) => ({ name: NAMES[r.future], memory: r.memory })), only, ctx, { people: MEMORY_PEOPLE, lives: MEMORY_LIVES, more: MEMORY_MORE, worlds: WORLDS })}

## Does what happens match what goes in?

A year of a life, per 100. "Goes in" is the chance the numbers give these people beforehand; the ages, the city and the habits are in it.

${table(['Event', 'Goes in', 'Happened', 'Years counted'], RATES.map((id) => { const r = sum(id); return [EVENTS[id], pct1((100 * r.expected) / r.cases).replace('%', ''), pct1((100 * r.hits) / r.cases).replace('%', ''), n0(r.cases)]; }))}

Against figures the model was not given in this form:

${table(['', ...heads, 'Known'], [
    ['Births a year per 1,000 women of 20 to 44, first five years', ...f('births', n0), '44 (Eurostat 2024)'],
    ['Deaths a year per 1,000 adults, first year', ...f('deaths', n1), '13.5 (Eurostat 2024)'],
    ['Out of work, average 2027 to 2040', ...f('out', pct1), `the city's own: ${f('outCity', pct1).join(', ')}`],
    ['The same without today\'s students', ...f('outOld', pct1), 'the same'],
    ['Students with work one to three years after they finish', ...f('graduates', pct), '92% in the region, 86% in Romania (2022 to 2025)'],
    ['With a long illness in 2040, at 55 to 64', ...f('ill55', pct), "Romania's cities: 36% in 2023, 22% in 2025"],
    ['at 65 to 74', ...f('ill65', pct), '63%; 48%'],
    ['at 75 to 84', ...f('ill75', pct), '87%; 64%'],
    ['at 85 and over', ...f('ill85', pct), 'not published apart'],
    ['With a partner in 2040, at 35 to 44', ...f('paired35', pct), '62% (census 2021)'],
    ['at 45 to 64', ...f('paired45', pct), '64%'],
    ['at 65 and over', ...f('paired65', pct), '46%'],
    ['Own their home in 2040 (2026: ' + pct(results[0].facts.ownStart) + ')', ...f('ownEnd', pct), ''],
    ['Years in which tenants and people with parents could pay for a home', ...f('couldBuy', pct1), 'not published'],
    ['Tenants and people with parents who buy, a year', ...f('buys', pct1), '2.9% without help from family, 4.2% in all (sales of 2025)'],
    ['Loan as a share of the price, homes bought with one: average', ...f('loanMean', pct), '63% of the value of the home (new loans, 2026)'],
    ['the same: middle', ...f('loanMiddle', pct), 'not published'],
    ['Lived with parents in 2026 and still do in 2040', ...f('stillWithParents', pct), 'about 10% live with parents at 35 to 44'],
    ["the same: live in the home that was their parents', none of whom lives any more", ...f('inTheirHome', pct), 'not published'],
    ['Move abroad a year, not retired', ...f('leaveWorking', pct1), '1.5% under 40, 0.8% at 40 to 59'],
    ['Move abroad a year, retired', ...f('leaveRetired', pct1), 'about 0.2%'],
    ['Saved in the first year, middle worker, of income', ...f('savingWorker', pct), '9% not spent (Romania 2020), money later spent on cars and repairs in it'],
    ['Saved in the first year, all together, of income', ...f('savingAll', pct), '4.3% put into savings of all kinds, after new loans (Romania, 2019 to 2025)'],
  ])}

## Deaths of ill and other people

All four sets of lives together, a year. "Published" is the rate of the same people and years, which holds ill and others together; the model splits it with \`death.illUnder65\` (${ctx.numbers['death.illUnder65'].mid} times) and \`death.ill65plus\` (${ctx.numbers['death.ill65plus'].mid} times).

${table(['Age', 'Ill: died per 1,000', 'Not ill: died per 1,000', 'All', 'Published for the same years', 'Ill against not ill of the same age and sex', 'Years counted, ill / not ill'], AGES.map((a) => {
    const [ill, well, all] = [deathsOf('ill', [a]), deathsOf('well', [a]), deathsOf(null, [a])];
    return [AGE_NAMES[a], per1000(ill, 'hits'), per1000(well, 'hits'), per1000(all, 'hits'), per1000(all, 'expected'), `${times(a)} times`, `${n0(ill.cases)} / ${n0(well.cases)}`];
  }))}

All ages: ${per1000(deathsOf(null, AGES), 'hits')} died per 1,000 a year, against ${per1000(deathsOf(null, AGES), 'expected')} published for the same years.

${familyText(results, families, heads, ctx)}

${moneyText(results, heads, ctx)}

## Pensions from abroad

Of the lives that reach 2040.

${table(['', ...heads], [
    ['Have earned a pension abroad', ...results.map((r) => pct1(r.pensions.own))],
    ['Are retired and are paid one', ...results.map((r) => pct1(r.pensions.paid))],
    ['Their partner of 2040 has earned one', ...results.map((r) => pct1(r.pensions.partner))],
    ['A month from abroad, those paid, middle', ...results.map((r) => euros(r.pensions.middle))],
    ['Lives that reach 2040', ...results.map((r) => n0(r.pensions.reached))],
  ])}

## The six neighbourhoods

The same ${people.length} people, all of them put in one neighbourhood after another, with the same luck: what differs comes from the neighbourhood alone. Owners have the flat and the loan of that place whether or not a bank would lend it to them. Drawn worlds; 2040 from ${PLACE_LIVES} lives each, without those abroad then.

**2026**

${table(['', ...placeHeads], placeRows('now'))}

**2040**

${table(['', ...placeHeads], placeRows('then'))}

## Moving to another neighbourhood

Drawn worlds, tried in 2026 as below, by every fourth person. Each cell: helped / little / hurt of 100 lives, and in brackets for how many of the people the move is possible.

By where they start:

${table(['Move', ...placeHeads.map((p) => `From ${p}`)], moves.map((id) => [ACTIONS[id], ...PLACE_IDS.map((from) => (from === movedTo(id) ? '·' : counted(main.tested.filter((t) => t.action === id && people[t.who].place === from), tried.filter((c) => c.place === from && c.home !== 'parents').length)))]))}

By renting or owning (nobody who lives with their parents can move):

${table(['Move', ...TENURES.map(([name]) => name)], moves.map((id) => [ACTIONS[id], ...TENURES.map(([, home]) => counted(main.tested.filter((t) => t.action === id && people[t.who].home === home), tried.filter((c) => c.home === home && c.place !== movedTo(id)).length))]))}

## Money

${table(['', '2026', ...heads.map((h) => `${h}, 2040`)], [
    ['Income of the household a month, middle', euros(results[0].facts.income2026), ...f('income2040', euros)],
    ['Left each month after basic costs, middle', euros(results[0].facts.left2026), ...f('left2040', euros)],
    ['Savings, middle', euros(results[0].facts.savedStart), ...f('savedEnd', euros)],
    ['Savings, average', euros(results[0].facts.savedMeanStart), ...f('savedMean', euros)],
    ['Owe money (home loans not counted)', '0%', ...f('owes', pct)],
    ['Average pay, change since 2026', '', ...f('payChange', (v) => `${v > 0 ? '+' : ''}${n0(v)}%`)],
    ['Output per person in the city, change', '', ...f('gdpChange', (v) => `${v > 0 ? '+' : ''}${n0(v)}%`)],
    ['Pension of people already retired, change', '', ...f('pensionChange', (v) => `${v > 0 ? '+' : ''}${n0(v)}%`)],
    ['Died before the end of 2040', '', ...f('died', pct)],
  ])}

**Short of money each month**: what comes in is less than housing, energy and basic costs. In brackets: how many of the ${people.length} are in the group.
Known (Eurostat 2025), none of it the same measure: 23% of people in Romania live in a household that makes ends meet with difficulty or great difficulty, 37% of people over 65 who live alone and 37% of single parents; in the region of Bucharest 22% cannot pay an unexpected bill and 3% are at risk of poverty by the national line.

${table(['', '2026', ...heads.map((h) => `${h}, 2040`)], main.groups.map((g, i) => [g.name, g.startCount > 0 ? `${pct(g.start)} (${n0(g.startCount)})` : '–', ...results.map((r) => (r.groups[i].endCount >= 1 ? `${pct(r.groups[i].end)} (${n0(r.groups[i].endCount)})` : '–'))]))}

Live on less than the basic costs in 2040: ${results.map((r) => `${NAMES[r.future]} ${pct(r.facts.lessThanBasic)}`).join(', ')}. In at least one year: ${results.map((r) => pct(r.facts.everLess)).join(', ')}.

## Actions

Each action is tried in 2026 by every fourth person for whom it is possible (every eighth in a written future), over 100 lives, with and without it and with the same luck. "Helped / little / hurt" counts the three things each person picked, as the app shows it. Every pick of three things is equally common. Coming back is tried in 2029 by those who moved abroad in 2026.

${table(['Action', 'People', ...heads, 'More lives helped than hurt for'], byAction.map((id) => {
    const of = results.map((r) => r.tested.filter((t) => t.action === id));
    return [ACTIONS[id], n0(of[0].length), ...of.map(three), pct(share(of.flat(), (t) => t.helped > t.hurt))];
  }))}

For how many of the ${tried.length} people who tried does the best action help more lives than it hurts, drawn worlds: ${[1, 5, 10, 20].map((gap) => `by at least ${gap} in 100 for ${pct(share(tried.map((_, k) => Math.max(...main.tested.filter((t) => t.who === k * TRIED[MAIN] && t.action !== 'back').map((t) => t.helped - t.hurt))), (best) => best >= gap))}`).join(', ')}.

What drives it, in drawn worlds: of 100 lives, how many come closer (+) to each of the nine things and how many end further away (-), whoever picked it. Savings and home: average difference in 2040 in savings and what the home is worth together, less what is owed on it.

${table(['Action', 'What moves', 'Savings and home'], byAction.map((id) => { const of = main.tested.filter((t) => t.action === id); return [ACTIONS[id], drivers(of), euros(mean(of.map((t) => t.wealth)))]; }), true)}

By age, drawn worlds:

${table(['Action', ...ages.map(([name]) => name)], byAction.map((id) => [ACTIONS[id], ...ages.map(([, test]) => three(main.tested.filter((t) => t.action === id && test(people[t.who]))))]))}

## Care for a parent

Helping a parent every week, or paying for daily help, tried in 2026 by ${main.care.people} people whose parent already needs help every day: the ${people.length} people, taken again and again with other luck until enough of them have one. Over 100 lives, against the same lives in which nothing is chosen for this parent.

${table(['Choice', 'Possible for', ...heads, 'What moves, drawn worlds', 'Savings and home'], CARE.map((id) => {
    const of = results.map((r) => r.care.tested.filter((t) => t.action === id));
    return [ACTIONS[id], n0(of[0].length), ...of.map(three), drivers(of[0]), euros(mean(of[0].map((t) => t.wealth)))];
  }), true)}

## Typical people

Of 100 lives: how many reach 2040, and what is left each month then (one in ten has less than the first amount, half less than the second, nine in ten less than the third).

${table(['', ...heads], TYPICAL.map(({ name }, i) => [name, ...results.map((r) => { const t = r.typical[i]; return `${n0(t.reached)}: ${t.left.map(euros).join(' / ')}`; })]))}

Their actions in drawn worlds (helped / little / hurt), where at least 5 lives in 100 change:

${table(['', 'Actions'], TYPICAL.map(({ name }, i) => [name, main.typical[i].actions.filter((t) => t.helped + t.hurt >= 5).map((t) => `${ACTIONS[t.action]} ${three([t])}`).join('; ') || '–']), true)}

## What the results lean on

One number at a time at its low and its high value, all others in the middle, drawn worlds. The shares of the answers and all relative risks are left out, and so are the numbers of illness, dying, separating and children: tried one by one on 1 January 2027, none of these last moved the share short of money by more than 0.8 points or the savings by more than €500. These are the numbers worth checking first. Fewer lives are played here than above, so only the differences count.

Short of money in 2040 (${pct1(lean.base.short)} with every number in the middle of its range):

${table(['Number', 'Low value', 'High value'], top('short').map((l) => [label(l.id), ...l.short.map(pct1)]))}

Middle savings in 2040 (${euros(lean.base.saved)}):

${table(['Number', 'Low value', 'High value'], top('saved').map((l) => [label(l.id), ...l.saved.map(euros)]))}
`;
}

/* ---------- one process for each set of worlds, two for the ranges, one for what only release 6 has ---------- */

const self = fileURLToPath(import.meta.url);
const part = process.argv[2];
if (part) {
  const result = part.startsWith('leans') ? leansOf(+part.slice(5)) : part === 'release6' ? release6() : part === 'speed' ? speedOf(context(MAIN)) : resultOf(part as WorldId);
  // The whole should stay under four minutes: this tells which part takes them.
  console.log(`${part}: ${Math.round(process.cpuUsage().user / 1e6)} seconds of work`);
  process.send!(result, () => process.exit(0));
} else {
  const began = Date.now();
  const ask = <T,>(arg: string) => new Promise<T>((done, fail) => {
    const child = fork(self, [arg]);
    child.once('message', (m) => done(m as T));
    child.once('exit', (code) => code && fail(new Error(`${arg} stopped with code ${code}`)));
  });
  const ranges = Array.from({ length: LEAN_PARTS }, (_, k) => ask<ReturnType<typeof leansOf>>(`leans${k}`));
  void Promise.all([Promise.all(IDS.map((id) => ask<Result>(id))), Promise.all(ranges), ask<Omit<Only6, 'speed'>>('release6')]).then(async ([results, parts, six]) => {
    const lean = { base: parts[0].base, leans: parts.flatMap((p) => p.leans) };
    // Time is taken last, when nothing else of this report runs.
    const only = { ...six, speed: await ask<Speed[]>('speed') };
    const old = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
    const text = write(results, lean, only, old);
    writeFileSync(FILE, text);
    console.log(`${FILE} written in ${Math.round((Date.now() - began) / 1000)} seconds, up to ${LAST_YEAR}`);
    console.log(listOf(toCopy(text)));
  });
}
