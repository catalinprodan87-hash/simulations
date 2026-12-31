/*
 * What someone's answers and circumstances make of a published chance: the factor of factors.ts. Education is the hub: given education
 * (and gender or age, where the shares say so) the other factors are independent. Then
 *   factor = E[product of the relative risks | what is known] / E[product of the relative risks],
 * both over education and over every factor that is not known. So whoever told nothing has exactly 1, and over everybody of an age and
 * gender the average is 1, whatever part of them answered. An answer also says something about an education that is not known (Bayes):
 * without that the average would not come back.
 */
import { CHANCES, EDUCATIONS, FACTORS, GROUPS, WORKING, oddsEnds, oddsId, shareId, type Chance, type Factor, type Given, type LevelOf, type OddsId, type ShareId } from './factors';
import type { LifeNumberId } from './numbers';
import type { Gender, LifeNumbers } from './types';

export type Levels = { [F in Factor]?: LevelOf<F> };
/** `age`: today's, of the person the chance is about. `gender`: left out where it is not known, as for 'other': the average of women and men. */
export type Known = Levels & { age: number; gender?: Gender };

const AGE_GROUPS = GROUPS.age;
const bandOf = (age: number) => (age < 35 ? 0 : age < 55 ? 1 : 2);
const GENDERS = ['woman', 'man', 'other'] as const;

/** One factor of one chance: `risks` by level, and by education the share of each level and the average risk of those who did not say. */
type Part = { factor: Factor; levels: readonly string[]; risks: number[]; shares: number[][]; average: number[] };
/** `most`: the largest factor anyone can have. `people`: every kind of person, made only where a chance would pass its limit. */
type Table = { education: number[]; parts: Part[]; average: number; most: number; neutral: boolean; kept: number[]; people?: Kind[] };
/** A combination of levels: how common it is, and its factor. */
type Kind = { levels: number[]; share: number; factor: number };

/** So that an answer that nobody gives, by the numbers, still leaves something to divide by. */
const HARDLY = 1e-12;

const groupsOf = (given: Given, band: number, gender: Gender, e: number): string[] => {
  const education = GROUPS.education[e];
  if (given === 'none') return [''];
  if (given === 'age') return [AGE_GROUPS[band]];
  if (given === 'education') return [education];
  return gender === 'other' ? [`.woman${education}`, `.man${education}`] : [`.${gender}${education}`];
};

/** The ids of a relative risk: one, or for a factor given by gender that of the person's own, and both where the average of the two counts. */
const oddsIds = (chance: Chance, factor: Factor, level: string, gender: Gender): OddsId[] =>
  oddsEnds(chance, factor).filter((end) => end === '' || gender === 'other' || end === `.${gender}`).map((end) => oddsId(chance, factor, level, end));

/** Whose education the rate of a chance is about. */
const educationGroups = (chance: Chance, band: number): string[] => {
  const of = CHANCES[chance];
  return [`${AGE_GROUPS[band]}${'among' in of ? WORKING : ''}`];
};

/** The share of each level in a group, adding up to 1: the first level is what the others leave. */
function sharesOf(numbers: LifeNumbers, factor: Factor, groups: string[]): number[] {
  const others = FACTORS[factor].levels.slice(1).map((l) => groups.reduce((sum, g) => sum + (numbers[shareId(factor, l, g)]?.mid ?? 0), 0) / groups.length / 100);
  const all = [Math.max(0, 1 - others.reduce((a, b) => a + b, 0)), ...others];
  const total = all.reduce((a, b) => a + b, 0);
  return all.map((v) => v / total);
}

function tableOf(numbers: LifeNumbers, chance: Chance, band: number, gender: Gender): Table {
  const risksOf = (factor: Factor) =>
    FACTORS[factor].levels.map((l, k) => {
      const ids = k === 0 ? [] : oddsIds(chance, factor, l, gender);
      return ids.length === 0 ? 1 : ids.reduce((sum, id) => sum + (numbers[id]?.mid ?? 1), 0) / ids.length;
    });
  const all = CHANCES[chance].factors.map((factor) => ({ factor, risks: risksOf(factor) }));
  if (all.every(({ risks }) => risks.every((r) => r === 1))) return NEUTRAL;
  const parts = all.map(({ factor, risks }): Part => {
    const { levels, given } = FACTORS[factor];
    const shares = EDUCATIONS.map((_, e) => (factor === 'education' ? EDUCATIONS.map((__, l) => +(l === e)) : sharesOf(numbers, factor, groupsOf(given, band, gender, e))));
    return { factor, levels, risks, shares, average: shares.map((of) => of.reduce((sum, v, l) => sum + v * risks[l], 0)) };
  });
  const education = sharesOf(numbers, 'education', educationGroups(chance, band));
  const average = education.reduce((sum, share, e) => sum + share * parts.reduce((product, p) => product * p.average[e], 1), 0);
  if (average <= 0) return NEUTRAL;
  return { education, parts, average, most: parts.reduce((product, p) => product * Math.max(...p.risks), 1) / average, neutral: false, kept: [1] };
}
/** Where nothing makes a difference. */
const NEUTRAL: Table = { education: [], parts: [], average: 1, most: 1, neutral: true, kept: [] };

/** For each set of numbers a table for every chance, age band and gender, made once: 100 lives ask for a factor in every year. */
type Tables = Partial<Record<Chance, Table[]>>;
const tables = new WeakMap<LifeNumbers, Tables>();
/** Those asked for last: nearly always the same again. */
let last: { numbers: LifeNumbers; of: Tables } | undefined;
function tableFor(numbers: LifeNumbers, chance: Chance, known: Known): Table {
  if (last?.numbers !== numbers) {
    const of = tables.get(numbers) ?? {};
    tables.set(numbers, of);
    last = { numbers, of };
  }
  const of = (last.of[chance] ??= []);
  const band = bandOf(known.age);
  const gender = known.gender ?? 'other';
  return (of[3 * band + GENDERS.indexOf(gender)] ??= tableOf(numbers, chance, band, gender));
}

/** E[product | known] / E[product]. `levels`: for each factor of the table the place of its level, or -1. */
function worked({ education, parts, average }: Table, levels: number[]): number {
  let [sum, weights] = [0, 0];
  education.forEach((share, e) => {
    let [weight, product] = [Math.max(HARDLY, share), 1];
    parts.forEach(({ risks, shares, average: usual }, k) => {
      const l = levels[k];
      if (l >= 0) weight *= Math.max(HARDLY, shares[e][l]);
      product *= l >= 0 ? risks[l] : usual[e];
    });
    sum += weight * product;
    weights += weight;
  });
  return sum / weights / average;
}

/**
 * How many times as likely `chance` is for someone of whom this is known as for everybody of their age and gender. Only the factors of
 * this chance count: an answer moves no chance that factors.ts does not list for it.
 */
export const factorOf = (numbers: LifeNumbers, chance: Chance, known: Known): number => factorIn(tableFor(numbers, chance, known), known);

function factorIn(table: Table, known: Known): number {
  if (table.neutral) return 1;
  let key = 0;
  for (let k = 0; k < table.parts.length; k++) {
    const { factor, levels } = table.parts[k];
    const level = known[factor];
    key = key * (levels.length + 1) + (level === undefined ? 0 : levels.indexOf(level) + 1);
  }
  return (table.kept[key] ??= worked(table, table.parts.map(({ factor, levels }) => levels.indexOf(known[factor] ?? ''))));
}

/** Every kind of person, those with the largest factor first. */
function peopleOf({ education, parts, average }: Table): Kind[] {
  const all = education.flatMap((of, e) =>
    parts.reduce<Kind[]>((kinds, { risks, shares }) => kinds.flatMap((k) => risks.map((risk, l) => ({ levels: [...k.levels, l], share: k.share * shares[e][l], factor: k.factor * risk }))), [{ levels: [], share: of, factor: 1 / average }]),
  );
  return all.filter((k) => k.share > 0).sort((a, b) => b.factor - a.factor);
}

/**
 * The chance of someone of whom this is known, where everybody of their age and gender has `usual` (0 to 1): `usual` times their factor.
 * No chance passes `limit`. Where that would cut something off, the surplus is shared over all others in proportion to their own
 * chance, so that over everybody it stays `usual`, whatever is known of them.
 */
export function chanceOf(numbers: LifeNumbers, chance: Chance, known: Known, usual: number, limit = 1): number {
  const table = tableFor(numbers, chance, known);
  if (usual >= limit) return limit;
  if (table.neutral || usual <= 0) return Math.max(0, usual);
  return usual * table.most <= limit ? usual * factorIn(table, known) : shared(table, known, usual, limit);
}

/** The surplus of those who would pass the limit, shared over the others. */
function shared(table: Table, known: Known, usual: number, limit: number): number {
  const people = (table.people ??= peopleOf(table));
  // From the largest factor down: those at the limit, until the next ones stay below it with all that is left to share.
  let [left, others, k] = [usual, people.reduce((sum, p) => sum + p.share * p.factor, 0), 0];
  while (k < people.length && left * people[k].factor > limit * others) {
    left -= limit * people[k].share;
    others -= people[k].share * people[k].factor;
    k++;
  }
  const scale = k < people.length ? left / others : 0;
  const levels = table.parts.map(({ factor, levels: all }) => all.indexOf(known[factor] ?? ''));
  let [sum, weights] = [0, 0];
  people.forEach((p, n) => {
    if (levels.some((l, f) => l >= 0 && l !== p.levels[f])) return;
    sum += p.share * (n < k ? limit : scale * p.factor);
    weights += p.share;
  });
  // By the numbers there is nobody like them: what their factor makes of it.
  return weights > 0 ? sum / weights : Math.min(limit, usual * factorIn(table, known));
}

export type FactorStep = { factor: Factor; level: string; times: number; ids: LifeNumberId[] };

/**
 * The same told one answer at a time, in the order of factors.ts: each step is what this answer adds to those before it, so the steps
 * multiplied are the whole difference. `of`: what the calculation makes of what is known. `ids`: the numbers behind the step.
 */
export function factorSteps(numbers: LifeNumbers, chance: Chance, known: Known, of: (known: Known) => number = (k) => factorOf(numbers, chance, k)): FactorStep[] {
  const { age, gender = 'other' } = known;
  const so: Known = { age, gender };
  let before = of(so);
  return CHANCES[chance].factors.flatMap((factor: Factor): FactorStep[] => {
    const level = known[factor];
    if (level === undefined) return [];
    Object.assign(so, { [factor]: level });
    const now = of(so);
    const times = before > 0 ? now / before : 1;
    before = now;
    const e = known.education === undefined ? [0, 1, 2] : [EDUCATIONS.indexOf(known.education)];
    const { levels, given } = FACTORS[factor];
    const groups = new Set(e.flatMap((x) => (factor === 'education' ? educationGroups(chance, bandOf(age)) : groupsOf(given, bandOf(age), gender, x))));
    const others = levels.slice(1);
    return [{ factor, level, times, ids: [...others.flatMap((l) => oddsIds(chance, factor, l, gender)), ...others.flatMap((l) => [...groups].map((g): ShareId => shareId(factor, l, g)))] }];
  });
}
