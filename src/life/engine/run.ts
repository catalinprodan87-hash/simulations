import { FIRST_YEAR, type Year } from '../../data/schema';
import type { Choices, Life, LifeContext } from '../types';
import { LAST, newRun, yearOf, type Run, type State } from './state';
import { step } from './step';
import { start } from './view';

/** The state of the reader's life at the start of a year, for asking what is possible. */
export function stateAt(life: Life, ctx: LifeContext, choices: Choices, year: Year): { run: Run; state: State } {
  const run = newRun(life.character, ctx, life.seed, false);
  const s = start(run);
  while (s.i < Math.min(LAST, year - FIRST_YEAR)) step(run, s, choices[yearOf(s.i)], undefined);
  return { run, state: s };
}
