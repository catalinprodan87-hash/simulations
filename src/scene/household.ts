/* Who stands beside the home: you and everyone who lives with you, as plain figures that differ only in height. */
import type { LifeView, Person, PersonId } from '../life/types';
import { standing, type P } from './plan';

/** You, or the label of someone who lives with you. */
export type FigureId = 'you' | `person-${PersonId}`;
/** `size`: 1 = grown up. */
export type Figure = { id: FigureId; size: number; at: P };

/** Others than you for whom there is ground beside the home. A larger household is still named and listed in full. */
export const MOST_FIGURES = 8;
const YOU_SIZE = 1.06;
const ADULT = 16;

export const personLabelId = (id: PersonId): FigureId => `person-${id}`;

/** Everyone in the home on this map. Those who live elsewhere are not on it, and after a move abroad nobody is. */
export const atHome = (view: LifeView): Person[] => (view.abroad ? [] : view.people.filter((p) => p.lives === 'withYou'));

const sizeOf = ({ role, age }: Person) => (role !== 'child' ? 1 : age >= ADULT ? 0.94 : 0.42 + (age / ADULT) * 0.48);

/** You first, then the grown-ups and the children by age, so that the smallest stand in front. */
export function figures(view: LifeView, ground: P): Figure[] {
  if (view.abroad) return [];
  const home = atHome(view);
  const others = [...home.filter((p) => p.role !== 'child'), ...home.filter((p) => p.role === 'child')].slice(0, MOST_FIGURES);
  const spots = standing(ground, others.length + 1);
  return [{ id: 'you', size: YOU_SIZE, at: spots[0] }, ...others.map((p, i): Figure => ({ id: personLabelId(p.id), size: sizeOf(p), at: spots[i + 1] }))];
}
