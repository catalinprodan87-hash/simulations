/*
 * What someone's answers and circumstances make of a published chance: the factor of factors.ts. Education is the hub: given education
 * (and gender or age, where the shares say so) the other factors are independent. Then
 *   factor = E[product of the relative risks | what is known] / E[product of the relative risks],
 * both over education and over every factor that is not known. So whoever told nothing has exactly 1, and over everybody of an age and
 * gender the average is 1, whatever part of them answered. An answer also says something about an education that is not known (Bayes):
 * without that the average would not come back.
 */
import { CHANCES, EDUCATIONS, FACTORS, ODDS_AGES, OLD, WORKING, ageGroup, groupsAt, oddsEnds, oddsId, shareId, type Chance, type Factor, type LevelOf, type OddsId, type ShareId } from './factors';
import type { Education } from './factors';
import type { LifeNumberId } from './numbers';
import type { Gender, LifeNumbers } from './types';

export type Levels = { [F in Factor]?: LevelOf<F> };
/** `age`: today's, of the person the chance is about. `gender`: left out where it is not known, as for 'other': the average of women and men. */
/**
 * `atLeast`: whole years in the job (for losing it) or together (for separating) that are certain where nobody told how many there are:
 * those lived in the game. Which level it is then is not known, only which ones it can no longer be.
 * `ofTwo`, for the chances of a child: there are two parents, of whom the higher schooling counts. `true` where both told theirs or
 * neither did: "education" is then the higher one. A level: that of the one parent who told, while the other's is not known.
 * Left out: one parent, and "education" is theirs.
 * `livesWith`, for the chances of a partner of whom no schooling was told: that of the one they live with. Couples are often alike, so it says something about theirs.
 */
export type Known = Levels & { age: number; gender?: Gender; atLeast?: number; ofTwo?: true | Education; livesWith?: Education };

/** The ages at which a table is another one: those of the shares, and from `OLD` on. Each is told by its first year. */
const BANDS = [0, 35, 55, OLD] as const;
const bandOf = (age: number) => (age < 35 ? 0 : age < 55 ? 1 : age < OLD ? 2 : 3);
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
/** `education`: the hub, the share of each schooling; `each` that of one person, where the hub is that of the parents of a child. `alike`: see `ofOther`. `most`: the largest factor anyone can have. `people`: every kind of person, made only where a chance would pass its limit. */
type Table = { each: number[]; alike: number; education: number[]; parts: Part[]; average: number; most: number; neutral: boolean; kept: number[]; people?: Kind[]; tie?: Tie };
/** Two parts that go together, `parts[a]` and `parts[b]`: how many times as common each pair of their levels is as it would be if neither said anything about the other. */
type Tie = { a: number; b: number; times: number[][] };
/** A combination of levels: how common it is, and its factor. */
type Kind = { education: number; levels: number[]; share: number; factor: number };

/** So that an answer that nobody gives, by the numbers, still leaves something to divide by. */
const HARDLY = 1e-12;

const groupsOf = (factor: Factor, band: number, gender: Gender, e: number): string[] => groupsAt(FACTORS[factor].given, { age: BANDS[band], gender, education: EDUCATIONS[e] });

/** The ids of a relative risk: one, that of the age where old people have their own; for a factor given by gender that of the person's own, and both where the average of the two counts. */
function oddsIds(chance: Chance, factor: Factor, level: string, gender: Gender, band: number): OddsId[] {
  const ends = oddsEnds(chance, factor);
  const own = ends === ODDS_AGES ? [ODDS_AGES[BANDS[band] >= OLD ? 1 : 0]] : ends.filter((end) => end === '' || gender === 'other' || end === `.${gender}`);
  return own.map((end) => oddsId(chance, factor, level, end));
}

/** Whose education the rate of a chance is about. */
const educationGroups = (chance: Chance, band: number): string[] => {
  const of = CHANCES[chance];
  return [`${ageGroup(BANDS[band])}${'among' in of ? WORKING : ''}`];
};

/** The share of each level in a group, adding up to 1: the first level is what the others leave. */
function sharesOf(numbers: LifeNumbers, factor: Factor, groups: string[]): number[] {
  const others = FACTORS[factor].levels.slice(1).map((l) => groups.reduce((sum, g) => sum + (numbers[shareId(factor, l, g)]?.mid ?? 0), 0) / groups.length / 100);
  const all = [Math.max(0, 1 - others.reduce((a, b) => a + b, 0)), ...others];
  const total = all.reduce((a, b) => a + b, 0);
  return all.map((v) => v / total);
}

/** The part (0 to 1) of all couples who have the same schooling for being alike; the others are drawn apart from each other, and some of them have the same by chance. */
export const alikeIn = (numbers: LifeNumbers): number => (numbers['couple.sameSchooling']?.mid ?? 0) / 100;
/** The schooling of the other one of a couple, where one has `one` (its place) and each has these shares. Over all couples both keep their shares. */
const ofOther = (shares: readonly number[], alike: number, one: number): number[] => shares.map((v, e) => (e === one ? alike : 0) + (1 - alike) * v);
/** The higher schooling of two in a couple, where each has these shares. `one`: the place of what one of them has, where it is known. */
function higherOfTwo(shares: readonly number[], alike: number, one?: number): number[] {
  if (one === undefined) return shares.reduce((all, v, k) => higherOfTwo(shares, alike, k).map((w, e) => all[e] + v * w), shares.map(() => 0));
  // EDUCATIONS runs from the highest to the lowest.
  const other = ofOther(shares, alike, one);
  return other.map((v, e) => (e < one ? v : e === one ? other.slice(e).reduce((a, b) => a + b, 0) : 0));
}

/** The chances that are about a child, whose "education" is that of the parents. */
const OF_CHILDREN: readonly Chance[] = ['study', 'marksDown', 'skip', 'bully', 'quit', 'quits', 'teenParent'];
/**
 * The schooling in the homes of all children together: of one parent, or the higher one of two. The published rates are about all
 * children, so homes of both kinds share one average: a child with one parent who has a degree is as likely to study as one of whose
 * two parents the higher schooling is a degree, and homes with two more often have one.
 */
function atHome(numbers: LifeNumbers, each: readonly number[]): number[] {
  const one = (numbers['share.home.parted']?.mid ?? 0) / 100;
  return higherOfTwo(each, alikeIn(numbers)).map((two, e) => one * each[e] + (1 - one) * two);
}

/** How often an unmarried couple marries. */
export const weddingId = (age: number): LifeNumberId => (age < 35 ? 'moment.wedUnder35' : age < 55 ? 'moment.wed35to54' : 'moment.wed55plus');
/**
 * How many couples are unmarried among those under five years together, and among the others. Some marry as they move in together, the
 * others at the rates of weddings, and over all couples of an age it comes to the published share. Taken apart, the two would count as
 * if they had nothing to do with each other, and couples in their first years, who are often both, would lift the rate for everybody.
 */
function unmarriedBy(numbers: LifeNumbers, age: number, no: number, under5: number): [under5: number, others: number] {
  const [atOnce, yearly] = (['moment.wedAtOnce', weddingId(age)] as const).map((id) => numbers[id] && numbers[id].mid / 100);
  if (atOnce === undefined || yearly === undefined || under5 <= 0 || under5 >= 1) return [no, no];
  const still = ((1 - atOnce) * [0, 1, 2, 3, 4].reduce((sum, years) => sum + (1 - yearly) ** years, 0)) / 5;
  // No fewer than none and no more than all of the others can be unmarried.
  const first = Math.min(no / under5, Math.max((no - (1 - under5)) / under5, still));
  return [first, (no - under5 * first) / (1 - under5)];
}
function tieOf(numbers: LifeNumbers, band: number, parts: readonly Part[]): Tie | undefined {
  const [a, b] = (['married', 'together'] as const).map((f) => parts.findIndex((p) => p.factor === f));
  if (a < 0 || b < 0) return undefined;
  const [no, first] = [parts[a].shares[0][1], parts[b].levels.indexOf('under5')];
  if (no <= 0 || no >= 1) return undefined;
  const [early, later] = unmarriedBy(numbers, BANDS[band], no, parts[b].shares[0][first]);
  const by = parts[b].levels.map((_, t) => (t === first ? early : later));
  return { a, b, times: [by.map((p) => (1 - p) / (1 - no)), by.map((p) => p / no)] };
}
/** How common each level of a part still is for someone of whom this is known. */
const openTo = ({ levels, shares }: Part, e: number, place: number): number[] =>
  levels.map((level, l) => (place >= 0 ? (l === place ? Math.max(HARDLY, shares[e][l]) : 0) : place === ALL_LEFT ? shares[e][l] : Math.max(HARDLY, shares[e][l]) * leftOf(level, ALL_LEFT - place)));
/** Of two parts that go together: how common what is known of them is, and their average risk. */
function tied(parts: readonly Part[], { a, b, times }: Tie, e: number, [atA, atB]: readonly [number, number]): [weight: number, risk: number] {
  const [ofA, ofB] = [openTo(parts[a], e, atA), openTo(parts[b], e, atB)];
  let [all, risk] = [0, 0];
  ofA.forEach((x, k) => ofB.forEach((y, l) => {
    const weight = x * y * Math.max(HARDLY, times[k][l]);
    all += weight;
    risk += weight * parts[a].risks[k] * parts[b].risks[l];
  }));
  return [all, risk / all];
}

/** `plain`: also where no answer moves the chance. */
function tableOf(numbers: LifeNumbers, chance: Chance, band: number, gender: Gender, plain = false): Table {
  const risksOf = (factor: Factor) =>
    FACTORS[factor].levels.map((l, k) => {
      const ids = k === 0 ? [] : oddsIds(chance, factor, l, gender, band);
      return ids.length === 0 ? 1 : ids.reduce((sum, id) => sum + (numbers[id]?.mid ?? 1), 0) / ids.length;
    });
  const all = CHANCES[chance].factors.map((factor) => ({ factor, risks: risksOf(factor) }));
  if (!plain && all.every(({ risks }) => risks.every((r) => r === 1))) return NEUTRAL;
  const parts = all.map(({ factor, risks }): Part => {
    const { levels } = FACTORS[factor];
    const shares = EDUCATIONS.map((_, e) => (factor === 'education' ? EDUCATIONS.map((__, l) => +(l === e)) : sharesOf(numbers, factor, groupsOf(factor, band, gender, e))));
    return { factor, levels, risks, shares, average: shares.map((of) => of.reduce((sum, v, l) => sum + v * risks[l], 0)), years: YEARS[levels[0]] ? Math.max(...levels.map((l) => YEARS[l]![0])) : 0 };
  });
  const each = sharesOf(numbers, 'education', educationGroups(chance, band));
  const education = OF_CHILDREN.includes(chance) ? atHome(numbers, each) : each;
  const tie = tieOf(numbers, band, parts);
  const average = education.reduce((sum, share, e) => sum + share * parts.reduce((product, p, k) => (k === tie?.a || k === tie?.b ? product : product * p.average[e]), tie ? tied(parts, tie, e, [ALL_LEFT, ALL_LEFT])[1] : 1), 0);
  if (average <= 0) return NEUTRAL;
  return { each, alike: alikeIn(numbers), education, parts, average, most: parts.reduce((product, p) => product * Math.max(...p.risks), 1) / average, neutral: false, kept: [1], tie };
}
/** Where nothing makes a difference. */
const NEUTRAL: Table = { each: [], alike: 0, education: [], parts: [], average: 1, most: 1, neutral: true, kept: [] };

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
  return (of[GENDERS.length * band + GENDERS.indexOf(gender)] ??= tableOf(numbers, chance, band, gender));
}

/** E[product | known] / E[product]. `places`: what is known of each factor of the table, as placeOf gives it. */
function worked({ education, parts, average, tie }: Table, places: number[], hub = education): number {
  let [sum, weights] = [0, 0];
  hub.forEach((share, e) => {
    let [weight, product] = [Math.max(HARDLY, share), 1];
    if (tie) {
      const [common, risk] = tied(parts, tie, e, [places[tie.a], places[tie.b]]);
      weight *= common;
      product = risk;
    }
    parts.forEach(({ levels, risks, shares, average: usual }, k) => {
      if (k === tie?.a || k === tie?.b) return;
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

/** The hub for a child of whose two parents only one told their schooling, and for a partner of whom only that of the other one is known; the usual one for everybody else. */
const hubOf = ({ each, alike, education }: Table, { ofTwo, livesWith }: Known) =>
  livesWith !== undefined ? ofOther(each, alike, EDUCATIONS.indexOf(livesWith)) : ofTwo === undefined || ofTwo === true ? education : higherOfTwo(each, alike, EDUCATIONS.indexOf(ofTwo));

/**
 * How many times as likely `chance` is for someone of whom this is known as for everybody of their age and gender. Only the factors of
 * this chance count: an answer moves no chance that factors.ts does not list for it.
 */
export const factorOf = (numbers: LifeNumbers, chance: Chance, known: Known): number => factorIn(tableFor(numbers, chance, known), known);

function factorIn(table: Table, known: Known): number {
  if (table.neutral) return 1;
  // No chance goes by both.
  let key = known.livesWith !== undefined ? 4 + EDUCATIONS.indexOf(known.livesWith) : known.ofTwo === undefined || known.ofTwo === true ? 0 : 1 + EDUCATIONS.indexOf(known.ofTwo);
  for (let k = 0; k < table.parts.length; k++) {
    const part = table.parts[k];
    const place = placeOf(part, known);
    // 0 where nothing is known.
    key = key * (part.levels.length + part.years + 1) + (place >= ALL_LEFT ? place + 1 : part.levels.length + ALL_LEFT - place);
  }
  return (table.kept[key] ??= worked(table, table.parts.map((part) => placeOf(part, known)), hubOf(table, known)));
}

/** Every kind of person, those with the largest factor first. */
function peopleOf({ education, parts, average, tie }: Table): Kind[] {
  const all = education.flatMap((of, e) =>
    parts.reduce<Kind[]>((kinds, { risks, shares }) => kinds.flatMap((k) => risks.map((risk, l) => ({ ...k, levels: [...k.levels, l], share: k.share * shares[e][l], factor: k.factor * risk }))), [{ education: e, levels: [], share: of, factor: 1 / average }]),
  );
  if (tie) for (const k of all) k.share *= tie.times[k.levels[tie.a]][k.levels[tie.b]];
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

/** How common each schooling is, or that of the parents, among those to whom `chance` happened and of whom this is known. Nothing where no answer moves it. */
function schoolingAfter(numbers: LifeNumbers, chance: Chance, known: Known): number[] | undefined {
  if (known.education !== undefined) return EDUCATIONS.map((e) => +(e === known.education));
  const table = tableFor(numbers, chance, known);
  if (table.neutral) return undefined;
  const of = hubOf(table, known).map((share, e) => share * table.parts.reduce((product, p) => product * p.average[e], 1));
  const all = of.reduce((a, b) => a + b);
  return of.map((v) => v / all);
}
/**
 * The chance of `then` for somebody to whom `first` happened, where of all of those it comes to a share `usual`. Schooling moves both, so
 * those to whom the first happened have another schooling than everybody, and the rate is about them.
 */
export function chanceAfter(numbers: LifeNumbers, first: Chance, then: Chance, known: Known, usual: number, limit = 1): number {
  const everyone = schoolingAfter(numbers, first, { age: known.age });
  const theirs = schoolingAfter(numbers, first, known);
  const { ofTwo, ...rest } = known;
  const at = (e: number): Known => ({ ...rest, education: EDUCATIONS[e], ...(ofTwo === undefined ? {} : { ofTwo: true as const }) });
  if (!everyone || !theirs) return chanceOf(numbers, then, known, usual, limit);
  const average = everyone.reduce((sum, share, e) => sum + share * factorOf(numbers, then, { age: known.age, education: EDUCATIONS[e] }), 0);
  return theirs.reduce((sum, share, e) => (share > 0 ? sum + share * chanceOf(numbers, then, at(e), usual / average, limit) : sum), 0);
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

/*
 * Illness and dying together. Habits and schooling raise both, so whoever is ill more often smokes, and a ratio for the ill and one for
 * smoking, each multiplied with the published rate, come to more deaths than are published. Here every kind of person is counted with
 * the illness they are likely to have, and the deaths of all kinds, ill and well, add up to the published rate.
 */
/** Of people of one age and gender: the share who die in a year, the share who are ill, and how many times as often the ill die. */
export type Dying = { all: number; ill: number; times: number };
/** Everybody by the answers that move illness or dying: how common each kind is, and its factor for both. */
type Kinds = { factors: Factor[]; all: { levels: number[]; share: number; ill: number; die: number }[] };

function kindsOf(numbers: LifeNumbers, band: number, gender: Gender): Kinds {
  const [ill, die] = (['ill', 'die'] as const).map((chance) => tableOf(numbers, chance, band, gender, true));
  const factors = [...new Set([...ill.parts, ...die.parts].map((p) => p.factor))];
  const parts = factors.map((f) => [ill, die].map((t) => t.parts.find((p) => p.factor === f)));
  const all = ill.education.flatMap((of, e) =>
    parts.reduce<Kinds['all']>((kinds, [i, d]) => {
      const { factor, shares, levels } = (i ?? d)!;
      // So rare that it changes no average, and somebody like them can still be looked up.
      return kinds.flatMap((k) => levels.flatMap((_, l) => (factor === 'education' && l !== e ? [] : [{ levels: [...k.levels, l], share: k.share * Math.max(HARDLY, shares[e][l]), ill: k.ill * (i?.risks[l] ?? 1), die: k.die * (d?.risks[l] ?? 1) }])));
    }, [{ levels: [], share: Math.max(HARDLY, of), ill: 1 / ill.average, die: 1 / die.average }]),
  );
  return { factors, all };
}

/** Kept for each set of numbers, by gender and then by age or age band. */
type ByGender<T> = Record<Gender, T[]>;
type Kept<T> = WeakMap<LifeNumbers, ByGender<T>>;
function keptFor<T>(all: Kept<T>, numbers: LifeNumbers, gender: Gender, at: number, make: () => T): T {
  let of = all.get(numbers);
  if (!of) all.set(numbers, (of = { woman: [], man: [], other: [] }));
  return (of[gender][at] ??= make());
}
const kindsKept: Kept<Kinds> = new WeakMap();
const kindsFor = (numbers: LifeNumbers, { age, gender = 'other' }: Known) => keptFor(kindsKept, numbers, gender, bandOf(age), () => kindsOf(numbers, bandOf(age), gender));

/**
 * The share of a kind who are ill at an age at which a share `ill` of all are: 1 - e^(by x their factor). Their risk adds up over the years
 * as everybody's does, times their factor, and `by` is such that over everybody it comes to the published share.
 */
function illnessBy({ all }: Kinds, ill: number): number {
  if (ill <= 0) return 0;
  if (ill >= 1) return -Infinity;
  let by = Math.log(1 - ill);
  for (let k = 0; k < 50; k++) {
    let [over, slope] = [ill - 1, 0];
    for (const p of all) {
      const well = p.share * Math.exp(by * p.ill);
      over += well;
      slope += well * p.ill;
    }
    const step = over / slope;
    by -= step;
    if (Math.abs(step) < 1e-13) break;
  }
  return by;
}
const illKept: Kept<number> = new WeakMap();
const illnessAt = (numbers: LifeNumbers, known: Known, ill: number) => keptFor(illKept, numbers, known.gender ?? 'other', known.age, () => illnessBy(kindsFor(numbers, known), ill));

/** Whether no answer moves illness or dying at this age. */
export const isPlain = (numbers: LifeNumbers, known: Known): boolean => tableFor(numbers, 'ill', known).neutral && tableFor(numbers, 'die', known).neutral;

/** How many times as common each schooling is for someone who lives with this one as for everybody of their age. */
function byPartner(numbers: LifeNumbers, { age, education, livesWith }: Known): number[] | undefined {
  if (livesWith === undefined || education !== undefined) return undefined;
  const each = sharesOf(numbers, 'education', [ageGroup(age)]);
  return ofOther(each, alikeIn(numbers), EDUCATIONS.indexOf(livesWith)).map((v, e) => v / Math.max(HARDLY, each[e]));
}

/** What `of` comes to on average over everybody of whom this is known. `times`: how many times as common each schooling is among them. */
function averageOf({ factors, all }: Kinds, known: Known, of: (kind: Kinds['all'][number]) => { weight: number; value: number }, times?: readonly number[]): number {
  const places = factors.map((f) => (known[f] === undefined ? -1 : (FACTORS[f].levels as readonly string[]).indexOf(known[f])));
  const at = factors.indexOf('education');
  let [sum, weights] = [0, 0];
  for (const kind of all) {
    if (!places.every((l, k) => l < 0 || l === kind.levels[k])) continue;
    const { weight: usual, value } = of(kind);
    const weight = times && at >= 0 ? usual * times[kind.levels[at]] : usual;
    sum += weight * value;
    weights += weight;
  }
  return weights > 0 ? sum / weights : 0;
}

/** How likely someone of whom this is known has a long-lasting illness already, where a share `ill` of their age and gender does. The share has to be the one of these `numbers`. */
export function illAlready(numbers: LifeNumbers, known: Known, ill: number): number {
  if (tableFor(numbers, 'ill', known).neutral) return ill;
  const by = illnessAt(numbers, known, ill);
  return averageOf(kindsFor(numbers, known), known, (k) => ({ weight: k.share, value: 1 - Math.exp(by * k.ill) }), byPartner(numbers, known));
}

/** Dying at one age: `scale` times the factors, and sure from `sure` on. `kept`: by what is known. */
type Deaths = { scale: number; sure: number; kept: Map<string, number> };
const deathsKept: Kept<Deaths> = new WeakMap();
function deathsAt({ all }: Kinds, by: number, dying: Dying): Deaths {
  const cells = all.flatMap((k) => {
    const well = Math.exp(by * k.ill);
    return [{ weight: k.share * well, risk: k.die }, { weight: k.share * (1 - well), risk: dying.times * k.die }];
  }).sort((a, b) => b.risk - a.risk);
  // Nobody dies more than surely: the others then carry the rest of the rate.
  let [left, others, k] = [dying.all, cells.reduce((sum, c) => sum + c.weight * c.risk, 0), 0];
  while (k < cells.length && left * cells[k].risk > others) {
    left -= cells[k].weight;
    others -= cells[k].weight * cells[k].risk;
    k++;
  }
  return { scale: k < cells.length && others > 0 ? Math.max(0, left) / others : 0, sure: k > 0 ? cells[k - 1].risk : Infinity, kept: new Map() };
}

/**
 * Dying within a year for someone of whom this is known. `ill`: whether they are, or undefined where nobody told: then it is as likely
 * as with these answers. Being ill also says something about the answers that are not known. All of `dying` has to be of these `numbers`.
 */
export function dyingOf(numbers: LifeNumbers, known: Known, ill: boolean | undefined, dying: Dying): number {
  const kinds = kindsFor(numbers, known);
  const by = illnessAt(numbers, known, dying.ill);
  const { scale, sure, kept } = keptFor(deathsKept, numbers, known.gender ?? 'other', known.age, () => deathsAt(kinds, by, dying));
  let key = `${ill},${known.livesWith}`;
  for (const f of kinds.factors) key += `,${known[f]}`;
  let chance = kept.get(key);
  if (chance === undefined) {
    const of = (risk: number) => (risk >= sure ? 1 : scale * risk);
    chance = averageOf(kinds, known, (k) => {
      const sick = ill === undefined ? 1 - Math.exp(by * k.ill) : +ill;
      const weight = ill === undefined ? k.share : k.share * (ill ? 1 - Math.exp(by * k.ill) : Math.exp(by * k.ill));
      return { weight, value: sick * of(dying.times * k.die) + (1 - sick) * of(k.die) };
    }, byPartner(numbers, known));
    kept.set(key, chance);
  }
  return chance;
}

/** `what`: the level as "Why?" tells it. */
export type FactorStep = { factor: Factor; what: string; times: number; ids: LifeNumberId[] };

/** The chances of a child, behind which stands the schooling of the parents. */
const OF_PARENTS: ReadonlySet<Chance> = new Set(['study', 'marksDown', 'skip', 'bully', 'quit', 'quits', 'teenParent']);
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
  if (factor === 'education' && known.livesWith) return `living with someone with ${names[known.livesWith]}`;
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
    Object.assign(so, known[factor] === undefined ? (factor === 'education' ? { ofTwo: known.ofTwo, livesWith: known.livesWith } : { atLeast: known.atLeast }) : { [factor]: known[factor] });
    const now = of(so);
    const times = before > 0 ? now / before : 1;
    before = now;
    const e = known.education === undefined ? [0, 1, 2] : [EDUCATIONS.indexOf(known.education)];
    const { levels } = FACTORS[factor];
    const groups = new Set(e.flatMap((x) => (factor === 'education' ? educationGroups(chance, bandOf(age)) : groupsOf(factor, bandOf(age), gender, x))));
    const others = levels.slice(1);
    const couple: LifeNumberId[] = factor === 'education' && known.education === undefined ? ['couple.sameSchooling'] : [];
    return [{ factor, what, times, ids: [...couple, ...others.flatMap((l) => oddsIds(chance, factor, l, gender, bandOf(age))), ...others.flatMap((l) => [...groups].map((g): ShareId => shareId(factor, l, g)))] }];
  });
}

/* ---------------------------------------------------------------- for what a life remembers (engine/memory.ts) */

/** The share of each level of a factor among people of whom this is known: what a life goes by while nobody knows better. Only age, gender and schooling count. Of a child's marks the schooling is that of the homes, as in the chances of a child. */
export function shareIn(numbers: LifeNumbers, factor: Factor, { age, gender = 'other', education, ofTwo }: Known): number[] {
  const band = bandOf(age);
  const each = sharesOf(numbers, 'education', [ageGroup(age)]);
  const hub = education !== undefined ? EDUCATIONS.map((e) => +(e === education)) : factor !== 'school' ? each : typeof ofTwo === 'string' ? higherOfTwo(each, alikeIn(numbers), EDUCATIONS.indexOf(ofTwo)) : atHome(numbers, each);
  const by = hub.map((_, e) => sharesOf(numbers, factor, groupsOf(factor, band, gender, e)));
  return FACTORS[factor].levels.map((_, l) => hub.reduce((sum, share, e) => sum + share * by[e][l], 0));
}

/** The share of unmarried couples of this age, where it is known how long they live together. */
export function unmarriedShare(numbers: LifeNumbers, age: number, together: LevelOf<'together'> | undefined): number {
  const no = shareIn(numbers, 'married', { age })[1];
  if (together === undefined) return no;
  const levels = shareIn(numbers, 'together', { age });
  return unmarriedBy(numbers, age, no, levels[FACTORS.together.levels.indexOf('under5')])[together === 'under5' ? 0 : 1];
}

/** The kinds of people behind a chance: how common each is, its factor, and its place in the levels of every factor of the chance, in their order. */
export function kindsIn(numbers: LifeNumbers, chance: Chance, known: Known): readonly { share: number; factor: number; levels: readonly number[] }[] {
  const table = tableFor(numbers, chance, known);
  return table.neutral ? [{ share: 1, factor: 1, levels: [] }] : (table.people ??= peopleOf(table));
}

/** The largest factor anyone can have: luck beyond it needs no calculation. */
export const mostOf = (numbers: LifeNumbers, chance: Chance, known: Known): number => tableFor(numbers, chance, known).most;
