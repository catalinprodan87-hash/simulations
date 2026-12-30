/*
 * The balance report of Your 2040: docs/mankind-2040/life-balance.md.
 *   npm run life:report      (one to two minutes)
 * It plays a fixed set of people through the three futures and writes down what happens to them, next to the numbers put in and to
 * figures known from outside. No share has a target: a person reads the tables and looks for the cause of what seems wrong.
 * What that person found, and the list of what the model leaves out, stand between marks in the file; the script keeps them.
 */
import { fork } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FUTURE_IDS, LAST_YEAR, YEARS, type FutureId } from '../src/data/schema';
import { LIFE_NUMBERS, LIFE_NUMBER_IDS, PLACE_IDS, PLACE_NAMES, SECTOR_PEOPLE, isMove, type ActionId, type LifeNumberId, type PlaceId } from '../src/life/numbers';
import { newRun } from '../src/life/engine/state';
import { start, viewOf } from '../src/life/engine/view';
import { MATTERS, type Character, type LifeContext, type LifeView, type Matter } from '../src/life/types';
import { usualPrice } from '../src/life/homes';
import { MATTER_LABELS } from '../src/life/meters';
import { TYPICAL, cityPeople } from './life-people';
import { AGES, RATES, context, emptyDeaths, emptyRates, liveAll, illRatio, testActions, type AgeId, type Deaths, type Lived, type Rate, type RateId, type Tested } from './life-measure';

const FILE = 'docs/mankind-2040/life-balance.md';
/** The parts written by a person, with the mark before and after each. */
const FINDINGS = ['<!-- findings: written by a person, kept by the script -->', '<!-- end of findings -->'] as const;
const LEFT_OUT = ['<!-- left out: written by a person, kept by the script -->', '<!-- end of left out -->'] as const;
const keptFrom = (old: string, [from, to]: readonly [string, string]) => `${from}\n${old.includes(from) && old.includes(to) ? old.slice(old.indexOf(from) + from.length, old.indexOf(to)).trim() : 'Not written yet.'}\n${to}`;
/** Lives per person for what simply happens; actions are always tried over 100. */
const LIVES = 30;
const END = YEARS.length - 1;

const share = <T,>(list: readonly T[], test: (x: T) => boolean) => (list.length === 0 ? NaN : (100 * list.filter(test).length) / list.length);
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const at = (list: readonly number[], p: number) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(p * list.length))] ?? NaN;
const middle = (list: readonly number[]) => at(list, 0.5);

const works = (v: LifeView) => v.work.status === 'working';
const owns = (v: LifeView) => v.home.tenure === 'own' || v.home.tenure === 'loan';
const inShort = (v: LifeView) => v.money.left < 0;
/** Looking for work in Bucharest: people abroad or too ill to work are not in the city's figure. */
const looking = (v: LifeView) => v.work.status === 'out' && v.work.chance !== 0;

/* ---------- what one future gives: worked out in a process of its own ---------- */

type Group = { name: string; start: number; end: number; startCount: number; endCount: number };
type Result = {
  future: FutureId;
  rates: Record<RateId, Rate>;
  groups: Group[];
  facts: Record<string, number>;
  tested: Tested[];
  deaths: Deaths;
  pensions: Pensions;
  /** In the managed future only: everyone put in each neighbourhood in turn. */
  places?: Record<PlaceId, { now: AtPlace; then: AtPlace }>;
  typical: { left: number[]; saved: number[]; reached: number; actions: Tested[] }[];
};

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
  ['With parents', (v) => !v.abroad && v.home.tenure === 'parents'],
  ['Alone with children', (v) => !v.household.partner && v.household.children.length > 0],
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
    ill55: ill(55, 65), ill65: ill(65, 75), ill75: ill(75, 85), ill85: ill(85, 200),
    paired35: paired(35, 45), paired45: paired(45, 65), paired65: paired(65, 200),
    ownStart: share(first, owns), ownEnd: share(last.filter((v) => !v.abroad), owns), buys: share(tenants, ([, b]) => !b.abroad && owns(b)),
    couldBuy: share(lived.flatMap((l) => l.views.slice(0, -1).map((v, i) => [v, l.couldBuy[i]] as const)).filter(([v]) => !v.abroad && !owns(v)), ([, could]) => could),
    loanMean: mean(lived.flatMap((l) => l.loans)), loanMiddle: middle(lived.flatMap((l) => l.loans)),
    stillWithParents: share(parents, (l) => l.views[END].home.tenure === 'parents' && !l.views[END].abroad),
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

function resultOf(future: FutureId): Result {
  const ctx = context(future);
  const { people } = cityPeople(ctx.numbers);
  const rates = emptyRates();
  const deaths = emptyDeaths();
  const lived = liveAll(people, ctx, LIVES, rates, deaths);
  const [first, last] = [0, END].map((i) => lived.filter((l) => l.views[i]).map((l) => l.views[i]));
  return {
    future, rates, deaths, facts: factsOf(lived, ctx), pensions: pensionsOf(lived),
    ...(future === 'managed' ? { places: placesOf(people, ctx) } : {}),
    groups: GROUPS.map(([name, test]) => {
      const [a, b] = [first.filter(test), last.filter(test)];
      return { name, start: share(a, inShort), end: share(b, inShort), startCount: a.length / LIVES, endCount: b.length / LIVES };
    }),
    // Coming back is only possible for someone abroad: tried in 2029 by those who left in 2026.
    tested: [...testActions(people, ctx), ...testActions(people, ctx, ['back'], { 2026: 'abroad' }, 2029)],
    typical: TYPICAL.map(({ character }) => {
      const reach = liveAll([character], ctx, 200).filter((l) => l.views[END]).map((l) => l.views[END].money);
      const of = (list: number[]) => [0.1, 0.5, 0.9].map((p) => at(list, p));
      return { left: of(reach.map((m) => m.left)), saved: of(reach.map((m) => m.savings)), reached: reach.length / 2, actions: testActions([character], ctx) };
    }),
  };
}

type Lean = { id: LifeNumberId; short: [number, number]; saved: [number, number] };
/** The managed future again, with one number at a time at its low and its high value: which numbers do the results lean on? */
function leansOf(): { base: { short: number; saved: number }; leans: Lean[] } {
  const ctx = context('managed');
  const { people } = cityPeople(ctx.numbers);
  const outcome = (numbers: LifeContext['numbers']) => {
    const last = liveAll(people, { ...ctx, numbers }, 4).flatMap((l) => (l.views[END] ? [l.views[END]] : []));
    return { short: share(last, inShort), saved: middle(last.map((v) => v.money.savings)) };
  };
  const base = outcome(ctx.numbers);
  // Left out: numbers that money does not depend on, and those of actions nobody takes unasked.
  const money = (id: LifeNumberId) => !/^(commute|illness\.now|little|family|friends|learning|safety|level|time|illness\.air|act\.(?!course|raise|abroad|back))/.test(id);
  const leans = LIFE_NUMBER_IDS.filter(money).flatMap((id): Lean[] => {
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

const NAMES: Record<FutureId, string> = { 'ai-boom': 'AI boom', fractured: 'Fractured', managed: 'Managed' };
const ACTIONS: Record<ActionId, string> = {
  course: 'Evening course', switch: 'Safer kind of work', raise: 'Better-paid job', fourday: 'Four-day week', remote: 'Work from home', buy: 'Buy a flat', sell: 'Sell and rent',
  smaller: 'Cheaper flat', moveOut: "Move out of the parents' home", insulate: 'Insulate the flat', child: 'Try for a child', together: 'Evening for family', club: 'Club', sport: 'Exercise', check: 'Health check',
  save: 'Budget', side: 'Side business', hobby: 'Hobby course', abroad: 'Move abroad', back: 'Come back', care: 'Help a parent', payCare: "Pay for a parent's help",
  'move-aviatiei': 'Move to Aviației', 'move-obor': 'Move to Obor', 'move-titan': 'Move to Titan', 'move-berceni': 'Move to Berceni', 'move-rahova': 'Move to Rahova', 'move-drumul-taberei': 'Move to Drumul Taberei',
};
const n0 = (v: number) => (Number.isFinite(v) ? Math.round(v).toLocaleString('en-US') : '–');
const n1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : '–');
const pct = (v: number) => (Number.isFinite(v) ? `${n0(v)}%` : '–');
const pct1 = (v: number) => (Number.isFinite(v) ? `${v.toFixed(1)}%` : '–');
const euros = (v: number) => `${v <= -5 ? '-' : ''}€${n0(Math.abs(Math.round(v / (Math.abs(v) >= 1000 ? 100 : 10)) * (Math.abs(v) >= 1000 ? 100 : 10)))}`;
/** Columns after the first hold numbers, unless `text` says they hold words. */
const table = (head: string[], rows: string[][], text = false) => [head, head.map((_, i) => (i === 0 || text ? '---' : '---:')), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');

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

function write(results: Result[], lean: ReturnType<typeof leansOf>, old: string): string {
  const ctx = context('managed');
  const { people, leftOut } = cityPeople(ctx.numbers);
  const f = (key: string, show: (v: number) => string) => results.map((r) => show(r.facts[key]));
  const sum = (id: RateId) => results.reduce((a, r) => ({ cases: a.cases + r.rates[id].cases, expected: a.expected + r.rates[id].expected, hits: a.hits + r.rates[id].hits }), { cases: 0, expected: 0, hits: 0 });
  const some = (test: (c: Character) => boolean) => pct(share(people, test));
  const heads = results.map((r) => NAMES[r.future]);
  const byAction = [...new Set(results.flatMap((r) => r.tested.map((t) => t.action)))];
  const managed = results.find((r) => r.future === 'managed')!;
  const ages: [string, (c: Character) => boolean][] = [['18 to 39', (c) => c.age < 40], ['40 to 64', (c) => c.age >= 40 && c.age < 65], ['65 and over', (c) => c.age >= 65]];
  const top = (key: 'short' | 'saved') => [...lean.leans].sort((a, b) => Math.abs(b[key][1] - b[key][0]) - Math.abs(a[key][1] - a[key][0])).slice(0, 8);
  const places = managed.places!;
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

${people.length} people who together resemble the adults of Bucharest and Ilfov aged 18 to 90, ${LIVES} lives each in every future, making ordinary decisions as often as people do; and ${TYPICAL.length} typical people. The same people and the same luck come back in every run.

${table(['Trait', 'Share', 'After'], [
    ['Women', some((c) => c.gender === 'woman'), 'Eurostat, 1 January 2025'],
    [`Neighbourhood: ${placeHeads.join(' / ')}`, PLACE_IDS.map((p) => some((c) => c.place === p)).join(' / '), `the six sectors, census 2021: ${PLACE_IDS.map((p) => pct((100 * SECTOR_PEOPLE[p]) / PLACE_IDS.reduce((a, q) => a + SECTOR_PEOPLE[q], 0))).join(' / ')}`],
    ['18 to 29 / 30 to 44 / 45 to 59 / 60 and over', [[0, 30], [30, 45], [45, 60], [60, 200]].map(([a, b]) => some((c) => c.age >= a && c.age < b)).join(' / '), 'Eurostat, 1 January 2025'],
    ['With a job / looking / studying / retired', [some((c) => !['looking', 'student', 'retired'].includes(c.work)), some((c) => c.work === 'looking'), some((c) => c.work === 'student'), some((c) => c.work === 'retired')].join(' / '), 'Eurostat labour survey, 2025'],
    ['Living with a partner', some((c) => c.partner), 'Census 2021'],
    ['Own / pay a loan / rent / with parents', (['own', 'loan', 'rent', 'parents'] as const).map((h) => some((c) => c.home === h)).join(' / '), 'Census 2021; loans are an own estimate'],
    ['Couples with a child under 19', pct(share(people.filter((c) => c.partner), (c) => c.children.length > 0)), 'own estimate; census 42% with one under 25'],
    ['Women of 30 to 49 without a partner who live with a child under 19', pct(share(people.filter((c) => c.gender === 'woman' && !c.partner && c.age >= 30 && c.age < 50), (c) => c.children.length > 0)), 'census 27 to 45%, by age, children of any age'],
    ['Average pay of those who work', euros(results[0].facts.pay2026), 'the app\'s pay numbers; INS has €1,398'],
    ['Savings: middle / average', `${euros(results[0].facts.savedStart)} / ${euros(results[0].facts.savedMeanStart)}`, 'survey of 2026, whole country'],
  ], true)}

Left out: about ${n0(100 * leftOut)}% of adults, aged 25 to 54, who neither work, look for work, study nor are retired. The questions of the app have no answer for them. ${some((c) => c.ill === true)} start with a long-lasting illness, by age and sex as the model reckons it for Romania's cities. Nobody told what they pay for their home, so the usual rent and loan of their neighbourhood count. Pay does not differ by neighbourhood. The typical people all live in Titan.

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
    ['Move abroad a year, not retired', ...f('leaveWorking', pct1), '1.5% under 40, 0.8% at 40 to 59'],
    ['Move abroad a year, retired', ...f('leaveRetired', pct1), 'about 0.2%'],
    ['Saved in the first year, middle worker, of income', ...f('savingWorker', pct), '9% not spent (Romania 2020), money later spent on cars and repairs in it'],
    ['Saved in the first year, all together, of income', ...f('savingAll', pct), '4.3% put into savings of all kinds, after new loans (Romania, 2019 to 2025)'],
  ])}

## Deaths of ill and other people

All three futures together, a year. "Published" is the rate of the same people and years, which holds ill and others together; the model splits it with \`death.illUnder65\` (${ctx.numbers['death.illUnder65'].mid} times) and \`death.ill65plus\` (${ctx.numbers['death.ill65plus'].mid} times).

${table(['Age', 'Ill: died per 1,000', 'Not ill: died per 1,000', 'All', 'Published for the same years', 'Ill against not ill of the same age and sex', 'Years counted, ill / not ill'], AGES.map((a) => {
    const [ill, well, all] = [deathsOf('ill', [a]), deathsOf('well', [a]), deathsOf(null, [a])];
    return [AGE_NAMES[a], per1000(ill, 'hits'), per1000(well, 'hits'), per1000(all, 'hits'), per1000(all, 'expected'), `${times(a)} times`, `${n0(ill.cases)} / ${n0(well.cases)}`];
  }))}

All ages: ${per1000(deathsOf(null, AGES), 'hits')} died per 1,000 a year, against ${per1000(deathsOf(null, AGES), 'expected')} published for the same years.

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

The same ${people.length} people, all of them put in one neighbourhood after another, with the same luck: what differs comes from the neighbourhood alone. Owners have the flat and the loan of that place whether or not a bank would lend it to them. Managed future; 2040 from ${PLACE_LIVES} lives each, without those abroad then.

**2026**

${table(['', ...placeHeads], placeRows('now'))}

**2040**

${table(['', ...placeHeads], placeRows('then'))}

## Moving to another neighbourhood

Managed future, tried in 2026 as above. Each cell: helped / little / hurt of 100 lives, and in brackets for how many of the people the move is possible.

By where they start:

${table(['Move', ...placeHeads.map((p) => `From ${p}`)], moves.map((id) => [ACTIONS[id], ...PLACE_IDS.map((from) => (from === movedTo(id) ? '·' : counted(managed.tested.filter((t) => t.action === id && people[t.who].place === from), people.filter((c) => c.place === from && c.home !== 'parents').length)))]))}

By renting or owning (nobody who lives with their parents can move):

${table(['Move', ...TENURES.map(([name]) => name)], moves.map((id) => [ACTIONS[id], ...TENURES.map(([, home]) => counted(managed.tested.filter((t) => t.action === id && people[t.who].home === home), people.filter((c) => c.home === home && c.place !== movedTo(id)).length))]))}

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

${table(['', '2026', ...heads.map((h) => `${h}, 2040`)], managed.groups.map((g, i) => [g.name, g.startCount > 0 ? `${pct(g.start)} (${n0(g.startCount)})` : '–', ...results.map((r) => (r.groups[i].endCount >= 1 ? `${pct(r.groups[i].end)} (${n0(r.groups[i].endCount)})` : '–'))]))}

Live on less than the basic costs in 2040: ${results.map((r) => `${NAMES[r.future]} ${pct(r.facts.lessThanBasic)}`).join(', ')}. In at least one year: ${results.map((r) => pct(r.facts.everLess)).join(', ')}.

## Actions

Each action is tried in 2026 by everyone for whom it is possible, over 100 lives, with and without it and with the same luck. "Helped / little / hurt" counts the three things each person picked, as the app shows it. Every pick of three things is equally common. Coming back is tried in 2029 by those who moved abroad in 2026.

${table(['Action', 'People', ...heads, 'More lives helped than hurt for'], byAction.map((id) => {
    const of = results.map((r) => r.tested.filter((t) => t.action === id));
    return [ACTIONS[id], n0(of[2].length), ...of.map(three), pct(share(of.flat(), (t) => t.helped > t.hurt))];
  }))}

For how many of the ${people.length} people does the best action help more lives than it hurts, managed future: ${[1, 5, 10, 20].map((gap) => `by at least ${gap} in 100 for ${pct(share(people.map((_, who) => Math.max(...managed.tested.filter((t) => t.who === who && t.action !== 'back').map((t) => t.helped - t.hurt))), (best) => best >= gap))}`).join(', ')}.

What drives it, in the managed future: of 100 lives, how many come closer (+) to each of the nine things and how many end further away (-), whoever picked it. Savings and home: average difference in 2040 in savings and what the home is worth together, less what is owed on it.

${table(['Action', 'What moves', 'Savings and home'], byAction.map((id) => { const of = managed.tested.filter((t) => t.action === id); return [ACTIONS[id], drivers(of), euros(mean(of.map((t) => t.wealth)))]; }), true)}

By age, managed future:

${table(['Action', ...ages.map(([name]) => name)], byAction.map((id) => [ACTIONS[id], ...ages.map(([, test]) => three(managed.tested.filter((t) => t.action === id && test(people[t.who]))))]))}

## Typical people

Of 100 lives: how many reach 2040, and what is left each month then (one in ten has less than the first amount, half less than the second, nine in ten less than the third).

${table(['', ...heads], TYPICAL.map(({ name }, i) => [name, ...results.map((r) => { const t = r.typical[i]; return `${n0(t.reached)}: ${t.left.map(euros).join(' / ')}`; })]))}

Their actions in the managed future (helped / little / hurt), where at least 5 lives in 100 change:

${table(['', 'Actions'], TYPICAL.map(({ name }, i) => [name, managed.typical[i].actions.filter((t) => t.helped + t.hurt >= 5).map((t) => `${ACTIONS[t.action]} ${three([t])}`).join('; ') || '–']), true)}

## What the results lean on

One number at a time at its low and its high value, all others in the middle, managed future. These are the numbers worth checking first. Fewer lives are played here than above, so only the differences count.

Short of money in 2040 (${pct1(lean.base.short)} with every number in the middle of its range):

${table(['Number', 'Low value', 'High value'], top('short').map((l) => [label(l.id), ...l.short.map(pct1)]))}

Middle savings in 2040 (${euros(lean.base.saved)}):

${table(['Number', 'Low value', 'High value'], top('saved').map((l) => [label(l.id), ...l.saved.map(euros)]))}
`;
}

/* ---------- one process for each future, and one for the ranges ---------- */

const self = fileURLToPath(import.meta.url);
const part = process.argv[2];
if (part) {
  process.send!(part === 'leans' ? leansOf() : resultOf(part as FutureId), () => process.exit(0));
} else {
  const began = Date.now();
  const ask = <T,>(arg: string) => new Promise<T>((done, fail) => {
    const child = fork(self, [arg]);
    child.once('message', (m) => done(m as T));
    child.once('exit', (code) => code && fail(new Error(`${arg} stopped with code ${code}`)));
  });
  void Promise.all([...FUTURE_IDS.map((id) => ask<Result>(id)), ask<ReturnType<typeof leansOf>>('leans')] as const).then((all) => {
    const lean = all.at(-1) as ReturnType<typeof leansOf>;
    const old = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
    writeFileSync(FILE, write(all.slice(0, -1) as Result[], lean, old));
    console.log(`${FILE} written in ${Math.round((Date.now() - began) / 1000)} seconds, up to ${LAST_YEAR}`);
  });
}
