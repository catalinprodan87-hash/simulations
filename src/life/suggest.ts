/* The suggestions of a year: every possible action tried on the 100 lives, and the ones that help most often. */
import type { Year } from '../data/schema';
import { optionsIn } from './actions';
import { andIf, eachWay, hundred, tryAction, trySet } from './engine';
import { isMove, type ActionId } from './numbers';
import type { AndIf, Character, Choices, Life, LifeContext, Suggestion, WorldId } from './types';

export const MOST_SUGGESTIONS = 3;
/** How many more of the 100 lives a change must help than hurt: with only 100 lives, a smaller gap says little. */
export const CLEAR_GAP = 5;

/**
 * Only actions that clearly help more lives than they hurt, ordered by the plain average over the chosen things of (helped - hurt).
 * The number of chosen things is the same for every action of a person, so the sum gives the same order as the average.
 * Between equal results the larger average change comes first (`Tried.change`); only when that is equal too, the order in which the
 * actions came. Of the moves to another neighbourhood only the first counts: the five are one kind of change, and a reader who gets
 * three of them sees no other.
 */
export function best(tried: Suggestion[]): Suggestion[] {
  const sum = (s: Suggestion) => Object.values(s.byMatter).reduce((all, t) => all + t.helped - t.hurt, 0);
  const ordered = tried
    .filter((s) => s.tally.helped - s.tally.hurt >= CLEAR_GAP)
    .sort((a, b) => sum(b) - sum(a) || (b.change ?? 0) - (a.change ?? 0));
  const move = ordered.find((s) => isMove(s.id));
  return ordered.filter((s) => s === move || !isMove(s.id)).slice(0, MOST_SUGGESTIONS);
}

/** Each one a single change, beside what `choices` has for the year already. */
export function suggest(life: Life, ctx: LifeContext, choices: Choices, year: Year): Suggestion[] {
  return best(
    optionsIn(life, ctx, choices, year)
      .filter((o) => o.possible && !o.chosen)
      .map((o) => ({ id: o.id, ...tryAction(life, ctx, choices, year, o.id) })),
  );
}

/** One piece of work for the lives client, small enough to do between two frames: one action, all the changes of a year, one "and if?", one decision seen each way, or the 100 lives. */
export type Question =
  | { kind: 'try'; future: WorldId; life: Life; choices: Choices; year: Year; action: ActionId }
  | { kind: 'set'; future: WorldId; life: Life; choices: Choices; year: Year }
  | { kind: 'eachWay'; future: WorldId; life: Life; choices: Choices; year: Year; action: ActionId }
  | { kind: 'andIf'; future: WorldId; life: Life; choices: Choices; now: Year; q: AndIf }
  | { kind: 'hundred'; future: WorldId; character: Character };

/** The same calculation in the worker and in the page. */
export const answer = (q: Question, ctx: LifeContext) =>
  q.kind === 'try' ? tryAction(q.life, ctx, q.choices, q.year, q.action)
  : q.kind === 'set' ? trySet(q.life, ctx, q.choices, q.year)
  : q.kind === 'eachWay' ? eachWay(q.life, ctx, q.choices, q.year, q.action)
  : q.kind === 'andIf' ? andIf(q.life, ctx, q.choices, q.now, q.q)
  : hundred(q.character, ctx);
