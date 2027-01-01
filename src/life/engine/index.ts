/* The life model: one life year by year, 100 lives like it, and what an action changes over 100 lives. */
import { FIRST_YEAR, LAST_YEAR, type Year } from '../../data/years';
import { beforeYear, chosenIn, planned } from '../choices';
import { score } from '../meters';
import type { ActionId, LifeNumberId } from '../numbers';
import { MATTERS, type AndIf, type Character, type Choices, type Hundred, type Life, type LifeContext, type LifeEvent, type LifeView, type Matter, type Tally, type YearRecord } from '../types';
import { numbers, rounded } from '../words';
import { lifePath, pathOf } from '../worlds';
import { helpNowId } from './chances';
import { LAST, PARENTS, newRun, yearOf, type Force, type Parents, type Run, type State } from './state';
import { holdPlan, stateAt } from './run';
import { step } from './step';
import { start, viewOf } from './view';
import { judge, whyNotAfter } from './chosen';

const LIVES = 100;

/** What makes it happen: on the way out of the year before. */
export const forceOf = ({ event, year }: AndIf): Force => ({ event, i: year - FIRST_YEAR - 1, done: false });

/**
 * The reader's life from 2026 to `year`. A choice for a year shows from the next one on. `q`: the same life if this happened, with all
 * its other luck; where the event had no place in it, it is the life itself.
 */
export const liveTo = (life: Life, ctx: LifeContext, choices: Choices, year: Year, q?: AndIf): YearRecord[] => lived(life, ctx, choices, year, q && forceOf(q));

/**
 * The reader's whole life if this happened. `place`: 'made' to happen, 'anyway' = it happens that year by itself, or 'none' = it cannot
 * happen that year; for the last two it is their life as it was.
 */
export function ifInLife(life: Life, ctx: LifeContext, choices: Choices, q: AndIf): { years: YearRecord[]; place: 'made' | 'anyway' | 'none' } {
  const force = forceOf(q);
  const years = lived(life, ctx, choices, LAST_YEAR, force);
  return { years, place: !force.done ? 'none' : force.anyway ? 'anyway' : 'made' };
}

function lived(life: Life, ctx: LifeContext, choices: Choices, year: Year, force: Force | undefined): YearRecord[] {
  const run = newRun(life.character, ctx, life.seed, false, undefined, lifePath(life, ctx));
  run.force = force;
  const s = start(run);
  holdPlan(life, s);
  // How things are in 2026, not news: a need that nobody was asked about.
  const today = PARENTS.filter((who) => s.parents[who]?.before).map((who): LifeEvent => ({
    kind: 'parentNeedsHelp', turning: false, text: `In this life your ${who} already needs help every day.`, refs: numbers(helpNowId(s.parents[who]!.age)), who: [who],
  }));
  const out: YearRecord[] = [{ view: viewOf(run, s), events: today }];
  while (s.i < Math.min(LAST, year - FIRST_YEAR)) {
    const events: LifeEvent[] = [];
    const [action, ...also] = step(run, s, chosenIn(choices, yearOf(s.i)), events);
    holdPlan(life, s);
    out.push({ view: viewOf(run, s), events, ...(s.flow ? { flow: s.flow } : {}), ...(action ? { action } : {}), ...(also.length > 0 ? { also } : {}), ...(s.asks.length > 0 ? { asks: [...s.asks] } : {}) });
  }
  return out;
}

/** 100 lives from 2026 with this person's data, making ordinary decisions as often as people do. */
export function hundred(character: Character, ctx: LifeContext): Hundred {
  const scores = Object.fromEntries(MATTERS.map((m) => [m, [] as number[]])) as Record<Matter, number[]>;
  const counts = { lostJobOnce: 0, ownHome: 0, abroad: 0, ill: 0, withPartner: 0, separatedOnce: 0, childBorn: 0, working: 0 };
  let died = 0;
  for (let k = 0; k < LIVES; k++) {
    const run = newRun(character, ctx, `h${k}`, true);
    const s = start(run);
    while (s.alive && s.i < LAST) step(run, s, undefined, undefined);
    if (!s.alive) {
      died++;
      continue;
    }
    const view = viewOf(run, s);
    for (const m of MATTERS) {
      const v = score(m, view);
      if (v !== null) scores[m].push(v);
    }
    counts.lostJobOnce += +s.lostJob;
    counts.ownHome += +(s.tenure === 'own' || s.tenure === 'loan');
    counts.abroad += +s.abroad;
    counts.ill += +s.ill;
    counts.withPartner += +s.partner;
    counts.separatedOnce += +s.separated;
    counts.childBorn += +s.childBorn;
    counts.working += +(s.status === 'working');
  }
  for (const m of MATTERS) scores[m].sort((a, b) => a - b);
  return { died, scores, counts };
}

/** Which `little.*` says how large a difference must be to count. */
export const LITTLE: Record<Matter, LifeNumberId> = {
  money: 'little.money', work: 'little.work', time: 'little.time', home: 'little.home', health: 'little.health',
  family: 'little.level', friends: 'little.level', learning: 'little.level', safety: 'little.level',
};

const none = (): Tally => ({ helped: 0, little: 0, hurt: 0 });
const count = (t: Tally, better: number) => void (better > 0 ? t.helped++ : better < 0 ? t.hurt++ : t.little++);

export type From = { life: Life; ctx: LifeContext; run: Run; state: State };

/**
 * One of the 100 ways the reader's life can go on: their state, all that has already shown itself in their life, and luck of its own.
 * A parent who already needs help stays in the situation the reader has chosen, with a change and without it; the draw of how often people
 * give it (`decideCare`) is for parents who start to need it later. A drawn world too is the reader's up to now, and then goes its own way.
 */
const oneOf = ({ life, ctx, run, state }: From, k: number) => ({ run: newRun(life.character, ctx, `${life.seed}~${k}`, true, run.seen, run.path && pathOf(ctx, `${life.seed}~${k}`, { path: run.path, until: state.i })), state: { ...state, parents: settled(state.parents) } });
const settled = ({ mother, father }: Parents): Parents => ({ ...(mother ? { mother: { ...mother, decided: mother.needs } } : {}), ...(father ? { father: { ...father, decided: father.needs } } : {}) });
/** The same from the life itself, for checks. */
export const aheadOf = (life: Life, ctx: LifeContext, choices: Choices, year: Year, k: number) => oneOf({ life, ctx, ...stateAt(life, ctx, choices, year) }, k);

/** That life to 2040, one view a year for as long as it lasts. `chosen`: what they change in its first year. */
export function ahead(from: From, k: number, chosen: ActionId | readonly ActionId[] | undefined, force?: Force): LifeView[] {
  const { run, state: s } = oneOf(from, k);
  run.force = force;
  const first = s.i;
  const views: LifeView[] = [];
  while (s.alive && s.i < LAST) {
    step(run, s, s.i === first ? chosen : undefined, undefined);
    if (s.alive) views.push(viewOf(run, s));
  }
  return views;
}

type Without = { key: string; ctx: LifeContext; from: From; /** What is chosen in the year, and holds in all of these lives. */ beside: readonly ActionId[]; possible: (id: ActionId) => boolean; without: LifeView[][] };
/** The same 100 pasts and futures without the action; kept for the next action of the same person and year. */
let kept: Without | undefined;

/** The changes that `choices` has for the year itself are made in all of them: what is tried is tried beside those. */
export function withoutAction(life: Life, ctx: LifeContext, choices: Choices, year: Year): Without {
  const beside = chosenIn(choices, year);
  const key = JSON.stringify([planned(life, year), beforeYear(choices, year), year, beside]);
  if (kept?.key === key && kept.ctx === ctx) return kept;
  const from: From = { life, ctx, ...stateAt(life, ctx, choices, year) };
  const without = Array.from({ length: LIVES }, (_, k) => ahead(from, k, beside));
  const before = judge(from.run, from.state, beside).after();
  kept = { key, ctx, from, beside, possible: (id) => whyNotAfter(from.run, from.state, before, id) === null, without };
  return kept;
}

export type Tried = {
  tally: Tally;
  byMatter: Partial<Record<Matter, Tally>>;
  /**
   * The average change over the 100 lives and over everything that matters to this person, in units of the smallest change that counts
   * (LITTLE), so that euros, hours and points can be added up. Above zero = closer. Only `best` uses it, between equal results.
   */
  change: number;
  /**
   * Average difference in what they own in 2040 (`wealthOf`; euros of 2026, rounded for reading; below zero = less), over the lives that
   * reach 2040. A deposit, a loan and the sale of a home only move money between savings and the home, so neither alone says who is
   * better off; the money score leaves both out.
   */
  wealth: number;
};

/** What the household owns: savings (below zero = owed) and what their home would sell for, before costs, less what is owed on it. */
export const wealthOf = ({ money, home }: LifeView): number => money.savings + (home.worth ?? 0) - (home.owed ?? 0);

/** One of the 100 ways a life can go on, with an action compared with the same life without it. */
export type Pair = {
  /** For each thing that matters: 1 closer, -1 further away, 0 little change, null when it means nothing for this life. */
  changes: Partial<Record<Matter, 1 | 0 | -1 | null>>;
  /** The size of each change in units of the smallest one that counts; 0 when the thing means nothing for this life. */
  sizes: Partial<Record<Matter, number>>;
  /** Difference in what they own in 2040, for lives that reach it. */
  wealth: number | null;
};

/** One life with something, `b`, beside the same life without it, `a`. */
export function compare(ctx: LifeContext, a: LifeView[], b: LifeView[], matters: readonly Matter[]): Pair {
  const [endA, endB] = [a.at(-1), b.at(-1)];
  const changes: Pair['changes'] = {};
  const sizes: Pair['sizes'] = {};
  for (const m of matters) {
    const little = ctx.numbers[LITTLE[m]].mid;
    const mean = meanChange(m, a, b);
    changes[m] = mean === null ? null : Math.abs(mean) < little || mean === 0 ? 0 : mean > 0 ? 1 : -1;
    sizes[m] = mean === null || little <= 0 ? 0 : mean / little;
  }
  return { changes, sizes, wealth: endA?.year === LAST_YEAR && endB?.year === LAST_YEAR ? wealthOf(endB) - wealthOf(endA) : null };
}

/**
 * The reader's life up to `year`, then 100 ways it can go on, each with and without the action and with the same luck. They are the same
 * person: what the reader's life has already shown of them stays, and what has not happened yet differs from life to life.
 * For every chosen thing the average over the years left is compared; see LITTLE for what counts as a change. Whatever else is chosen for
 * the year is made in both.
 */
export function pairs(life: Life, ctx: LifeContext, choices: Choices, year: Year, action: ActionId, matters: readonly Matter[]): Pair[] {
  return eachWithAndWithout(life, ctx, choices, year, action).map(([b, a]) => compare(ctx, a, b, matters));
}

/** The 100 lives with the change and without it. One already chosen keeps its place in the order of the year; one that is not possible changes nothing. */
export function eachWithAndWithout(life: Life, ctx: LifeContext, choices: Choices, year: Year, action: ActionId): [withIt: LifeView[], without: LifeView[]][] {
  const chosen = chosenIn(choices, year);
  const placed = chosen.includes(action);
  const { from, beside, possible, without } = withoutAction(life, ctx, placed ? { ...choices, [year]: chosen.filter((id) => id !== action) } : choices, year);
  const all = placed ? chosen : [...beside, action];
  const can = placed ? judge(from.run, from.state, chosen).changes.some((c) => c.id === action && !c.no) : possible(action);
  return without.map((a, k) => [can ? ahead(from, k, all) : a, a]);
}

/** `pairs`, counted for everything this person chose. */
export function tryAction(life: Life, ctx: LifeContext, choices: Choices, year: Year, action: ActionId): Tried {
  const { matters } = life.character;
  return tallied(pairs(life, ctx, choices, year, action, matters), matters);
}

/** All the changes chosen for a year together, compared with the same lives in which that year changes nothing. */
export function trySet(life: Life, ctx: LifeContext, choices: Choices, year: Year): Tried {
  const { matters } = life.character;
  const chosen = chosenIn(choices, year);
  const { from, without } = withoutAction(life, ctx, beforeYear(choices, year), year);
  return tallied(without.map((a, k) => compare(ctx, a, chosen.length > 0 ? ahead(from, k, chosen) : a, matters)), matters);
}

/** Pairs of lives, counted over the things that matter. */
export function tallied(all: Pair[], matters: readonly Matter[]): Tried {
  const byMatter: Partial<Record<Matter, Tally>> = {};
  const tally = none();
  const wealth: number[] = [];
  let sizes = 0;
  // Work means nothing to someone who is retired in all 100 lives: no result rather than "changed little".
  for (const m of matters) if (all.some((p) => p.changes[m] !== null)) byMatter[m] = none();
  for (const pair of all) {
    if (pair.wealth !== null) wealth.push(pair.wealth);
    count(tally, matters.reduce((sum, m) => sum + (pair.changes[m] ?? 0), 0));
    sizes += matters.reduce((sum, m) => sum + (pair.sizes[m] ?? 0), 0);
    for (const m of matters) if (byMatter[m]) count(byMatter[m], pair.changes[m] ?? 0);
  }
  return { tally, byMatter, change: matters.length > 0 && all.length > 0 ? sizes / all.length / matters.length : 0, wealth: wealth.length > 0 ? rounded(wealth.reduce((a, b) => a + b) / wealth.length) : 0 };
}

/** Average difference in a score over the years in which it applies to both lives; null without such years. */
function meanChange(m: Matter, without: LifeView[], withIt: LifeView[]): number | null {
  let sum = 0;
  let years = 0;
  for (let y = 0; y < Math.min(without.length, withIt.length); y++) {
    const a = score(m, without[y]);
    const b = score(m, withIt[y]);
    if (a === null || b === null) continue;
    sum += b - a;
    years++;
  }
  return years === 0 ? null : sum / years;
}

export { andIf, whyNotIf } from './andIf';
export { oddsNow, type Odds } from './oddsNow';
export { LARGE, eachWay, isLarge } from './eachWay';
