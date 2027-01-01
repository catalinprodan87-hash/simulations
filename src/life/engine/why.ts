/*
 * "Why?": how likely something was, and what made it so. A trail is handed to the calculation of a chance (chances.ts) and filled by it
 * on the way, so what is told is the calculation itself and never a second one. Only the reader's own life leaves one: nobody reads those
 * of the 100 lives.
 */
import { CHANCES, FACTORS, type Chance, type Education, type Factor } from '../factors';
import { chanceOf, factorSteps, type Known } from '../odds';
import type { Ref, Why, WhyStep } from '../types';
import { numbers } from '../words';
import type { Run, State } from './state';

export type Trail = Omit<Why, 'chance'>;
export const newTrail = (): Trail => ({ usual: 0, who: '', refs: [], steps: [] });
/** `usual`: a share from 0 to 1. */
export const usually = (t: Trail, usual: number, who: string, refs: Ref[]): void => void Object.assign(t, { usual: 100 * usual, who, refs });
/** What changes nothing is no step. */
export const stepped = (t: Trail, what: string, times: number, from: WhyStep['from'], refs: Ref[]): void => {
  if (Math.abs(times - 1) > 1e-9) t.steps.push({ what, times, refs, from });
};
export const because = (t: Trail | undefined, chance: number): Why | undefined => t && { ...t, chance: 100 * chance };

const sameRef = (a: Ref, b: Ref) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Two or more things told in one sentence, each with luck of its own. Where all of them were as likely, for the same reasons, that is the
 * chance of each; else it is how likely it was that all of them happen, and `who` says so.
 */
export function together(all: readonly Why[], who: string): Why | undefined {
  const [first] = all;
  if (all.every((w) => w.usual === first.usual && w.chance === first.chance && w.steps.length === first.steps.length)) return first;
  const share = (of: (w: Why) => number) => 100 * all.reduce((product, w) => (product * of(w)) / 100, 1);
  return { usual: share((w) => w.usual), who, refs: all.flatMap((w) => w.refs).filter((x, k, refs) => refs.findIndex((y) => sameRef(x, y)) === k), steps: all.flatMap((w) => w.steps), chance: share((w) => w.chance) };
}

/** Whether a level is what they told, or came from this life: for the reader, and for the partner, of whom only a job that began in this life is not told. */
export type Origin = (factor: Factor) => WhyStep['from'];
export const ofReader = (run: Run, s: State): Origin => (factor) => {
  switch (factor) {
    case 'education': return s.education === run.c.start?.education ? 'you' : 'life';
    case 'tenure': return s.jobYears === null ? 'life' : s.jobFrom;
    case 'debts': return s.debtsFrom;
    case 'jobless': return s.i === 0 ? 'you' : 'life';
    case 'together': return s.partnerFrom === 0 && s.coupleYears !== null ? 'you' : 'life';
    case 'closeness': return s.partnerFrom === 0 && s.closeness === run.c.start?.closeness ? 'you' : 'life';
    case 'married': return s.partnerFrom === 0 && (s.choseWedding ?? s.married) === run.c.start?.married ? 'you' : 'life';
    case 'mood': return s.mood === run.c.start?.mood ? 'you' : 'life';
    case 'sick': return run.c.ill ? 'you' : 'life';
    case 'outside': case 'out': case 'parted': case 'spare': case 'baby': return 'life';
    case 'care': return 'choice';
    default: return 'you';
  }
};
export const ofPartner: Origin = (factor) => (factor === 'tenure' ? 'life' : 'you');
const told: Origin = () => 'you';
/** Schooling is told, of the reader or of a partner, but for a degree from studies that ended here. */
export const schooling = (run: Run, education: Education | undefined): Origin => (factor) => (factor !== 'education' || [run.c.start?.education, run.c.start?.partnerEducation].includes(education) ? 'you' : 'life');

/**
 * What a chance comes to with all that is known of someone, and a step for each part of it. `of`: the chance, given what is known. It is
 * asked once for the life, and for "Why?" again with one answer more each time.
 */
export function withKnown(run: Run, chance: Chance, known: Known, of: (known: Known) => number, why?: Trail, origin: Origin = told): number {
  if (why) {
    for (const { factor, what, times, ids } of factorSteps(run.ctx.numbers, chance, known, of)) stepped(why, what, times, origin(factor), numbers(...ids));
  }
  return of(known);
}

/** The same for a chance that everybody of their age has at `usual`: no higher than `limit`, and over everybody still `usual` (odds.ts). */
export const oddsOf = (run: Run, chance: Chance, known: Known, usual: number, limit: number, why?: Trail, origin?: Origin): number =>
  why ? withKnown(run, chance, known, (k) => chanceOf(run.ctx.numbers, chance, k, usual, limit), why, origin) : chanceOf(run.ctx.numbers, chance, known, usual, limit);

/**
 * Something a life does not know of somebody, after years that showed no sign of it: how likely each level of the factor now is (see
 * memory.ts). `what`: how "Why?" tells it.
 */
export type Unsure = { factor: Factor; shares: readonly number[]; what: string };
/** The factors that the life has a belief about, of those that move this chance. */
export const unsureOf = (chance: Chance, beliefs: Partial<Record<Factor, readonly number[]>> | undefined): Unsure[] =>
  beliefs === undefined ? NOTHING : (CHANCES[chance].factors as readonly Factor[]).flatMap((factor) => (beliefs[factor] ? [{ factor, shares: beliefs[factor], what: `no sign so far of ${SIGNS[factor]}` }] : []));
const NOTHING: Unsure[] = [];
const SIGNS: Partial<Record<Factor, string>> = {
  closeness: 'arguing often', outside: 'someone else', sick: 'a long-lasting illness', mood: 'feeling low', school: 'falling marks', near: 'finding it hard to talk', company: 'bad company', skips: 'skipping school', bullied: 'bullying', drugs: 'drugs',
};

/** The chance over everything that it could be, each as likely as the life believes. */
function mixed(known: Known, unsure: readonly Unsure[], of: (known: Known) => number, from = 0): number {
  if (from >= unsure.length) return of(known);
  const { factor, shares } = unsure[from];
  return shares.reduce((sum, share, l) => (share > 0 ? sum + share * mixed({ ...known, [factor]: FACTORS[factor].levels[l] }, unsure, of, from + 1) : sum), 0);
}

/** `withKnown`, where some of it is not known but believed: a step for each of these too. */
export function withBeliefs(run: Run, chance: Chance, known: Known, unsure: readonly Unsure[], of: (known: Known) => number, why?: Trail, origin?: Origin): number {
  if (!why) return unsure.length === 0 ? of(known) : mixed(known, unsure, of);
  let before = withKnown(run, chance, known, of, why, origin);
  unsure.forEach(({ what }, k) => {
    const now = mixed(known, unsure.slice(0, k + 1), of);
    if (before > 0) stepped(why, what, now / before, 'life', []);
    before = now;
  });
  return before;
}
