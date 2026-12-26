import { FIRST_YEAR, FUTURE_IDS, LAST_YEAR, LEVELS } from '../data/schema';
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
  | { type: 'setSpeed'; speed: Speed }
  /** Show the view an address names, paused; the speed is the reader's own setting and stays. */
  | { type: 'open'; view: TimelineState };

export function initialTimeline(): TimelineState {
  return { future: 'ai-boom', year: FIRST_YEAR, level: 'world', playing: false, speed: 1 };
}

/** A year from a URL parameter: digits only, 2026 to 2040; otherwise null. */
export function parseYearParam(raw: string | null): number | null {
  if (raw === null || !/^\d+$/.test(raw)) return null;
  const y = Number(raw);
  return y >= FIRST_YEAR && y <= LAST_YEAR ? y : null;
}

/** Start state from ?future=&year=&level=; anything invalid is ignored. */
export function startStateFromParams(params: URLSearchParams): TimelineState {
  const s = initialTimeline();
  const future = params.get('future');
  const level = params.get('level');
  const year = parseYearParam(params.get('year'));
  if (FUTURE_IDS.some((f) => f === future)) s.future = future as FutureId;
  if (LEVELS.some((l) => l === level)) s.level = level as Level;
  if (year !== null) s.year = year;
  return s;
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
    case 'open':
      return { ...a.view, playing: false, speed: s.speed };
  }
}
