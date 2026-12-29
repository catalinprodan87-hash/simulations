/*
 * The life being lived, kept in memory while the app stays open (never on the device, never sent anywhere).
 * Leaving for Explore and coming back finds it as it was; closing or reloading the page ends it.
 */
import { useSyncExternalStore } from 'react';
import { FIRST_YEAR, LAST_YEAR, type FutureId, type Year } from '../data/schema';
import type { Character, Choices, Life } from './types';

/** Where the reader is: the welcome page, the questions, the choice of a future, a year of the life, or 2040. */
export type Stage = 'start' | 'questions' | 'futures' | 'year' | 'end';

export type LifeSession = {
  stage: Stage;
  /** Index of the open question while stage is 'questions'. */
  question: number;
  /** Answers so far. */
  draft: Partial<Character>;
  /** Set when the life begins. */
  life?: Life;
  future?: FutureId;
  /** The year being lived: the furthest one reached. */
  year: Year;
  /** An earlier year being looked at, read-only. */
  looking?: Year;
  /** After a replay it can also hold choices of years still to come. */
  choices: Choices;
  /** The reader's own words that could not be calculated, by year. */
  notes: Partial<Record<Year, string>>;
};

const fresh = (): LifeSession => ({ stage: 'start', question: 0, draft: {}, year: FIRST_YEAR, choices: {}, notes: {} });

const sessions = new Map<string, LifeSession>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

export function getSession(simId: string): LifeSession {
  let s = sessions.get(simId);
  if (!s) sessions.set(simId, (s = fresh()));
  return s;
}

export function updateSession(simId: string, patch: Partial<LifeSession>): void {
  sessions.set(simId, { ...getSession(simId), ...patch });
  tell();
}

/** Start again from the welcome page. */
export function clearSession(simId: string): void {
  sessions.set(simId, fresh());
  tell();
}

/** Start living: the same life can begin again in another future. */
export function beginLife(simId: string, life: Life, future: FutureId): void {
  updateSession(simId, { stage: 'year', life, future, draft: life.character, year: FIRST_YEAR, looking: undefined, choices: {}, notes: {} });
}

/** Live again from 2026 with the same choices and own words, in another future or with other luck. Each choice counts when its year comes. */
export function replayLife(simId: string, life: Life, future: FutureId): void {
  updateSession(simId, { stage: 'year', life, future, year: FIRST_YEAR, looking: undefined });
}

/** One year on. 2040 is the last page. */
export function nextYear(simId: string): void {
  const year = Math.min(LAST_YEAR, getSession(simId).year + 1);
  updateSession(simId, { year, looking: undefined, stage: year === LAST_YEAR ? 'end' : 'year' });
}

/** Look at a year already lived, without changing anything; the year being lived itself ends the looking back. */
export function lookAt(simId: string, year: Year): void {
  const s = getSession(simId);
  const back = year < s.year;
  updateSession(simId, { looking: back ? year : undefined, stage: !back && s.year === LAST_YEAR ? 'end' : 'year' });
}

/** Live on from an earlier year: what was chosen or written from that year on is forgotten, the luck stays. */
export function againFrom(simId: string, year: Year): void {
  const s = getSession(simId);
  const before = <T>(by: Partial<Record<Year, T>>) => Object.fromEntries(Object.entries(by).filter(([y]) => Number(y) < year)) as Partial<Record<Year, T>>;
  updateSession(simId, { stage: 'year', year, looking: undefined, choices: before(s.choices), notes: before(s.notes) });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useSession = (simId: string): LifeSession => useSyncExternalStore(subscribe, () => getSession(simId));

/** The future and year of the life in memory, or null: for "Back to my life". */
export function lifeInProgress(s: LifeSession): { future: FutureId; year: Year } | null {
  return s.life && s.future && (s.stage === 'year' || s.stage === 'end') ? { future: s.future, year: s.year } : null;
}
