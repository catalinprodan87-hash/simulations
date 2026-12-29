/* The suggestions of a year: every possible action tried on the 100 lives, and the ones that help most often. */
import type { FutureId, Year } from '../data/schema';
import { optionsIn } from './actions';
import { hundred, tryAction } from './engine';
import type { ActionId } from './numbers';
import type { Character, Choices, Life, LifeContext, Suggestion } from './types';

export const MOST_SUGGESTIONS = 3;
/** How many more of the 100 lives a change must help than hurt: with only 100 lives, a smaller gap says little. */
export const CLEAR_GAP = 5;

/**
 * Only actions that clearly help more lives than they hurt, ordered by the plain average over the chosen things of (helped - hurt).
 * The number of chosen things is the same for every action of a person, so the sum gives the same order as the average.
 * Nothing else counts; ties keep the order in which the actions came.
 */
export function best(tried: Suggestion[]): Suggestion[] {
  const sum = (s: Suggestion) => Object.values(s.byMatter).reduce((all, t) => all + t.helped - t.hurt, 0);
  return tried
    .filter((s) => s.tally.helped - s.tally.hurt >= CLEAR_GAP)
    .sort((a, b) => sum(b) - sum(a))
    .slice(0, MOST_SUGGESTIONS);
}

export function suggest(life: Life, ctx: LifeContext, choices: Choices, year: Year): Suggestion[] {
  return best(
    optionsIn(life, ctx, choices, year)
      .filter((o) => o.possible)
      .map((o) => ({ id: o.id, ...tryAction(life, ctx, choices, year, o.id) })),
  );
}

/** One piece of work for the lives client, small enough to do between two frames: one action, or the 100 lives. */
export type Question =
  | { kind: 'try'; future: FutureId; life: Life; choices: Choices; year: Year; action: ActionId }
  | { kind: 'hundred'; future: FutureId; character: Character };

/** The same calculation in the worker and in the page. */
export const answer = (q: Question, ctx: LifeContext) =>
  q.kind === 'try' ? tryAction(q.life, ctx, q.choices, q.year, q.action) : hundred(q.character, ctx);
