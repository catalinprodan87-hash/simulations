import type { Year } from '../data/years';

/** What was chosen, or written, before a year: the only part of a life's choices that this year depends on. */
export const beforeYear = <T>(by: Partial<Record<Year, T>>, year: Year): Partial<Record<Year, T>> =>
  Object.fromEntries(Object.entries(by).filter(([y]) => Number(y) < year));
