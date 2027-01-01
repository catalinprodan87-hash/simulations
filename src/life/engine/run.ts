import { FIRST_YEAR, type Year } from '../../data/years';
import { chosenIn } from '../choices';
import type { Choices, Life, LifeContext } from '../types';
import { LAST, newRun, yearOf, type Run, type State } from './state';
import { step } from './step';
import { lifePath } from '../worlds';
import { start } from './view';

/** What they plan to save from the year that begins now, when they said so; else the plan before goes on. A plan of a year works on the way out of it, like a choice. */
export const holdPlan = ({ plans }: Life, s: State): void => void (s.plan = plans?.[yearOf(s.i)] ?? s.plan);

/** The state of the reader's life at the start of a year, for asking what is possible. */
export function stateAt(life: Life, ctx: LifeContext, choices: Choices, year: Year): { run: Run; state: State } {
  const run = newRun(life.character, ctx, life.seed, false, undefined, lifePath(life, ctx));
  const s = start(run);
  holdPlan(life, s);
  while (s.i < Math.min(LAST, year - FIRST_YEAR)) {
    step(run, s, chosenIn(choices, yearOf(s.i))[0], undefined);
    holdPlan(life, s);
  }
  return { run, state: s };
}
