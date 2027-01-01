import type { Year } from '../data/years';
import type { ActionId } from './numbers';
import type { Choices, Life, SavePlan } from './types';

/** What was chosen, or written, before a year: the only part of a life's choices that this year depends on. */
export const beforeYear = <T>(by: Partial<Record<Year, T>>, year: Year): Partial<Record<Year, T>> =>
  Object.fromEntries(Object.entries(by).filter(([y]) => Number(y) < year));

/** The changes chosen in a year, in the order in which they were chosen. */
export function chosenIn(choices: Choices, year: Year): readonly ActionId[] {
  const of = choices[year];
  return of === undefined ? [] : typeof of === 'string' ? [of] : of;
}

/** The life as a year knows it: without the plans for saving and the answers of later years. Those of the year itself work from there on. */
export function planned(life: Life, year: Year): Life {
  if (!life.plans && !life.answers) return life;
  const { plans = {}, answers = {}, ...bare } = life;
  const [kept, said] = [beforeYear(plans, year + 1), beforeYear(answers, year + 1)];
  return { ...bare, ...(Object.keys(kept).length > 0 ? { plans: kept } : {}), ...(Object.keys(said).length > 0 ? { answers: said } : {}) };
}

/** The same person with the same luck, in the same world, who changes nothing: no plans for saving and no answers either. */
export function unchanged({ plans: _made, answers: _said, ...life }: Life): Life {
  return life;
}

/** The plan for saving that holds in a year: the last one made by then. */
export function planIn({ plans }: Life, year: Year): SavePlan {
  const years = Object.keys(plans ?? {}).map(Number).filter((y) => y <= year);
  return years.length > 0 ? plans![Math.max(...years)]! : 'usual';
}
