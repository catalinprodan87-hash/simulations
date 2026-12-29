/* The life model: one life year by year, 100 lives like it, and what an action changes over 100 lives. */
import type { Year } from '../../data/schema';
import { FIRST_YEAR, LAST_YEAR } from '../../data/schema';
import { score } from '../meters';
import type { ActionId, LifeNumberId } from '../numbers';
import { MATTERS, type Character, type Choices, type Hundred, type Life, type LifeContext, type LifeEvent, type LifeView, type Matter, type Tally, type YearRecord } from '../types';
import { rounded } from '../words';
import { LAST, newRun, yearOf, type State } from './state';
import { stateAt } from './run';
import { step } from './step';
import { start, viewOf } from './view';
import { whyNot } from './act';

const LIVES = 100;

/** The reader's life from 2026 to `year`. A choice for a year shows from the next one on. */
export function liveTo(life: Life, ctx: LifeContext, choices: Choices, year: Year): YearRecord[] {
  const run = newRun(life.character, ctx, life.seed, false);
  const s = start(run);
  const out: YearRecord[] = [{ view: viewOf(run, s), events: [] }];
  while (s.i < Math.min(LAST, year - FIRST_YEAR)) {
    const events: LifeEvent[] = [];
    const action = step(run, s, choices[yearOf(s.i)], events);
    out.push({ view: viewOf(run, s), events, ...(action ? { action } : {}) });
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

/** One life from `from` to 2040, one view a year for as long as it lasts. */
function ahead(character: Character, ctx: LifeContext, seed: string, from: State, action: ActionId | undefined): LifeView[] {
  const run = newRun(character, ctx, seed, true);
  const s = { ...from };
  const views: LifeView[] = [];
  while (s.alive && s.i < LAST) {
    step(run, s, s.i === from.i ? action : undefined, undefined);
    if (s.alive) views.push(viewOf(run, s));
  }
  return views;
}

/** The same 100 pasts and futures without the action; kept for the next action of the same person and year. */
let kept: { key: string; ctx: LifeContext; from: State; possible: (id: ActionId) => boolean; without: LifeView[][] } | undefined;

function withoutAction(life: Life, ctx: LifeContext, choices: Choices, year: Year) {
  const key = JSON.stringify([life, Object.entries(choices).filter(([y]) => Number(y) < year), year]);
  if (kept?.key === key && kept.ctx === ctx) return kept;
  const { run, state } = stateAt(life, ctx, choices, year);
  const without = Array.from({ length: LIVES }, (_, k) => ahead(life.character, ctx, `${life.seed}~${k}`, state, undefined));
  kept = { key, ctx, from: state, possible: (id) => whyNot(run, state, id) === null, without };
  return kept;
}

export type Tried = {
  tally: Tally;
  byMatter: Partial<Record<Matter, Tally>>;
  /**
   * Average difference in savings in 2040 (euros of 2026, rounded for reading; below zero = less saved or more owed), over the lives
   * that reach 2040. It shows the other side of buying and selling: a deposit and the sale of a home move money between savings
   * and the home, so the money score leaves them out.
   */
  savings: number;
};

/**
 * The reader's life up to `year`, then 100 ways it can go on, each with and without the action and with the same luck.
 * For every chosen thing the average over the years left is compared; see LITTLE for what counts as a change.
 */
export function tryAction(life: Life, ctx: LifeContext, choices: Choices, year: Year, action: ActionId): Tried {
  const { from, possible, without } = withoutAction(life, ctx, choices, year);
  const matters = life.character.matters;
  const byMatter: Partial<Record<Matter, Tally>> = Object.fromEntries(matters.map((m) => [m, none()]));
  const tally = none();
  let saved = 0;
  let reached = 0;
  const can = possible(action);
  const applies = new Set<Matter>();
  for (let k = 0; k < LIVES; k++) {
    const a = without[k];
    const b = can ? ahead(life.character, ctx, `${life.seed}~${k}`, from, action) : a;
    const [endA, endB] = [a.at(-1), b.at(-1)];
    if (endA?.year === LAST_YEAR && endB?.year === LAST_YEAR) {
      saved += endB.money.savings - endA.money.savings;
      reached++;
    }
    let sum = 0;
    for (const m of matters) {
      const change = changeIn(m, a, b, ctx.numbers[LITTLE[m]].mid);
      if (change !== null) applies.add(m);
      const better = Math.sign(change ?? 0);
      count(byMatter[m]!, better);
      sum += better;
    }
    count(tally, sum);
  }
  // Work means nothing to someone who is retired in all 100 lives: no result rather than "changed little".
  for (const m of matters) if (!applies.has(m)) delete byMatter[m];
  return { tally, byMatter, savings: reached > 0 ? rounded(saved / reached) : 0 };
}

/** Average difference in a score over the years in which it applies to both lives; 0 when smaller than `little`, null without such years. */
function changeIn(m: Matter, without: LifeView[], withIt: LifeView[], little: number): number | null {
  let sum = 0;
  let years = 0;
  for (let y = 0; y < Math.min(without.length, withIt.length); y++) {
    const a = score(m, without[y]);
    const b = score(m, withIt[y]);
    if (a === null || b === null) continue;
    sum += b - a;
    years++;
  }
  if (years === 0) return null;
  const mean = sum / years;
  return Math.abs(mean) >= little && mean !== 0 ? mean : 0;
}
