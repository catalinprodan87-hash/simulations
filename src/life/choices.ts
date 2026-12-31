import type { Year } from '../data/years';
import type { Life, SavePlan } from './types';

/** What was chosen, or written, before a year: the only part of a life's choices that this year depends on. */
export const beforeYear = <T>(by: Partial<Record<Year, T>>, year: Year): Partial<Record<Year, T>> =>
  Object.fromEntries(Object.entries(by).filter(([y]) => Number(y) < year));

/** The life as a year knows it: without the plans for saving of later years. A plan of the year itself works from there on. */
export function planned(life: Life, year: Year): Life {
  if (!life.plans) return life;
  const { plans, ...bare } = life;
  const until = beforeYear(plans, year + 1);
  return Object.keys(until).length > 0 ? { ...bare, plans: until } : bare;
}

/** The same person with the same luck, in the same world, who changes nothing: no plans for saving either. */
export function unchanged({ plans: _made, ...life }: Life): Life {
  return life;
}

/** The plan for saving that holds in a year: the last one made by then. */
export function planIn({ plans }: Life, year: Year): SavePlan {
  const years = Object.keys(plans ?? {}).map(Number).filter((y) => y <= year);
  return years.length > 0 ? plans![Math.max(...years)]! : 'usual';
}
