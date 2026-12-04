import { FIRST_YEAR, LAST_YEAR } from '../data/schema';
import type { FutureId, Level, Year } from '../data/schema';

export { FIRST_YEAR, LAST_YEAR };
export const YEAR_MS = 6000;

export type Speed = 0.5 | 1 | 2;
export const SPEEDS: readonly Speed[] = [0.5, 1, 2];

export type TimelineState = {
  future: FutureId;
  year: Year;
  level: Level;
  playing: boolean;
  speed: Speed;
};

export type TimelineAction =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'tick' }
  | { type: 'setYear'; year: Year }
  | { type: 'setFuture'; future: FutureId }
  | { type: 'setLevel'; level: Level }
  | { type: 'setSpeed'; speed: Speed };

export function initialTimeline(): TimelineState {
  return { future: 'ai-boom', year: FIRST_YEAR, level: 'world', playing: false, speed: 1 };
}

const clamp = (y: Year): Year => (Number.isFinite(y) ? Math.min(LAST_YEAR, Math.max(FIRST_YEAR, Math.round(y))) : FIRST_YEAR);

export function timelineReducer(s: TimelineState, a: TimelineAction): TimelineState {
  switch (a.type) {
    case 'play':
      return { ...s, year: s.year >= LAST_YEAR ? FIRST_YEAR : s.year, playing: true };
    case 'pause':
      return { ...s, playing: false };
    case 'tick':
      return s.year >= LAST_YEAR ? { ...s, year: LAST_YEAR, playing: false } : { ...s, year: s.year + 1 };
    case 'setYear':
      return { ...s, year: clamp(a.year) };
    case 'setFuture':
      return { ...s, future: a.future };
    case 'setLevel':
      return { ...s, level: a.level };
    case 'setSpeed':
      return { ...s, speed: a.speed };
  }
}
