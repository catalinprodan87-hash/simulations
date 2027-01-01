/*
 * What someone's answers and circumstances make of a published chance: the factor of factors.ts. Education is the hub: given education
 * (and gender or age, where the shares say so) the other factors are independent. Then
 *   factor = E[product of the relative risks | what is known] / E[product of the relative risks],
 * both over education and over every factor that is not known. So whoever told nothing has exactly 1, and over everybody of an age and
 * gender the average is 1, whatever part of them answered. An answer also says something about an education that is not known (Bayes):
 * without that the average would not come back.
 */
import { CHANCES, EDUCATIONS, FACTORS, GROUPS, WORKING, oddsEnds, oddsId, shareId, type Chance, type Factor, type Given, type LevelOf, type OddsId, type ShareId } from './factors';
import type { Education } from './factors';
import type { LifeNumberId } from './numbers';
import type { Gender, LifeNumbers } from './types';

export type Levels = { [F in Factor]?: LevelOf<F> };
/** `age`: today's, of the person the chance is about. `gender`: left out where it is not known, as for 'other': the average of women and men. */
/**
 * `atLeast`: whole years in the job (for losing it) or together (for separating) that are certain where nobody told how many there are:
 * those lived in the game. Which level it is then is not known, only which ones it can no longer be.
 * `ofTwo`: the schooling is that of two parents, of whom the higher one counts (going on to study). `true` where both told theirs or
 * neither did: "education" is then the higher one. A level: that of the one parent who told, while the other's is not known.
 */
export type Known = Levels & { age: number; gender?: Gender; atLeast?: number; ofTwo?: true | Education };

const AGE_GROUPS = GROUPS.age;
const bandOf = (age: number) => (age < 35 ? 0 : age < 55 ? 1 : 2);
const GENDERS = ['woman', 'man', 'other'] as const;

/** One factor of one chance: `risks` by level, and by education the share of each level and the average risk of those who did not say. */
type Part = { factor: Factor; levels: readonly string[]; risks: number[]; shares: number[][]; average: number[]; /** From how many years on only the highest level is left; 0 where levels are not years. */ years: number };

/** The first year of a level told in years, and the first one after it. */
const YEARS: Partial<Record<string, readonly [from: number, to: number]>> = { under1: [0, 1], '1to4': [1, 5], '5plus': [5, Infinity], under5: [0, 5], '5to14': [5, 15], '15plus': [15, Infinity] };
/** Our assumption: inside a level every year is as common as the next. So this part of it is left once `atLeast` years are certain. */
const leftOf = (level: string, atLeast: number): number => {
  const [from, to] = YEARS[level]!;
  return to === Infinity || atLeast <= from ? 1 : Math.max(0, to - atLeast) / (to - from);
};
const ALL_LEFT = -1;
/** Which level is known: its place, ALL_LEFT for none, and below that -1 - the years that are certain. */
const placeOf = ({ factor, levels, years }: Part, known: Known): number => {
  const level = known[factor];
  if (level !== undefined) return levels.indexOf(level);
  return years > 0 && known.atLeast ? ALL_LEFT - Math.min(years, known.atLeast) : ALL_LEFT;
};
/** `education`: the hub, the share of each schooling; `each` that of one person, where the hub is the higher one of two. `most`: the largest factor anyone can have. `people`: every kind of person, made only where a chance would pass its limit. */
type Table = { each: number[]; education: number[]; parts: Part[]; average: number; most: number; neutral: boolean; kept: number[]; people?: Kind[] };
/** A combination of levels: how common it is, and its factor. */
type Kind = { education: number; levels: number[]; share: number; factor: number };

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

/**
 * The higher schooling of two people, where each has these shares. The two are drawn apart from each other, as everywhere in the game
 * ("Surprise me", drawStart.ts); real couples resemble each other more. `one`: the place of what one of them has, where it is known.
 */
function higherOfTwo(shares: readonly number[], one?: number): number[] {
  const from = (e: number) => shares.slice(e).reduce((a, b) => a + b, 0);
  // EDUCATIONS runs from the highest to the lowest.
  return shares.map((v, e) => (one === undefined ? from(e) ** 2 - from(e + 1) ** 2 : e < one ? v : e === one ? from(e) : 0));
}

function tableOf(numbers: LifeNumbers, chance: Chance, band: number, gender: Gender, two: boolean): Table {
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
    return { factor, levels, risks, shares, average: shares.map((of) => of.reduce((sum, v, l) => sum + v * risks[l], 0)), years: YEARS[levels[0]] ? Math.max(...levels.map((l) => YEARS[l]![0])) : 0 };
  });
  const each = sharesOf(numbers, 'education', educationGroups(chance, band));
  const education = two ? higherOfTwo(each) : each;
  const average = education.reduce((sum, share, e) => sum + share * parts.reduce((product, p) => product * p.average[e], 1), 0);
  if (average <= 0) return NEUTRAL;
  return { each, education, parts, average, most: parts.reduce((product, p) => product * Math.max(...p.risks), 1) / average, neutral: false, kept: [1] };
}
/** Where nothing makes a difference. */
const NEUTRAL: Table = { each: [], education: [], parts: [], average: 1, most: 1, neutral: true, kept: [] };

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
  const two = known.ofTwo !== undefined;
  return (of[3 * band + GENDERS.indexOf(gender) + (two ? 9 : 0)] ??= tableOf(numbers, chance, band, gender, two));
}

/** E[product | known] / E[product]. `places`: what is known of each factor of the table, as placeOf gives it. */
function worked({ education, parts, average }: Table, places: number[], hub = education): number {
  let [sum, weights] = [0, 0];
  hub.forEach((share, e) => {
    let [weight, product] = [Math.max(HARDLY, share), 1];
    parts.forEach(({ levels, risks, shares, average: usual }, k) => {
      const l = places[k];
      if (l >= 0) weight *= Math.max(HARDLY, shares[e][l]);
      if (l >= ALL_LEFT) {
        product *= l >= 0 ? risks[l] : usual[e];
        return;
      }
      const left = levels.map((level, at) => Math.max(HARDLY, shares[e][at]) * leftOf(level, ALL_LEFT - l));
      const all = left.reduce((a, b) => a + b);
      weight *= all;
      product *= left.reduce((total, v, at) => total + v * risks[at], 0) / all;
    });
    sum += weight * product;
    weights += weight;
  });
  return sum / weights / average;
}

/** The hub for someone of whose two parents only one told their schooling; the usual one for everybody else. */
const hubOf = ({ each, education }: Table, { ofTwo }: Known) => (ofTwo === undefined || ofTwo === true ? education : higherOfTwo(each, EDUCATIONS.indexOf(ofTwo)));

/**
 * How many times as likely `chance` is for someone of whom this is known as for everybody of their age and gender. Only the factors of
 * this chance count: an answer moves no chance that factors.ts does not list for it.
 */
export const factorOf = (numbers: LifeNumbers, chance: Chance, known: Known): number => factorIn(tableFor(numbers, chance, known), known);

function factorIn(table: Table, known: Known): number {
  if (table.neutral) return 1;
  let key = known.ofTwo === undefined || known.ofTwo === true ? 0 : 1 + EDUCATIONS.indexOf(known.ofTwo);
  for (let k = 0; k < table.parts.length; k++) {
    const part = table.parts[k];
    const place = placeOf(part, known);
    // 0 where nothing is known.
    key = key * (part.levels.length + part.years + 1) + (place >= ALL_LEFT ? place + 1 : part.levels.length + ALL_LEFT - place);
  }
  return (table.kept[key] ??= worked(table, table.parts.map((part) => placeOf(part, known)), hubOf(table, known)));
}

/** Every kind of person, those with the largest factor first. */
function peopleOf({ education, parts, average }: Table): Kind[] {
  const all = education.flatMap((of, e) =>
    parts.reduce<Kind[]>((kinds, { risks, shares }) => kinds.flatMap((k) => risks.map((risk, l) => ({ ...k, levels: [...k.levels, l], share: k.share * shares[e][l], factor: k.factor * risk }))), [{ education: e, levels: [], share: of, factor: 1 / average }]),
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
  const places = table.parts.map((part) => placeOf(part, known));
  const hub = hubOf(table, known);
  let [sum, weights] = [0, 0];
  people.forEach((p, n) => {
    if (places.some((l, f) => l >= 0 && l !== p.levels[f])) return;
    const share = places.reduce((left, l, f) => (l < ALL_LEFT ? left * leftOf(table.parts[f].levels[p.levels[f]], ALL_LEFT - l) : left), (p.share * hub[p.education]) / table.education[p.education]);
    sum += share * (n < k ? limit : scale * p.factor);
    weights += share;
  });
  // By the numbers there is nobody like them: what their factor makes of it.
  return weights > 0 ? sum / weights : Math.min(limit, usual * factorIn(table, known));
}

/** `what`: the level as "Why?" tells it. */
export type FactorStep = { factor: Factor; what: string; times: number; ids: LifeNumberId[] };

/** The chances of a child, behind which stands the schooling of the parents. */
const OF_PARENTS: ReadonlySet<Chance> = new Set(['study', 'marksDown', 'skip', 'bully', 'quit', 'teenParent']);
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'];
/** That schooling in words. */
function parentsTold({ education, ofTwo }: Known): string | undefined {
  const { names } = FACTORS.education;
  if (education === undefined) return ofTwo === undefined || ofTwo === true ? undefined : `a parent with ${names[ofTwo]}`;
  return ofTwo && education !== 'high' ? `parents with ${names[education]}${education === 'middle' ? ' at most' : ''}` : `a parent with ${names[education]}`;
}
/** What is known of a factor in words, or nothing. */
function toldOf(chance: Chance, factor: Factor, known: Known): string | undefined {
  if (factor === 'education' && OF_PARENTS.has(chance)) return parentsTold(known);
  const names = FACTORS[factor].names as Record<string, string>;
  const level = known[factor];
  if (level !== undefined) return names[level];
  if ((factor !== 'tenure' && factor !== 'together') || !known.atLeast) return undefined;
  const highest = FACTORS[factor].levels[0];
  if (known.atLeast >= YEARS[highest]![0]) return names[highest];
  return `at least ${WORDS[known.atLeast]} ${known.atLeast === 1 ? 'year' : 'years'} ${factor === 'tenure' ? 'in the job' : 'together'}`;
}

/**
 * The same told one answer at a time, in the order of factors.ts: each step is what this answer adds to those before it, so the steps
 * multiplied are the whole difference. `of`: what the calculation makes of what is known. `ids`: the numbers behind the step.
 */
export function factorSteps(numbers: LifeNumbers, chance: Chance, known: Known, of: (known: Known) => number = (k) => factorOf(numbers, chance, k)): FactorStep[] {
  const { age, gender = 'other' } = known;
  const so: Known = { age, gender, ...(known.ofTwo === undefined ? {} : { ofTwo: true }) };
  let before = of(so);
  return CHANCES[chance].factors.flatMap((factor: Factor): FactorStep[] => {
    const what = toldOf(chance, factor, known);
    if (what === undefined) return [];
    Object.assign(so, known[factor] === undefined ? (factor === 'education' ? { ofTwo: known.ofTwo } : { atLeast: known.atLeast }) : { [factor]: known[factor] });
    const now = of(so);
    const times = before > 0 ? now / before : 1;
    before = now;
    const e = known.education === undefined ? [0, 1, 2] : [EDUCATIONS.indexOf(known.education)];
    const { levels, given } = FACTORS[factor];
    const groups = new Set(e.flatMap((x) => (factor === 'education' ? educationGroups(chance, bandOf(age)) : groupsOf(given, bandOf(age), gender, x))));
    const others = levels.slice(1);
    return [{ factor, what, times, ids: [...others.flatMap((l) => oddsIds(chance, factor, l, gender)), ...others.flatMap((l) => [...groups].map((g): ShareId => shareId(factor, l, g)))] }];
  });
}

/* ---------------------------------------------------------------- for what a life remembers (engine/memory.ts) */

/** The share of each level of a factor among people of whom this is known: what a life goes by while nobody knows better. Only age, gender and schooling count. */
export function shareIn(numbers: LifeNumbers, factor: Factor, { age, gender = 'other', education, ofTwo }: Known): number[] {
  const band = bandOf(age);
  const each = sharesOf(numbers, 'education', [AGE_GROUPS[band]]);
  const hub = education !== undefined ? EDUCATIONS.map((e) => +(e === education)) : ofTwo === undefined ? each : higherOfTwo(each, ofTwo === true ? undefined : EDUCATIONS.indexOf(ofTwo));
  const by = hub.map((_, e) => sharesOf(numbers, factor, groupsOf(FACTORS[factor].given, band, gender, e)));
  return FACTORS[factor].levels.map((_, l) => hub.reduce((sum, share, e) => sum + share * by[e][l], 0));
}

/** The kinds of people behind a chance: how common each is, its factor, and its place in the levels of every factor of the chance, in their order. */
export function kindsIn(numbers: LifeNumbers, chance: Chance, known: Known): readonly { share: number; factor: number; levels: readonly number[] }[] {
  const table = tableFor(numbers, chance, known);
  return table.neutral ? [{ share: 1, factor: 1, levels: [] }] : (table.people ??= peopleOf(table));
}

/** The largest factor anyone can have: luck beyond it needs no calculation. */
export const mostOf = (numbers: LifeNumbers, chance: Chance, known: Known): number => tableFor(numbers, chance, known).most;
