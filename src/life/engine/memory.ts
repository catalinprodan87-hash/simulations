/*
 * What a life remembers of the people close to the reader, and the moments in which it changes (moments/).
 *
 * A memory is a level of a factor: how the two get on, how a child does at school. Once a year each can move by one level. How often it
 * begins is never told by a number of its own: with the share p of people in a level and the part e of them who leave it within a year, it
 * is what keeps the share where it is, p x e / (1 - p) of the others. What makes it more likely for one than for another is the chance that
 * the entry names, as everywhere (odds.ts), and "Why?" tells it.
 *
 * What nobody told is not known until a moment shows it. The reader's own life then goes by what it believes: first the share of people like
 * them, and after each year that showed no sign of it a little less. So those who know and those who do not add up to the published share.
 * Nobody reads the 100 lives one by one: there it is drawn at once, and every chance is that of the life itself.
 */
import { CHANCES, EDUCATIONS, FACTORS, GROUPS, ageGroup, shareId, type Chance, type Factor } from '../factors';
import type { LifeNumberId } from '../numbers';
import { MOMENTS, askKey, momentOf, saying, type Answer, type AnswerFactor, type AnswerId, type AskKey, type Moment, type MomentId, type Remembered, type Topic } from '../moments';
import { chanceAfter, chanceOf, factorOf, kindsIn, mostOf, shareIn, unmarriedShare, weddingId, type Known } from '../odds';
import type { Ask, Character, LifeContext, PersonId, Ref, Why } from '../types';
import { numbers } from '../words';
import { whyNotPaid } from './act';
import { illShare, schoolingOf, separationId } from './chances';
import { LAST, coupleAge, togetherOf, type Beliefs, type Events, type Kid, type KidMemory, type Run, type State } from './state';
import { because, newTrail, ofReader, schooling, unsureOf, usually, withBeliefs, type Origin, type Trail, type Unsure } from './why';

const MOST = 0.98;
/** A hair more than the largest factor, for rounding. */
const A_HAIR = 1 + 1e-6;
export const leavesOut = ({ leaveOut }: Pick<Character, 'leaveOut'>, topic: Topic | undefined): boolean => topic !== undefined && leaveOut?.includes(topic) === true;

/* ---------------------------------------------------------------- the chains, read from the moments */

/**
 * One thing that is remembered. `down[k]`: the moment that leads from level k to the next. `up[l]`: the one that leads back from level l,
 * and `ends` how often that is. Where a step has no entry of its own, as marks that fall from "well", the one entry for that direction tells it.
 */
type Chain = {
  at: number; what: Remembered; levels: readonly string[]; topic?: Topic; ages?: readonly [number, number];
  down: { moment: Moment; chance?: Chance }[]; up: ({ moment: Moment; chance?: Chance; ends: LifeNumberId } | undefined)[];
};
type Steps = Extract<Moment['how'], { remembers: unknown }>;
const REMEMBERED = ['closeness', 'outside', 'mood', 'school', 'near', 'company', 'skips', 'bullied', 'drugs'] as const satisfies readonly Remembered[];
const CHAINS = Object.fromEntries(
  REMEMBERED.map((what, at): [Remembered, Chain] => {
    const levels = FACTORS[what].levels as readonly string[];
    const all = MOMENTS.flatMap((moment) => ('remembers' in moment.how && moment.how.remembers === what ? [{ moment, how: moment.how as Steps }] : []));
    const of = (kind: Steps['kind'], l: number) => all.find((x) => x.how.kind === kind && x.how.level === levels[l]) ?? all.find((x) => x.how.kind === kind)!;
    const steps = levels.slice(1).map((_, k) => k + 1);
    return [what, {
      at, what, levels, topic: all[0].moment.topic, ages: all[0].moment.ages,
      down: steps.map((l) => ({ moment: of('begins', l).moment, chance: of('begins', l).how.chance })),
      up: [undefined, ...steps.map((l) => ({ moment: of('ends', l).moment, chance: of('ends', l).how.chance, ends: of('begins', l).how.ends }))],
    }];
  }),
) as Record<Remembered, Chain>;

const OF_CHILD = ['school', 'near', 'company', 'skips', 'bullied', 'drugs'] as const;
const CHILD_CHAINS = OF_CHILD.map((what) => CHAINS[what]);
/** Whoever has left school has none of it any more. */
const AT_SCHOOL: readonly Remembered[] = ['school', 'skips', 'bullied'];
/** The youngest age at which anything of a child is remembered. */
const FIRST_AGE = Math.min(...OF_CHILD.map((what) => CHAINS[what].ages![0]));
/** The age from which on friends and the rest of the teens count for how they do at school. */
const TEENS = CHAINS.company.ages![0];
const inAges = ({ ages }: Chain, age: number) => ages === undefined || (age >= ages[0] && age <= ages[1]);

/* ---------------------------------------------------------------- how often a step is taken */

/** `shares`: how many people are in each level. `down[year][k]`: how often someone of whom nothing else is known takes the step from level k, in each year since this life began to remember it. `up[l]`: how often someone leaves level l. */
type Flows = { shares: number[]; down: number[][]; /** The most that `down` can be for anybody, whatever is known of them. */ most: number[][]; up: number[]; /** What is known, for each year and step. */ kept: number[][] };
/** Of one group, worked out once: the flows by `more` and by what is remembered, and the chances of the two moments that have a rate of their own. */
type FlowsOfGroup = { flows: Flows[][]; quit: number[]; teenParent: number[] };
const flows = new WeakMap<LifeContext['numbers'], FlowsOfGroup[]>();
/** The age that parts the two published rates of separating. */
const OLDER = 40;
const isRemembered = (f: Factor): f is Remembered => (REMEMBERED as readonly Factor[]).includes(f);

/**
 * `group`: age, and schooling where somebody told it. Where the chance itself goes by schooling, the steps are those of everybody of that
 * age and the chance makes the difference between groups, so that it does not count twice; only the shares to begin with are those of the
 * group. `more`: what else the steps go by. Of a couple: 1 where the separation rate of older couples is theirs. Of the reader's mood: 1
 * where they told whether they are lonely. Of a child: for how many years nothing of what comes only with the teens is remembered yet.
 */
const flowsOf = (run: Run, chain: Chain, group: Known, more = 0): Flows => flowIn(groupFlows(run, group), run, chain, group, more);
const flowIn = (of: FlowsOfGroup, run: Run, chain: Chain, group: Known, more: number): Flows => ((of.flows[more] ??= [])[chain.at] ??= workedOut(run, chain, group, more));
function groupFlows(run: Run, { age, education, ofTwo }: Known): FlowsOfGroup {
  let kept = flows.get(run.ctx.numbers);
  if (!kept) flows.set(run.ctx.numbers, (kept = []));
  return (kept[(age < 35 ? 0 : age < 55 ? 1 : 2) + 3 * ((education === undefined ? 0 : 1 + EDUCATIONS.indexOf(education)) + 4 * twoOf(ofTwo))] ??= { flows: [], quit: [], teenParent: [] });
}
const twoOf = (ofTwo: Known['ofTwo']) => (ofTwo === undefined ? 0 : ofTwo === true ? 1 : 2 + EDUCATIONS.indexOf(ofTwo));

const BEHIND = Object.fromEntries(Object.entries(CHANCES).map(([chance, { factors }]) => [chance, factors.map((factor: Factor) => ({ factor, levels: FACTORS[factor].levels as readonly string[] }))])) as Record<Chance, { factor: Factor; levels: readonly string[] }[]>;
/** `chanceOf`, with what has been worked out kept in `kept`, which is for one age band, chance and rate: 100 lives ask for the same again and again. */
function chanceFor(run: Run, chance: Chance, known: Known, usual: number, kept: number[]): number {
  let key = twoOf(known.ofTwo);
  for (const { factor, levels } of BEHIND[chance]) {
    const level = known[factor];
    key = 5 * key + (level === undefined ? 0 : 1 + levels.indexOf(level));
  }
  return (kept[key] ??= chanceOf(run.ctx.numbers, chance, known, usual, MOST));
}

function workedOut(run: Run, chain: Chain, group: Known, more: number): Flows {
  const { numbers: all } = run.ctx;
  const { what, levels, down, up } = chain;
  const main = down[0].chance;
  const behind: readonly Factor[] = main ? CHANCES[main].factors : [];
  const ofGroup = shareIn(all, what, group);
  const shares = behind.includes('education') ? shareIn(all, what, bare(group)) : ofGroup;
  const ends = up.map((u) => (u ? run.n(u.ends) / 100 : 0));
  // Couples who argue part more often and take their level along, so a little more of it has to begin in the others.
  const parts = what === 'closeness' || what === 'outside' ? run.n(separationId(more ? OLDER : OLDER - 1)) / 100 : 0;
  const left = shares.map((p, l) => p * (parts > 0 ? 1 - Math.min(1, parts * factorOf(all, 'separate', { age: group.age, [what]: levels[l] })) : 1));
  const total = left.reduce((a, b) => a + b, 0);
  let [before, should] = [0, 0];
  const begins = down.map((_, k) => {
    before += left[k];
    should += shares[k] * total;
    // What never ends does not begin either, or in the end everybody would be in it.
    return left[k] <= 0 || ends[k + 1] <= 0 ? 0 : Math.max(0, Math.min(1, (before + left[k + 1] * ends[k + 1] - should) / left[k]));
  });
  if (!main) return { shares: ofGroup, down: [begins], most: [begins], up: ends, kept: [] };
  // How fast what stands behind the chance changes itself, as far as this life remembers it.
  const speeds = behind.filter(isRemembered).map((f) => Math.min(1, run.n(CHAINS[f].up[1]!.ends) / 100 / Math.max(0.01, shareIn(all, f, bare(group))[0])));
  const anew = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;
  // What nobody told moves no step of this life, so nobody is sorted by it either.
  const silent = (f: Factor) => (f === 'education' && !tellsSchooling(group)) || (f === 'lonely' && !more);
  const late = (f: Factor) => isRemembered(f) && CHAINS[f].ages !== undefined && CHAINS[f].ages[0] > (chain.ages?.[0] ?? 0);
  const kinds = kindsIn(all, main, bare(group));
  const known = alike(kinds, behind, (f) => !silent(f));
  const lasting = alike(kinds, behind, (f) => !silent(f) && !isRemembered(f));
  // Before the teens every kind has the average of those who differ from it only in what comes later.
  const first = chain.ages && more > 0 ? alike(kinds, behind, (f) => !silent(f) && !late(f)) : undefined;
  const people = [...new Map(known.map((k, n) => [k, { share: k.share, factor: k.factor, young: first ? first[n].factor : k.factor, like: lasting[n] }])).values()];
  const means = meansOfOthers(people, shares, begins.map((b, k) => (down[k].chance === main ? b : 0)), ends, anew, chain.ages ? more : 0);
  const usual = means.map((mean) => begins.map((b, k) => (down[k].chance === main ? b / mean[k] : b)));
  const most = usual.map((by) => by.map((b, k) => (down[k].chance ? b * mostOf(all, down[k].chance, group) * A_HAIR : b)));
  return { shares: ofGroup, down: usual, most, up: ends, kept: [] };
}

/** Of every kind the group of those who are the same in these factors: how common it is, and its average factor. */
function alike(kinds: readonly { share: number; factor: number; levels: readonly number[] }[], factors: readonly Factor[], same: (f: Factor) => boolean): Group[] {
  const groups = new Map<string, Group>();
  const of = kinds.map(({ share, factor, levels }) => {
    const key = levels.filter((_, k) => same(factors[k])).join();
    const group = groups.get(key) ?? { share: 0, factor: 0, in_: [] };
    groups.set(key, group);
    group.factor = (group.factor * group.share + factor * share) / (group.share + share);
    group.share += share;
    return group;
  });
  return of;
}
type Group = { share: number; factor: number; in_: number[] };

/**
 * How often something begins is the average over those in whom it can still begin. Whoever it comes to easily is more often in it already,
 * so the average factor of the others moves away from 1 as the years go by. This is that average for the step from each level, in every
 * year, found by living the years with every kind of person: `anew` of them change every year in what this life remembers of them;
 * everything else about them lasts (our assumption).
 */
function meansOfOthers(kinds: { share: number; factor: number; young: number; like: Group }[], shares: number[], begins: number[], ends: number[], anew: number, young: number): number[][] {
  let people = kinds.map(({ share }) => shares.map((p) => p * share));
  return Array.from({ length: LAST }, (_, year) => {
    const factors = kinds.map((k) => (year < young ? k.young : k.factor));
    const mean = begins.map((__, k) => {
      const all = people.reduce((sum, levels) => sum + levels[k], 0);
      const of = people.reduce((sum, levels, n) => sum + levels[k] * factors[n], 0);
      return all > 0 && of > 0 ? of / all : 1;
    });
    for (const { like } of kinds) like.in_ = shares.map(() => 0);
    people = people.map((levels, n) => {
      const next = levels.map((v, l) => v * (1 - ends[l]));
      levels.forEach((v, l) => {
        if (l > 0) next[l - 1] += v * ends[l];
        if (l === begins.length) return;
        const moves = v * Math.min(1 - ends[l], (begins[l] * factors[n]) / mean[l]);
        next[l] -= moves;
        next[l + 1] += moves;
      });
      next.forEach((v, l) => void (kinds[n].like.in_[l] += v));
      return next;
    });
    people = people.map((levels, n) => levels.map((v, l) => (1 - anew) * v + (anew * kinds[n].like.in_[l] * kinds[n].share) / kinds[n].like.share));
    return mean;
  });
}

/* ---------------------------------------------------------------- one year of one memory */


/** What the year goes by: what is known of the person, what is only believed, and where each comes from. `group`: their age and schooling. `home`: of a child whose parents live together, where nobody knows how they get on. `since`: the year (index) from which on this life remembers it. */
type Whose = { i: number; since: number; known: Known; beliefs: Beliefs | undefined; group: Known; more: number; origin: Origin; home?: Unsure };
/** `level`: undefined where nobody knows it; then `belief`, or the shares of their group where that is missing too. */
type Held = { level: number | undefined; belief?: readonly number[] };
type Moved = Held & { moment?: Moment; from?: number; why?: Why };

const unsureIn = (chance: Chance, { beliefs, home }: Pick<Whose, 'beliefs' | 'home'>): Unsure[] => {
  const all = unsureOf(chance, beliefs);
  return home && (CHANCES[chance].factors as readonly Factor[]).includes('home') ? [...all, home] : all;
};
/** The same group, of whom nobody knows the schooling. */
const bare = ({ age, ofTwo }: Known): Known => ({ age, ...(ofTwo === undefined ? {} : { ofTwo: true }) });
const tellsSchooling = ({ education, ofTwo }: Known) => education !== undefined || typeof ofTwo === 'string';

const yearOfMemory = ({ down }: Flows, { i, since }: Pick<Whose, 'i' | 'since'>): number => Math.min(down.length - 1, i - since);
/** Most luck is far from both ends, for anybody at all: then nothing happens, and nothing else needs to be worked out. */
function isQuiet(flow: Flows, top: number, u: number, years: number, level: number): boolean {
  return u >= flow.up[level] && (level === top || 1 - u > flow.most[Math.min(flow.most.length - 1, years)][level]);
}
/** How likely the step down from level k is for someone of whom this is known. */
function falling(run: Run, chain: Chain, k: number, who: Whose, known: Known): number {
  const { chance } = chain.down[k];
  const flow = flowsOf(run, chain, tellsSchooling(known) ? who.group : bare(who.group), who.more);
  const year = yearOfMemory(flow, who);
  const usual = flow.down[year][k];
  return chance === undefined || usual === 0 ? usual : chanceFor(run, chance, known, usual, (flow.kept[2 * year + k] ??= []));
}
/** The same for this person, over what is only believed of them. */
function fallsFor(run: Run, chain: Chain, k: number, who: Whose): number {
  const { chance } = chain.down[k];
  const unsure = chance && (who.beliefs || who.home) ? unsureIn(chance, who) : [];
  return unsure.length === 0 ? falling(run, chain, k, who, who.known) : withBeliefs(run, chance!, who.known, unsure, (x) => falling(run, chain, k, who, x));
}
/** And back from level l. `answer`: what the reader did about it, where that is known. */
function rising(run: Run, chain: Chain, l: number, who: Whose, answer: Known | undefined): number {
  const e = flowsOf(run, chain, who.group, who.more).up[l];
  const { chance } = chain.up[l]!;
  return chance === undefined || answer === undefined || e === 0 ? e : chanceOf(run.ctx.numbers, chance, answer, e, MOST);
}

/**
 * The luck of a year is one number: low luck leads back, high luck on, so an answer that makes the way back more likely never costs
 * anybody the luck they had. `part`: of a couple, how much of what begins is not for the reader to decide.
 */
function move(run: Run, chain: Chain, key: string, i: number, held: Held, who: Whose, answer: Known | undefined, part: number, tells: boolean): Moved {
  const u = run.d(key, i);
  const top = chain.levels.length - 1;
  const flow = flowsOf(run, chain, who.group, who.more);
  const { level } = held;
  if (level !== undefined) {
    const up = level === 0 ? 0 : rising(run, chain, level, who, answer);
    if (u < up) return { level: level - 1, from: level, moment: chain.up[level]!.moment, ...(tells ? { why: whyUp(run, chain, level, who, answer) } : {}) };
    const most = level === top ? 0 : part * flow.most[yearOfMemory(flow, who)][level];
    if (most === 0 || 1 - u > most || u < 1 - Math.min(1 - up, part * fallsFor(run, chain, level, who))) return { level };
    return { level: level + 1, from: level, moment: chain.down[level].moment, ...(tells ? { why: whyDown(run, chain, [level], who, held, part) } : {}) };
  }
  if (flow.up.every((e) => e === 0)) return held;
  const belief = held.belief ?? flow.shares;
  const falls = chain.down.map((_, k) => Math.min(1 - (k === 0 ? 0 : flow.up[k]), part * fallsFor(run, chain, k, who)));
  const begun = falls.map((p, k) => belief[k] * p);
  const begins = begun.reduce((a, b) => a + b, 0);
  if (u >= 1 - begins) {
    // From which level, by the same luck.
    let rest = u - (1 - begins);
    let k = 0;
    while (k < top - 1 && (rest >= begun[k] || begun[k] === 0)) rest -= begun[k++];
    const { moment } = chain.down[k];
    return { level: k + 1, from: k, moment, ...(tells ? { why: whyDown(run, chain, chain.down.flatMap((d, x) => (d.moment === moment ? [x] : [])), who, { level, belief }, part) } : {}) };
  }
  // A year without a sign: less likely now that it is so, by as much as it would have shown.
  return { level, belief: belief.map((p, l) => (p * (1 - (l === 0 ? 0 : flow.up[l]) - (falls[l] ?? 0)) + (l === top ? 0 : belief[l + 1] * flow.up[l + 1])) / (1 - begins)) };
}

/** The people that a chance is told about: all of them, and those in each level. */
const WHO: Record<Remembered, readonly [all: string, ...levels: string[]]> = {
  closeness: ['couples', 'couples who get on well', 'couples who often argue', 'couples who talk about separating'],
  outside: ['people in a couple', 'people in a couple without anyone else', 'couples of whom one sees someone else'],
  mood: ['people', 'people who mostly feel well', 'people who feel low'],
  school: ['pupils', 'pupils who do well at school', 'pupils who do so-so at school', 'pupils who do badly at school'],
  near: ['teenagers', 'teenagers who talk easily with a parent', 'teenagers who find it hard to talk with a parent'],
  company: ['teenagers', 'teenagers with friends who keep out of trouble', 'teenagers with friends who get into trouble'],
  skips: ['pupils', 'pupils who seldom skip school', 'pupils who often skip school'],
  bullied: ['pupils', 'pupils who are not bullied', 'pupils who are bullied'],
  drugs: ['teenagers', 'teenagers who use no drugs', 'teenagers who used drugs in the last year'],
};
const shareIds = ({ what, levels }: Chain, age: number): LifeNumberId[] => {
  const { given } = FACTORS[what];
  return levels.slice(1).flatMap((l) => GROUPS[given].filter((g) => given !== 'ageEducation' || g.startsWith(ageGroup(age))).map((g) => shareId(what, l, g)));
};

/** How many feel low goes by age, so the people it is told about are those of an age. */
const whoOf = ({ what }: Chain, age: number, at: number) => (what === 'mood' ? WHO.mood[at].replace('people', `people ${OF_AGE(age)}`) : WHO[what][at]);
const OF_AGE = (age: number) => (age < 35 ? 'under 35' : age < 55 ? 'of 35 to 54' : 'of 55 and over');

/** Why it began. `from`: every level from which the same moment leads on; where the level was not known, its chance is that of all of them. */
function whyDown(run: Run, chain: Chain, from: readonly number[], who: Whose, { level, belief }: Held, part: number): Why {
  const trail = newTrail();
  /** `by`: how likely each level is; the shares of their group, and of everybody while their schooling is not told. */
  const of = (by?: readonly number[]) => (known: Known) => {
    const { shares } = flowsOf(run, chain, tellsSchooling(known) ? who.group : bare(who.group), who.more);
    return part * from.reduce((sum, k) => sum + (level === undefined ? (by ?? shares)[k] : 1) * falling(run, chain, k, who, known), 0);
  };
  const { chance } = chain.down[from[0]];
  usually(trail, of()(bare(who.known)), whoOf(chain, who.known.age, level === undefined ? 0 : 1 + level), numbers(chain.up[from[0] + 1]!.ends, ...shareIds(chain, who.known.age)));
  const unsure = chance ? unsureIn(chance, who) : [];
  const usual = chance ? withBeliefs(run, chance, who.known, unsure, of(), trail, who.origin) : of()(who.known);
  if (level !== undefined || !belief) return because(trail, usual)!;
  const now = chance ? withBeliefs(run, chance, who.known, unsure, of(belief)) : of(belief)(who.known);
  if (Math.abs(now / usual - 1) > 1e-9) trail.steps.push({ what: 'no sign of it in the years before', times: now / usual, from: 'life', refs: [] });
  return because(trail, now)!;
}

const choice: Origin = () => 'choice';
/** Why it ended: how often that is, and what the reader did about it. */
function whyUp(run: Run, chain: Chain, l: number, who: Whose, answer: Known | undefined): Why {
  const trail = newTrail();
  const { chance, ends } = chain.up[l]!;
  const e = flowsOf(run, chain, who.group, who.more).up[l];
  usually(trail, e, WHO[chain.what][1 + l], numbers(ends));
  return because(trail, chance && answer ? withBeliefs(run, chance, answer, [], (k) => chanceOf(run.ctx.numbers, chance, k, e, MOST), trail, choice) : e)!;
}

/* ---------------------------------------------------------------- what the reader decides */

/** What was answered to a question of this year: only where it was asked and the answer was possible. */
export function answerTo(s: State, key: AskKey): AnswerId | undefined {
  const id = s.answers?.[key];
  const ask = id && s.asks.find((a) => a.key === key);
  return ask && !ask.not?.[id] && momentOf(ask.moment).asks!.answers.some((a) => a.id === id) ? id : undefined;
}
/** The first answer among these questions as the level of its factor, for the chance that it moves. Nothing for an answer that is no level, as to part. */
function asLevel(s: State, factor: AnswerFactor, keys: readonly AskKey[]): Known | undefined {
  if (s.asks.length === 0 || !s.answers) return undefined;
  const level = keys.map((key) => answerTo(s, key)).find((id) => id && (FACTORS[factor].levels as readonly string[]).includes(id));
  return level && { age: s.age, [factor]: level };
}

/** The hours and the money of this year's answers. What they change comes later in the year. */
export function takeAnswers(run: Run, s: State): void {
  for (const { key, moment } of s.asks) {
    const id = answerTo(s, key);
    const answer: Answer | undefined = momentOf(moment).asks!.answers.find((a) => a.id === id);
    if (answer?.hours) s.onceHours += run.n(answer.hours);
    // A wedding is paid where it takes place (act.ts).
    if (answer?.cost) s.oneOff += run.n(answer.cost) * (answer.paid === 'monthly' ? 12 : 1);
  }
}
/** The reader was asked, and did not say "not now". The rate is that of weddings, so without an answer there is one. */
export const marries = (s: State): boolean => asksToMarry(s) && answerTo(s, 'wedding') !== 'letBe';
export const asksToMarry = (s: State): boolean => s.asks.some((a) => a.key === 'wedding');
/** They end it: a possible answer to most questions about the two of them. */
export const leaves = (s: State): boolean => s.asks.some((a) => answerTo(s, a.key) === 'leave');

/* ---------------------------------------------------------------- the year */

/** What the year began with: every chance here goes by it, as separating goes by work and debts. */
export type Before = Pick<State, 'age' | 'education' | 'closeness' | 'outside' | 'partnerSees' | 'ofUs' | 'mood' | 'beliefs' | 'partner' | 'partnerN' | 'jobless' | 'debts' | 'spare'> & { older: number; out: boolean; parted?: boolean; sick?: boolean; baby: boolean };
export function rememberStart(run: Run, s: State): Before {
  if (run.ordinary) settle(run, s);
  const { age, education, closeness, outside, partnerSees, ofUs, mood, beliefs, partner, partnerN, jobless, debts, spare } = s;
  return {
    age, education, closeness, outside, partnerSees, ofUs, mood, beliefs, partner, partnerN, jobless, debts, spare,
    older: +(partner && coupleAge(s) >= OLDER),
    out: s.status === 'out' && !s.stopped && !s.leftForCare,
    // Nobody asked about the years before 2026: of someone alone it is known after two years here.
    parted: s.partedAt !== null && s.i - s.partedAt < 2 ? true : partner || s.i >= 2 ? false : undefined,
    // Nor is it known of someone who did not say whether they are ill, until an illness begins here.
    sick: s.ill ? true : run.c.ill === undefined ? undefined : false,
    baby: s.kids.some((k) => k.age < 3),
  };
}

/** In the 100 lives it is as often the reader as the partner who sees someone: our assumption. */
const partnersDoing = (run: Run, i: number) => run.d('outsideWho', i) < 0.5;

/** Of the 100 lives: what the reader does not know is drawn, as often as their life believes it. */
function settle(run: Run, s: State): void {
  const couple = !s.partner || (s.closeness !== undefined && s.married !== undefined && (s.outside !== undefined || leavesOut(run.c, CHAINS.outside.topic)));
  if (couple && (s.mood !== undefined || leavesOut(run.c, CHAINS.mood.topic)) && !s.kids.some(unknownYet) && !s.away.some(unknownYet)) return;
  const draw = (chain: Chain, key: string, belief: readonly number[] | undefined, group: Known, more = 0) => {
    let u = run.d(key, s.i);
    return chain.levels[Math.max(0, (belief ?? flowsOf(run, chain, group, more).shares).findIndex((p) => (u -= p) < 0))] as never;
  };
  const you: Known = { age: s.age, education: s.education };
  if (s.partner) {
    const older = +(coupleAge(s) >= OLDER);
    s.closeness ??= draw(CHAINS.closeness, 'closenessNow', s.ofUs?.closeness, you, older);
    if (s.outside === undefined && !leavesOut(run.c, CHAINS.outside.topic)) {
      s.outside = draw(CHAINS.outside, 'outsideNow', s.ofUs?.outside, you, older);
      s.partnerSees = partnersDoing(run, s.i);
    }
    if (s.married === undefined) {
      s.weds = run.d('marriedNow', s.i) >= unmarriedShare(run.ctx.numbers, s.age, togetherOf(s.coupleYears));
      s.married = s.weds ? 'yes' : 'no';
    }
    s.ofUs = undefined;
  }
  if (!leavesOut(run.c, CHAINS.mood.topic)) s.mood ??= draw(CHAINS.mood, 'moodNow', s.beliefs?.mood, you, +(run.c.start?.lonely !== undefined));
  s.beliefs = undefined;
  const ofChild = (k: Kid): Kid => {
    const next: Kid = { ...k, beliefs: undefined };
    for (const what of OF_CHILD) {
      const chain = CHAINS[what];
      if (k[what] !== undefined || !inAges(chain, k.age) || what === 'drugs' || leavesOut(run.c, chain.topic)) continue;
      next[what] = draw(chain, childKey(k.n, `${what}Now`), k.beliefs?.[what], schoolingOf({ own: s.education, other: k.theirs, two: k.two }));
    }
    return next;
  };
  if (s.kids.some(unknownYet)) s.kids = s.kids.map(ofChild);
  if (s.away.some(unknownYet)) s.away = s.away.map(ofChild);
}
/** After the first year of the 100 lives all of it is known, but for what comes with the age. */
function unknownYet(k: Kid): boolean {
  if (k.age < FIRST_AGE || k.left) return false;
  for (const chain of CHILD_CHAINS) if (chain !== CHAINS.drugs && k[chain.what as 'school'] === undefined && inAges(chain, k.age)) return true;
  return false;
}

/** The names of a child's luck, made once: 100 lives ask for them thousands of times. */
const childKeys = new Map<string, string[]>();
function childKey(n: number, what: string): string {
  let keys = childKeys.get(what);
  if (!keys) childKeys.set(what, (keys = []));
  return (keys[n] ??= `child${n}/${what}`);
}

/** Something that happened this year. `from`: the level that it led away from. `key`: where it can ask for a decision. */
export type Happened = { moment: Moment; from?: number; who?: PersonId; key?: AskKey; why?: Why; not?: Ask['not']; refs?: Ref[] };

const levelIn = (chain: Chain, name: string | undefined): number | undefined => (name === undefined ? undefined : chain.levels.indexOf(name));
const nameIn = (chain: Chain, { level }: Held) => (level === undefined ? undefined : chain.levels[level]) as never;
const yesNo = (v: boolean | undefined) => (v === undefined ? undefined : v ? 'yes' : 'no');

/** A moment with a rate of its own (0 to 1) that nothing makes more or less likely. */
function plain(run: Run, out: Happened[], id: MomentId, luck: string, i: number, p: number, rate: LifeNumberId, group: string, tells: boolean, about: Pick<Happened, 'who' | 'key'>): boolean {
  if (run.d(luck, i) >= p) return false;
  const trail = tells ? newTrail() : undefined;
  if (trail) usually(trail, p, group, numbers(rate));
  out.push({ moment: momentOf(id), ...about, why: because(trail, p) });
  return true;
}

/** The reader's year: how they feel, and how they and their partner get on. Called once it is settled who is still there. */
export function rememberYou(run: Run, s: State, was: Before, i: number, tells: boolean): Happened[] {
  const out: Happened[] = [];
  const lonely = +(run.c.start?.lonely !== undefined);
  const origin = tells ? ofReader(run, { ...s, ...was, i }) : choice;
  const { age, education, debts, closeness, older } = was;
  const group: Known = { age, education };
  const of = groupFlows(run, group);
  /** Nothing happens to it this year, whatever else is known. */
  const quiet = (chain: Chain, now: number | undefined, since: number, more: number) => now !== undefined && isQuiet(flowIn(of, run, chain, group, more), chain.levels.length - 1, run.d(chain.what, i), i - since, now);
  if (s.partner && was.partner && s.partnerN === was.partnerN) {
    const who: PersonId = `partner${s.partnerN}`;
    const care = asLevel(s, 'care', ['talkOfBreak', 'partnerMetSomeone', 'argueMore']);
    let whose: Whose | undefined;
    const us = () => (whose ??= {
      known: { age, education, jobless: was.jobless === undefined ? undefined : was.jobless ? 'yes' : 'no', debts, mood: was.mood, baby: was.baby ? 'yes' : 'no', closeness, outside: was.outside, care: care?.care },
      beliefs: was.ofUs || was.beliefs ? { ...was.ofUs, ...was.beliefs } : undefined, group, more: older, origin, i, since: s.partnerFrom,
    });
    const beliefs: Beliefs = {};
    const ofUs = (what: 'closeness' | 'outside', part: number) => {
      const level = levelIn(CHAINS[what], was[what]);
      if (!care && quiet(CHAINS[what], level, s.partnerFrom, older)) return was[what] as never;
      const moved = move(run, CHAINS[what], what, i, { level, belief: was.ofUs?.[what] }, us(), care, part, tells);
      if (moved.moment) out.push({ moment: moved.moment, from: moved.from, who, why: moved.why, ...(moved.moment.asks ? { key: moved.moment.id } : {}) });
      if (moved.belief) beliefs[what] = moved.belief;
      return nameIn(CHAINS[what], moved);
    };
    s.closeness = ofUs('closeness', 1);
    if (!leavesOut(run.c, CHAINS.outside.topic)) {
      // Half of it is the partner's: whether the reader sees someone is theirs to decide. In the 100 lives people do as often as they do.
      s.outside = ofUs('outside', run.ordinary ? 1 : 0.5);
      if (s.outside === 'yes' && was.outside !== 'yes') s.partnerSees = !run.ordinary || partnersDoing(run, i);
      if (answerTo(s, 'someoneInterested') === 'see') {
        if (s.outside !== 'yes') s.partnerSees = false;
        s.outside = 'yes';
        beliefs.outside = undefined;
      } else if (!run.ordinary && s.outside !== 'yes') plain(run, out, 'someoneInterested', 'someoneInterested', i, run.n('moment.someoneInterested') / 100, 'moment.someoneInterested', 'people in a couple', tells, { who, key: 'someoneInterested' });
    }
    // The 100 lives marry at this rate (step.ts); the reader is asked. That it comes shows who they are, also where they have married already.
    if (!run.ordinary && s.married === 'yes' && s.weds === false) s.weds = run.d('wedding', i) < run.n(weddingId(age)) / 100;
    if (!run.ordinary && s.married === 'no' && plain(run, out, 'wedding', 'wedding', i, run.n(weddingId(age)) / 100, weddingId(age), `unmarried couples ${OF_AGE(age)}`, tells, { who, key: 'wedding' })) s.weds = true;
    s.ofUs = beliefs.closeness || beliefs.outside ? beliefs : undefined;
  }
  // Some couples marry as they move in together. In the 100 lives they are married from the first day, and pay for it in the year after; the reader is asked.
  if (s.partner && s.partnerN !== was.partnerN && plain(run, out, 'wedding', 'wedAtOnce', i, run.n('moment.wedAtOnce') / 100, 'moment.wedAtOnce', 'new couples', tells, { who: `partner${s.partnerN}`, key: 'wedding' })) Object.assign(s, run.ordinary ? { weds: true, married: 'yes', owesWedding: true } : { weds: true });
  const mood = levelIn(CHAINS.mood, was.mood);
  if (!leavesOut(run.c, CHAINS.mood.topic) && !quiet(CHAINS.mood, mood, 0, lonely)) {
    // It weighs on the one who finds out that the other sees someone; of the one who does nothing was found, and as long as nobody knows it cannot.
    const foundOut = !was.partner || leavesOut(run.c, CHAINS.outside.topic) ? undefined : was.outside === 'yes' && was.partnerSees ? 'yes' : 'no';
    // Of someone who did not say whether they are ill: as likely as it was for others of their age in 2026. What begins in this life is known.
    const illBefore = was.sick === undefined ? illShare(run, run.c.gender, run.c.age) : undefined;
    const you: Whose = {
      known: { age, education, out: was.out ? 'yes' : 'no', parted: yesNo(was.parted), sick: yesNo(was.sick), lonely: run.c.start?.lonely, debts, spare: was.spare, closeness: was.partner ? closeness : undefined, outside: foundOut },
      beliefs: was.ofUs?.closeness || illBefore !== undefined ? { closeness: was.ofUs?.closeness, sick: illBefore === undefined ? undefined : [1 - illBefore, illBefore] } : undefined, group, more: lonely, origin, i, since: 0,
    };
    const moved = move(run, CHAINS.mood, 'mood', i, { level: mood, belief: was.beliefs?.mood }, you, undefined, 1, tells);
    if (moved.moment) out.push({ moment: moved.moment, from: moved.from, why: moved.why });
    s.mood = nameIn(CHAINS.mood, moved);
    s.beliefs = moved.belief && { mood: moved.belief };
  }
  return out;
}

/* ---------------------------------------------------------------- the children */

/** The year of every child under 19, before they get a year older: `growUp` then goes by what it brought. Those who live with their other parent have the same moments. */
export function rememberChildren(run: Run, s: State, was: Before, i: number, tells: boolean): Happened[] {
  const out: Happened[] = [];
  if (s.grown.some((g) => g.expects)) s.grown = s.grown.map((g) => (g.expects ? { ...g, expects: undefined, baby: babyOf(s, g, g.lives === 'withYou') } : g));
  const year = (home: boolean) => (k: Kid): Kid => (k.age < FIRST_MOMENT - 1 ? k : childsYear(run, s, was, i, k, home, out, tells));
  if (s.kids.length > 0) s.kids = s.kids.map(year(true));
  if (s.away.length > 0) s.away = s.away.map(year(false));
  return out;
}
const FIRST_MOMENT = Math.min(...MOMENTS.flatMap((m) => (m.ages ? [m.ages[0]] : [])));

/** From which age on something can have to be decided that changes this life. */
const FIRST_DECISION = Math.min(...(['whichSchool', 'wantsToQuit', 'teenParent'] as const).map((id) => momentOf(id).ages![0]));

/** The baby they expected is there. Nobody knows how often parents take it in, so without an answer it lives with the young parents and the other family. */
const babyOf = (s: State, k: Kid, home: boolean) => ({ born: s.i, home: home && answerTo(s, askKey('teenParent', k.n)) === 'helpBaby' });

function childsYear(run: Run, s: State, was: Before, i: number, k: Kid, atHome: boolean, out: Happened[], tells: boolean): Kid {
  const age = k.age + 1;
  // Copied only where something changes: in the 100 lives most years change nothing here.
  let next: Kid = k.beliefs ? { ...k, beliefs: undefined } : k;
  const change = <F extends keyof KidMemory>(what: F, to: Kid[F]) => {
    if (next === k) next = { ...k };
    next[what] = to;
  };
  /** Nobody reads the moments of the 100 lives. */
  const tell = (happened: Omit<Happened, 'who'>) => void (run.ordinary || out.push({ ...happened, who: `child${k.n}` }));
  const group = schoolingOf({ own: was.education, other: k.theirs, two: k.two });
  const kept = groupFlows(run, group);
  let whose: ReturnType<typeof ofChild> | undefined;
  const who = () => (whose ??= ofChild(run, was, k, i, atHome, group));

  let beliefs: Beliefs | undefined;
  for (const chain of CHILD_CHAINS) {
    const what = chain.what as (typeof OF_CHILD)[number];
    if (k.left && AT_SCHOOL.includes(what)) continue;
    // Drugs make nothing else in the model more likely, so the 100 lives go without.
    if (run.ordinary && what === 'drugs') continue;
    if (!inAges(chain, age)) {
      // How they did at school still counts at 19, for what comes after it.
      if (what !== 'school') { if (k[what] !== undefined) change(what, undefined); }
      else if (k.beliefs?.school) (beliefs ??= {}).school = k.beliefs.school;
      continue;
    }
    // In the year in which they come to the first age of it, nobody knows yet.
    if (!inAges(chain, k.age) || leavesOut(run.c, chain.topic)) continue;
    const since = Math.max(0, i - (k.age - chain.ages![0]));
    const answer = s.asks.length > 0 ? answerAbout(s, chain, k.n) : undefined;
    const more = Math.max(0, TEENS - (k.age - (i - since)));
    const level = levelIn(chain, k[what]);
    if (level !== undefined && !answer && isQuiet(flowIn(kept, run, chain, group, more), chain.levels.length - 1, run.d(childKey(k.n, what), i), i - since, level)) continue;
    const moved = move(run, chain, childKey(k.n, what), i, { level, belief: k.beliefs?.[what] }, { ...who(), since, more }, answer, 1, tells);
    if (moved.moment) {
      tell({ moment: moved.moment, from: moved.from, why: moved.why, ...(moved.moment.asks ? { key: askKey(moved.moment.id, k.n) } : {}) });
      change(what, nameIn(chain, moved));
      if (what === 'school') change('schoolLived', true);
    }
    if (moved.belief) (beliefs ??= {})[what] = moved.belief;
  }
  if (beliefs) change('beliefs', beliefs);
  if (run.ordinary && age < FIRST_DECISION) return next;

  // What was open at the start of the year.
  if (k.chooses) {
    const said = answerTo(s, askKey('whichSchool', k.n));
    change('chooses', undefined);
    change('track', said === 'theory' || said === 'trade' ? said : run.d(childKey(k.n, 'track'), i) < tradeShare(run, k, group) ? 'trade' : 'theory');
  }
  if (k.expects) {
    change('expects', undefined);
    change('baby', babyOf(s, k, atHome));
  }
  if (k.wants) {
    const quits = quitting(run, group, asLevel(s, 'forQuit', [askKey('wantsToQuit', k.n)]));
    const leaves = run.d(childKey(k.n, 'quits'), i) < quits.chance;
    change('wants', undefined);
    if (leaves) {
      change('left', { luck: run.d(childKey(k.n, 'workLeft'), i) });
      for (const gone of ['skips', 'bullied', 'track'] as const) change(gone, undefined);
    }
    tell({ moment: momentOf(leaves ? 'quitsSchool' : 'staysAtSchool'), why: tells ? quits.why(leaves) : undefined });
  }

  // What begins now.
  const aged = (id: MomentId) => age >= momentOf(id).ages![0] && age <= momentOf(id).ages![1];
  /** A moment with a rate of its own that the chance `of` moves. */
  const rated = (id: 'wantsToQuit' | 'teenParent', of: 'quit' | 'teenParent', rate: LifeNumberId, among: string): boolean => {
    if (!aged(id)) return false;
    const usual = run.n(rate) / 100;
    const u = run.d(childKey(k.n, id), i);
    if (u > usual * mostOf(run.ctx.numbers, of, group) * A_HAIR) return false;
    const { known, origin } = who();
    const chance = (why?: Trail) => withBeliefs(run, of, known, unsureIn(of, who()), (x) => chanceFor(run, of, x, usual, kept[of]), why, origin);
    const p = chance();
    if (u >= p) return false;
    const trail = tells ? newTrail() : undefined;
    if (trail) usually(trail, usual, among, numbers(rate));
    if (trail) chance(trail);
    tell({ moment: momentOf(id), key: askKey(id, k.n), why: because(trail, p), ...(id === 'teenParent' && !atHome ? { not: { helpBaby: 'Your child lives with their other parent.' } } : {}) });
    return true;
  };
  if (!next.left && !next.wants && rated('wantsToQuit', 'quit', 'moment.wantsToQuit', 'pupils of 15 to 18')) change('wants', true);
  if (!next.baby && !leavesOut(run.c, 'teenParent') && rated('teenParent', 'teenParent', 'moment.teenParent', 'young people of 15 to 19')) change('expects', true);
  if (aged('whichSchool')) {
    change('chooses', true);
    // The exam after eight classes is that of schools in Romania.
    if (!(atHome ? s.abroad : k.there)) tell({ moment: momentOf('whichSchool'), key: askKey('whichSchool', k.n), refs: numbers('share.track.trade'), ...(next.school === 'badly' ? { not: { theory: 'Its places go by the marks in the exam, and your child does badly at school.' } } : {}) });
  }
  // These two change nothing in the model, so the 100 lives go without.
  if (run.ordinary) return next;
  if (!next.left && aged('newFriends')) plain(run, out, 'newFriends', childKey(k.n, 'newFriends'), i, run.n('moment.newFriends') / 100, 'moment.newFriends', 'children at school', tells, { who: `child${k.n}` });
  if (!k.loved && aged('firstLove') && plain(run, out, 'firstLove', childKey(k.n, 'firstLove'), i, (notInLoveYet(run, k, i) * run.n('moment.firstLove')) / 100, 'moment.firstLove', 'teenagers of whom nobody knows that they have been in love', tells, { who: `child${k.n}` })) change('loved', true);
  return next;
}

/** What the reader did about what had begun in this child's life. */
function answerAbout(s: State, { down: [{ moment }] }: Chain, n: number): Known | undefined {
  return moment.asks?.factor && asLevel(s, moment.asks.factor, [askKey(moment.id, n)]);
}

/** Somebody who was in the middle of these years in 2026 may have been in love before: how likely it is that they have not, after every year here without a word of it. */
function notInLoveYet(run: Run, k: Kid, i: number): number {
  const before = k.born > 0 ? 0 : Math.max(0, k.age - i - momentOf('firstLove').ages![0]);
  if (before === 0) return 1;
  const not = 1 - run.n('moment.firstLove') / 100;
  const still = not ** (before + i);
  return still > 0 ? still / (still + 1 - not ** before) : 0;
}

/** Where the schooling of a child's parents is known from. */
const parentsOrigin = (run: Run, { education, ofTwo }: Known): Origin => schooling(run, education ?? (typeof ofTwo === 'string' ? ofTwo : undefined));

/** What a child's chances go by. Schooling is that of the parents. */
function ofChild(run: Run, was: Before, k: Kid, i: number, atHome: boolean, group: Known): Omit<Whose, 'since' | 'more'> {
  // How their parents get on. Whoever lives with one of the two, with a new partner or without, has parents who live apart, unless one died.
  const both = atHome && k.two && k.ours && was.partner;
  const shares = both && was.closeness === undefined ? (was.ofUs?.closeness ?? flowsOf(run, CHAINS.closeness, { age: was.age, education: was.education }, was.older).shares) : undefined;
  const home = k.lost || shares ? undefined : !both ? 'parted' : was.closeness === 'close' ? 'calm' : 'tense';
  const parents = parentsOrigin(run, group);
  return {
    known: { ...group, home, school: k.school, near: k.near, company: k.company, skips: k.skips, bullied: k.bullied },
    beliefs: k.beliefs, group, i,
    origin: (f) => (f === 'education' ? parents(f) : f === 'school' && !k.schoolLived ? 'you' : 'life'),
    ...(shares ? { home: { factor: 'home' as const, shares: [shares[0], shares[1] + shares[2], 0], what: 'parents who live together' } } : {}),
  };
}

/** Whoever does badly at school gets no place at one that leads to university. Over all children the share of trade schools stays what it is. */
function tradeShare(run: Run, { school }: Kid, group: Known): number {
  const all = run.n('share.track.trade') / 100;
  if (school === undefined) return all;
  const badly = flowsOf(run, CHAINS.school, bare(group)).shares[2];
  return school === 'badly' ? 1 : Math.max(0, (all - badly) / (1 - badly));
}

/** Of someone who wanted to leave school: whether they do. `group`: the schooling of their parents. `answer`: what those did. */
function quitting(run: Run, group: Known, answer: Known | undefined): { chance: number; why: (leaves: boolean) => Why } {
  const usual = run.n('moment.quits') / 100;
  const parents = parentsOrigin(run, group);
  const origin: Origin = (f) => (f === 'education' ? parents(f) : 'choice');
  const chance = (trail?: Trail) => withBeliefs(run, 'quits', { ...group, forQuit: answer?.forQuit }, [], (x) => chanceAfter(run.ctx.numbers, 'quit', 'quits', x, usual, MOST), trail, origin);
  const p = chance();
  const why = (leaves: boolean): Why => {
    const trail = newTrail();
    usually(trail, leaves ? usual : 1 - usual, 'pupils who want to leave school', numbers('moment.quits'));
    chance(trail);
    // Each step as it moves staying.
    let now = usual;
    if (!leaves) {
      trail.steps = trail.steps.map((x) => {
        const before = now;
        now *= x.times;
        return { ...x, times: (1 - now) / (1 - before) };
      });
    }
    return because(trail, leaves ? p : 1 - p)!;
  };
  return { chance: p, why };
}

/* ---------------------------------------------------------------- what is asked and told */

/** Which questions come first where a year has more than it may ask: our order, by how much in the model hangs on them. */
const FIRST: readonly MomentId[] = ['talkOfBreak', 'teenParent', 'wantsToQuit', 'partnerMetSomeone', 'usesDrugs', 'badCompany', 'skipsSchool', 'bullied', 'whichSchool', 'argueMore', 'marksFall', 'wedding', 'someoneInterested'];
const MOST_ASKS = 2;

/**
 * The year's questions, two at most, and its events. Questions about how the two get on share their answers, so of these there is one.
 * A wedding always has its place: of anything else that is not asked the average goes on, but without the question there is no wedding.
 */
export function askAndTell(run: Run, s: State, all: readonly Happened[], ev: Events): void {
  s.answers = undefined;
  // The last year has no way out, so it asks for nothing.
  const can = run.ordinary || s.i >= LAST ? [] : all.filter((h) => h.key && (h.moment.about !== 'couple' || s.partner)).sort((a, b) => FIRST.indexOf(a.moment.id) - FIRST.indexOf(b.moment.id));
  const care = can.find((h) => h.moment.asks!.factor === 'care');
  const isWedding = (h: Happened) => h.key === 'wedding';
  const open = can.filter((h) => h === care || h.moment.asks!.factor !== 'care');
  const asked = [...open.filter(isWedding), ...open.filter((h) => !isWedding(h))].slice(0, MOST_ASKS);
  s.asks = can.length === 0 ? NO_ASKS : open.filter((h) => asked.includes(h)).map(({ key, moment, who, not }): Ask => {
    const no = { ...tooDear(run, s, moment), ...not };
    return { key: key!, moment: moment.id, ...(who ? { who } : {}), ...(Object.keys(no).length > 0 ? { not: no } : {}) };
  });
  if (!ev) return;
  if (all.length === 0) return;
  const people = [...s.kids, ...s.away, ...s.grown].map(({ n, age }) => ({ n, id: `child${n}`, role: 'child', age })).sort((a, b) => a.n - b.n);
  for (const { moment, from, who, key, why, refs } of all) {
    const level = 'remembers' in moment.how && from !== undefined ? CHAINS[moment.how.remembers].levels[from] : undefined;
    ev.push({
      kind: 'moment', moment: moment.id, text: saying((level && moment.saysFrom?.[level]) || moment.says, people, who), turning: key !== undefined && s.asks.some((a) => a.key === key),
      refs: refs ?? why?.refs ?? [], ...(who ? { who: [who] } : {}), ...(why ? { why } : {}),
    });
  }
}
const NO_ASKS: readonly Ask[] = [];
/** The answers they cannot pay for, with the reason: the same test as for a change they choose. */
const tooDear = (run: Run, s: State, moment: Moment): Ask['not'] =>
  Object.fromEntries(moment.asks!.answers.flatMap(({ id, cost, paid }) => {
    const no = cost && whyNotPaid(run, s, cost, undefined, paid);
    return no ? [[id, no.text]] : [];
  }));
