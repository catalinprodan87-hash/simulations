/* The five parts of a life on the screen, and where each change stands. Every change stands in exactly one. */
import { PLACE_IDS, moveId, type ActionId, type MoveId } from './numbers';

export const AREAS = ['money', 'work', 'family', 'home', 'you'] as const;
export type Area = (typeof AREAS)[number];
export const AREA_NAMES: Record<Area, string> = { money: 'Money', work: 'Work', family: 'Family', home: 'Home', you: 'You' };

const moves = Object.fromEntries(PLACE_IDS.map((place) => [moveId(place), 'home'])) as Record<MoveId, Area>;
export const AREA_OF: Record<ActionId, Area> = {
  save: 'money', side: 'money',
  course: 'work', switch: 'work', raise: 'work', fourday: 'work', remote: 'work',
  child: 'family', marry: 'family', separate: 'family', together: 'family', care: 'family', payCare: 'family',
  buy: 'home', sell: 'home', smaller: 'home', moveOut: 'home', insulate: 'home', abroad: 'home', back: 'home', ...moves,
  club: 'you', sport: 'you', check: 'you', hobby: 'you',
};
