/* Every moment of moments/, and what a year asks of the reader. */
import { CHILD } from './child';
import { COUPLE } from './couple';
import { YOU } from './you';
import type { AnswerId, Moment, MomentId } from './types';

export * from './types';
export const MOMENTS: readonly Moment[] = [...COUPLE, ...CHILD, ...YOU];
const byId = new Map(MOMENTS.map((m) => [m.id, m]));
export const momentOf = (id: MomentId): Moment => byId.get(id)!;

/** What one decision of a year is kept under: the moment, and for a child which one. */
export type AskKey = MomentId | `${MomentId}/child${number}`;
export const askKey = (id: MomentId, child?: number): AskKey => (child === undefined ? id : `${id}/child${child}`);
/** What the reader answered in a year; what is missing counts as not answered: the average of what people do. */
export type Answers = Partial<Record<AskKey, AnswerId>>;

/** Someone of a life, as in `LifeView.people`: children in the order of their numbers. */
type Somebody = { id: string; role: string; age: number };
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth'];
/** A child in a sentence: with their age where there are several, and with their place where several have the same age. */
function childOf(people: readonly Somebody[], who: string | undefined): string {
  const children = people.filter((p) => p.role === 'child');
  const child = children.find((p) => p.id === who);
  if (!child || children.length === 1) return 'your child';
  const same = children.filter((p) => p.age === child.age);
  return same.length === 1 ? `your child of ${child.age}` : `the ${ORDER[same.indexOf(child)] ?? 'last'} of your children of ${child.age}`;
}
/** A text of a moment with `{child}` and `{partner}` filled in. `people`: of the year in which it happens; `who`: whom it is about. */
export function saying(text: string, people: readonly Somebody[], who?: string): string {
  const full = text.replaceAll('{child}', childOf(people, who)).replaceAll('{partner}', 'your partner');
  return full.replace(/(^|[.!?] )([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase());
}
