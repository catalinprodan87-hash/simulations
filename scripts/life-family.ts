/*
 * What the balance report counts about the people close to the reader: their children from 19 on, their parents, their partner's
 * illness, and maintenance. Nothing here judges a result: it only counts, beside the chance the numbers gave beforehand.
 */
import { deathChance, helpShare, needChance, parentRisks, partnerIllnessChance, separationChance } from '../src/life/engine/chances';
import { careHours, moneyOf, partnerIncome } from '../src/life/engine/money';
import { CHILD_GROWN, LAST, PARENTS, newRun, ownAbroad, type Grown, type Run, type State } from '../src/life/engine/state';
import { start } from '../src/life/engine/view';
import type { Character, LifeContext } from '../src/life/types';
import type { Cell, Rate } from './life-measure';

export const FAMILY_RATES = [
  'study', 'leave19', 'leave25', 'leave30', 'abroad19', 'abroad30', 'partnerIll', 'partnerStops', 'partnerDies', 'needStarts', 'parentDies', 'careGiven', 'careStops', 'maintenance',
] as const;
export type FamilyRateId = (typeof FAMILY_RATES)[number];

/** Years of children of one age: what they did, and where they lived. */
export type ChildYears = { all: number; student: number; working: number; out: number; home: number; own: number; abroad: number };
const noYears = (): ChildYears => ({ all: 0, student: 0, working: 0, out: 0, home: 0, own: 0, abroad: 0 });
/** The years of several ages, and of several futures, together. */
export function childYears(all: readonly Family[], from: number, to: number): ChildYears {
  const sum = noYears();
  for (const f of all) for (const [age, c] of Object.entries(f.children)) if (+age >= from && +age <= to) for (const k of Object.keys(sum) as (keyof ChildYears)[]) sum[k] += c[k];
  return sum;
}

export const PARENT_AGES = ['under 65', '65 to 74', '75 to 84', '85 and over'] as const;
export type ParentAge = (typeof PARENT_AGES)[number];
export const parentAge = (age: number): ParentAge => (age < 65 ? 'under 65' : age < 75 ? '65 to 74' : age < 85 ? '75 to 84' : '85 and over');
/** Years of parents of this age: how many needed help every day, how many the numbers say, and who gave it. */
export type ParentYears = { all: number; needs: number; expected: number; you: number; paid: number };

export const PARTNER_BANDS = ['under 45', '45 to 64', '65 and over'] as const;
export type PartnerBand = (typeof PARTNER_BANDS)[number];
const partnerBand = (age: number): PartnerBand => (age < 45 ? 'under 45' : age < 65 ? '45 to 64' : '65 and over');

export type Family = {
  rates: Record<FamilyRateId, Rate>;
  /** By year of age. */
  children: Record<string, ChildYears>;
  parents: Record<ParentAge, ParentYears>;
  parentDeaths: Record<ParentAge, Rate>;
  /** Deaths of parents who needed daily help (`ill`) and of the others (`well`), by sex and year of age. */
  parentCells: Record<string, Cell>;
  partnerDeaths: Record<PartnerBand, Rate>;
  /** Years with a partner by the reader's gender: deaths, the chance put in (women and men together), and the one of the other gender alone. */
  partnerOf: Record<'woman' | 'man', { cases: number; hits: number; both: number; other: number }>;
  /** Partners of 2026 who are still there in 2040, by their age then, and those with a long illness. */
  partnersAtEnd: Record<PartnerBand, { all: number; ill: number }>;
  /** Years lived by people of 45 to 64 who live here, those with a living parent, and those who help one every week. */
  middleAged: { all: number; parent: number; needs: number; cares: number };
  /** Years lived without a partner and with a child under 18, those with maintenance, and what it was a month, added up. */
  lone: { all: number; paid: number; sum: number };
  /** The same for those who separated during the life. */
  parted: { all: number; paid: number };
  /** Hours a week of those who help, added up, by whether they have a job. */
  hours: { job: number; jobCases: number; noJob: number; noJobCases: number };
  /** What one child adds to the costs a month, by age, in lives with one child in all: money at home, and money for a student elsewhere. */
  childCosts: Record<string, { cases: number; sum: number }>;
  /** Lives, and those in which care ended a job, a parent needed help every day at some time, and the reader helped. */
  lives: { all: number; needed: number; helped: number; jobEnded: number };
};

const zero = (): Rate => ({ cases: 0, expected: 0, hits: 0 });
const each = <K extends string, V>(keys: readonly K[], value: () => V) => Object.fromEntries(keys.map((k) => [k, value()])) as Record<K, V>;
export const emptyFamily = (): Family => ({
  rates: each(FAMILY_RATES, zero),
  children: {},
  parents: each(PARENT_AGES, () => ({ all: 0, needs: 0, expected: 0, you: 0, paid: 0 })),
  parentDeaths: each(PARENT_AGES, zero),
  parentCells: {},
  partnerDeaths: each(PARTNER_BANDS, zero),
  partnerOf: each(['woman', 'man'], () => ({ cases: 0, hits: 0, both: 0, other: 0 })),
  partnersAtEnd: each(PARTNER_BANDS, () => ({ all: 0, ill: 0 })),
  middleAged: { all: 0, parent: 0, needs: 0, cares: 0 },
  lone: { all: 0, paid: 0, sum: 0 },
  parted: { all: 0, paid: 0 },
  hours: { job: 0, jobCases: 0, noJob: 0, noJobCases: 0 },
  childCosts: {},
  lives: { all: 0, needed: 0, helped: 0, jobEnded: 0 },
});

const add = (rate: Rate, expected: number, hit: boolean) => {
  rate.cases++;
  rate.expected += expected;
  if (hit) rate.hits++;
};

/** The ages for which the cost of an only child is shown. */
export const COST_AGES = ['15 to 18', '19 to 21', '22 to 24', '25 to 29'] as const;
const costAge = (age: number) => (age < 15 || age > 29 ? undefined : age < 19 ? '15 to 18' : age < 22 ? '19 to 21' : age < 25 ? '22 to 24' : '25 to 29');

/** One year of one life: `b` is a copy of the state before it, `s` the state after, `parted`: they have separated since 2026. Returns whether care ended a job. */
export function countFamily(f: Family, run: Run, b: State, s: State, parted: boolean): boolean {
  const { n } = run;
  const pct = (id: Parameters<Run['n']>[0]) => n(id) / 100;
  const now = new Map(s.grown.map((g) => [g.n, g]));

  /* What happened in this year. */
  for (const k of [...b.kids, ...b.away]) if (k.age === CHILD_GROWN - 1) add(f.rates.study, pct('grown.study'), now.get(k.n)?.does === 'student');
  for (const g of b.grown) {
    const a = now.get(g.n);
    // Moves of the whole household in the same year are left out: a child who goes along does not leave.
    if (!a || b.abroad !== s.abroad) continue;
    const there = g.lives === 'withYou' ? b.abroad : g.there;
    if (g.lives !== 'own') add(f.rates[g.age < 25 ? 'leave19' : g.age < 30 ? 'leave25' : 'leave30'], pct(g.age < 25 ? 'grown.leave19to24' : g.age < 30 ? 'grown.leave25to29' : 'grown.leave30plus'), a.lives === 'own');
    if (!there) add(f.rates[g.age < 30 ? 'abroad19' : 'abroad30'], pct(g.age < 30 ? 'grown.abroad' : g.age < 40 ? 'ordinary.abroadUnder40' : 'ordinary.abroadOver40'), ownAbroad(a));
  }
  if (b.partner) {
    const dies = deathChance(run, 'other', b.partnerAge);
    const died = !s.partner && !s.separated;
    add(f.rates.partnerDies, dies, died);
    add(f.partnerDeaths[partnerBand(b.partnerAge)], dies, died);
    const { gender } = run.c;
    if (gender !== 'other') {
      const of = f.partnerOf[gender];
      of.cases++;
      of.hits += +died;
      of.both += dies;
      of.other += deathChance(run, gender === 'woman' ? 'man' : 'woman', b.partnerAge);
    }
    const fell = s.partner && s.partnerIll && !b.partnerIll;
    if (!b.partnerIll) add(f.rates.partnerIll, partnerIllnessChance(run, b) * (1 - dies) * (1 - separationChance(run, b)), fell);
    if (fell && !s.partnerRetired && !s.partnerOut && s.partnerPay > 0) add(f.rates.partnerStops, pct('illness.stopWork'), s.partnerStopped);
    const shared = b.kids.filter((k) => k.ours && k.age < 18);
    if (s.separated && shared.length > 0 && partnerIncome(run, b) > 0) {
      const after = [...s.kids, ...s.away].find((k) => k.n === shared[0].n);
      if (after) add(f.rates.maintenance, pct('separation.pays'), after.ex > 0 || after.owed);
    }
  }
  let ended = false;
  for (const who of PARENTS) {
    const [p, q] = [b.parents[who], s.parents[who]];
    if (!p) continue;
    const g = who === 'mother' ? 'woman' : 'man';
    const risks = parentRisks(run, g, p.age);
    add(f.rates.parentDies, p.needs ? risks.needs : risks.others, !q);
    add(f.parentDeaths[parentAge(p.age)], risks.all, !q);
    const cell = (f.parentCells[`${g} ${p.age}`] ??= { age: p.age, ill: { cases: 0, hits: 0 }, well: { cases: 0, hits: 0 } })[p.needs ? 'ill' : 'well'];
    cell.cases++;
    if (!q) cell.hits++;
    if (!p.needs) add(f.rates.needStarts, needChance(run, g, p.age) * (1 - risks.others), q?.needs === true);
    if (!q) continue;
    if (q.decided && !p.decided) add(f.rates.careGiven, pct('help.given'), q.given === 'you');
    if (q.given !== 'you' || p.given === 'you' || b.status !== 'working' || b.abroad) continue;
    // A need that begins in this year: the care starts after the year's work, and nothing hides a job that it ends. One that was there
    // already in 2026: the care starts before the year's work, and new work may be found by its end, so the draw itself is read.
    if (!p.needs && (s.lostJob || s.stopped || s.status === 'retired')) continue;
    const stops = p.needs ? run.d(`${who}CareStopsWork`, b.i) < pct('act.care.stopsWork') : s.status === 'out';
    add(f.rates.careStops, pct('act.care.stopsWork'), stops);
    ended ||= stops;
  }
  if (s.alive) countState(f, run, s, parted);
  return ended;
}

/** How things stand at the start of a year. */
function countState(f: Family, run: Run, s: State, parted: boolean) {
  for (const g of s.grown) {
    // Only children who turned 19 during the life: those who were older in 2026 were asked about because they live at home.
    if (g.age - s.i >= CHILD_GROWN) continue;
    const c = (f.children[g.age] ??= noYears());
    c.all++;
    c[g.does]++;
    c[whereIs(g)]++;
  }
  if (s.i === LAST && s.partner && s.partnerFrom === 0) {
    const p = f.partnersAtEnd[partnerBand(s.partnerAge)];
    p.all++;
    if (s.partnerIll) p.ill++;
  }
  if (s.children === 1) {
    const [child] = [...s.kids, ...s.away, ...s.grown];
    const at = child && !s.abroad ? costAge(child.age) : undefined;
    if (at) {
      const m = moneyOf(run, s, s.i);
      const sum = (f.childCosts[at] ??= { cases: 0, sum: 0 });
      sum.cases++;
      sum.sum += m.children + m.study;
    }
  }
  let [living, needs, cares] = [false, false, false];
  for (const who of PARENTS) {
    const p = s.parents[who];
    if (!p) continue;
    living = true;
    needs ||= p.needs;
    cares ||= p.given === 'you';
    const c = f.parents[parentAge(p.age)];
    c.all++;
    c.expected += helpShare(run, p.age);
    if (!p.needs) continue;
    c.needs++;
    if (p.given === 'you') c.you++;
    if (p.given === 'paid') c.paid++;
  }
  if (cares) {
    const works = s.status === 'working';
    f.hours[works ? 'job' : 'noJob'] += careHours(run, works);
    f.hours[works ? 'jobCases' : 'noJobCases']++;
  }
  if (s.age >= 45 && s.age < 65 && !s.abroad) {
    f.middleAged.all++;
    if (living) f.middleAged.parent++;
    if (needs) f.middleAged.needs++;
    if (cares) f.middleAged.cares++;
  }
  if (!s.partner && s.kids.some((k) => k.age < 18)) {
    const { maintenance } = moneyOf(run, s, s.i);
    f.lone.all++;
    if (maintenance > 0) f.lone.paid++;
    f.lone.sum += maintenance;
    if (parted) {
      f.parted.all++;
      if (maintenance > 0) f.parted.paid++;
    }
  }
}

const whereIs = (g: Grown): 'home' | 'own' | 'abroad' => (ownAbroad(g) ? 'abroad' : g.lives === 'own' ? 'own' : 'home');

/** What a month looks like for one family at each step of one child's life, with every number in the middle of its range. */
export type FamilyMonth = { step: string; child: number; study: number; home: number; energy: number; out: number };
export function familyMonths(c: Character, ctx: LifeContext): FamilyMonth[] {
  const run = newRun({ ...c, children: [18] }, ctx, 'month', true);
  const at18 = start(run);
  const [kid] = at18.kids;
  const grown = (does: Grown['does'], change: Partial<Grown> = {}): State => ({
    ...at18, kids: [], grown: [{ ...kid, age: 19, lives: 'withYou', does, until: 23, studied: false, luck: 0.5, adds: ctx.numbers['grown.homeCost'].mid / 100, other: false, assumed: false, ...change }],
  });
  const steps: [string, State][] = [
    ['at 18, at school', at18],
    ['from 19, studies and lives at home', grown('student')],
    ['studies and has moved out', grown('student', { lives: 'own' })],
    ['studies abroad', grown('student', { lives: 'own', there: true })],
    ['works and lives at home', grown('working')],
    ['the same, for the one in ten who pay in most', grown('working', { adds: ctx.numbers['grown.homeCost'].low / 100 })],
    ['the same, for the one in ten who cost most', grown('working', { adds: ctx.numbers['grown.homeCost'].high / 100 })],
    ['neither studies nor works, at home', grown('out')],
    ['has a home of their own and does not study', grown('working', { lives: 'own' })],
  ];
  return steps.map(([step, s]) => {
    const m = moneyOf(run, s, 0);
    return { step, child: m.children, study: m.study, home: m.home, energy: m.energy, out: m.home + m.energy + m.living };
  });
}

/**
 * People whose parent already needs daily help in 2026, each with luck of their own: the same people as in the report, once for every round
 * in which it is so. A parent of 90 comes up more often than one of 60, as in life. Whole rounds only, or the first in the list would count more.
 */
export function peopleWhoseParentNeedsHelp(people: readonly Character[], ctx: LifeContext, count: number): { character: Character; seed: string }[] {
  const found: { character: Character; seed: string }[] = [];
  for (let round = 0; round < 500 && found.length < count; round++) {
    people.forEach((character, who) => {
      const seed = `care${round}-${who}`;
      if (!(character.parents?.mother || character.parents?.father)) return;
      const { parents } = start(newRun(character, ctx, seed, false));
      if (PARENTS.some((p) => parents[p]?.needs)) found.push({ character, seed });
    });
  }
  return found;
}
