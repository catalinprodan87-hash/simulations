/*
 * The life being lived, kept in memory while the app stays open (never on the device, never sent anywhere).
 * Leaving for Explore and coming back finds it as it was; closing or reloading the page ends it.
 */
import { useSyncExternalStore } from 'react';
import { FIRST_YEAR, type FutureId, type Year } from '../data/schema';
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
  year: Year;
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
  updateSession(simId, { stage: 'year', life, future, draft: life.character, year: FIRST_YEAR, choices: {}, notes: {} });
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
