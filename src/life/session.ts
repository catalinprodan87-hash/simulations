/*
 * The life being lived, kept in memory while the app stays open. Leaving for Explore and coming back finds it as it was;
 * closing or reloading the page ends it, unless the reader has asked to save it on this device (saved.ts): from then on
 * each change is written there. It is never sent anywhere.
 */
import { useSyncExternalStore } from 'react';
import { FIRST_YEAR, LAST_YEAR, type FutureId, type Year } from '../data/schema';
import { beforeYear } from './choices';
import { changedElsewhere, forgetSaved, isSaving, keepSaving, saveLife, savedSimOf, stopSaving, type Saved } from './saved';
import type { Character, Choices, Life, LifeView, Names, PersonId } from './types';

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
  names: Names;
  /** The last write of a life to be saved did not work. */
  saveFailed?: boolean;
  /** The fingerprint of the numbers a life was opened with, until it goes on. */
  from?: string;
};

const fresh = (): LifeSession => ({ stage: 'start', question: 0, draft: {}, year: FIRST_YEAR, choices: {}, notes: {}, names: {} });

const sessions = new Map<string, LifeSession>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

export function getSession(simId: string): LifeSession {
  let s = sessions.get(simId);
  if (!s) sessions.set(simId, (s = fresh()));
  return s;
}

/** What a saved life holds: a change of one of these is written. */
const KEPT = ['life', 'future', 'year', 'choices', 'notes', 'names'] as const;

function put(simId: string, session: LifeSession) {
  sessions.set(simId, session);
  tell();
}

export function updateSession(simId: string, patch: Partial<LifeSession>): void {
  const next = { ...getSession(simId), ...patch };
  if (isSaving(simId) && KEPT.some((k) => k in patch)) {
    // Forgotten or written in another tab, also when word of it has not arrived: nothing is brought back or written over.
    if (changedElsewhere(simId)) stopSaving(simId);
    else next.saveFailed = !saveLife(simId, next);
  }
  put(simId, next);
}

/** "Save this life on this device": writes it now, and each change after. */
export function keepLife(simId: string): void {
  updateSession(simId, { saveFailed: !saveLife(simId, getSession(simId)) });
}

/** Takes the saved life off the device; the one in memory goes on. */
export function forgetLife(simId: string): void {
  forgetSaved(simId);
  put(simId, { ...getSession(simId), saveFailed: undefined });
}

/** Go on with the life read from the device. */
export function openSaved(simId: string, { life, future, year, stage, choices, notes, names, numbers }: Saved): void {
  keepSaving(simId);
  put(simId, { ...fresh(), stage, life, future, year, draft: life.character, choices, notes, names: names as Names, from: numbers });
}

// A second tab: once it forgets or writes the saved life, this one stops writing until the reader asks again.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    const simIds = e.key === null ? [...sessions.keys()] : [savedSimOf(e.key)];
    for (const simId of simIds) {
      if (simId === undefined) continue;
      if (isSaving(simId) && changedElsewhere(simId)) stopSaving(simId);
      // A new object, so that the screens read the storage again.
      put(simId, { ...getSession(simId) });
    }
  });
}

/** Start again from the welcome page. A saved life stays on the device until another one is saved. */
export function clearSession(simId: string): void {
  stopSaving(simId);
  put(simId, fresh());
}

/** Start living: the same life can begin again in another future. */
export function beginLife(simId: string, life: Life, future: FutureId): void {
  // A new life is never written over a saved one unless the reader asks again.
  stopSaving(simId);
  updateSession(simId, { stage: 'year', life, future, draft: life.character, year: FIRST_YEAR, looking: undefined, choices: {}, notes: {}, names: {}, saveFailed: undefined, from: undefined });
}

/** A number is given again to whoever comes next, so a name goes with those who come later once the years are lived again. */
const namesFor = (names: Names, there: Iterable<PersonId>): Names => {
  const ids = new Set<string>(there);
  return Object.fromEntries(Object.entries(names).filter(([id]) => ids.has(id)));
};
/** Who is there in 2026, whatever the luck: a partner, the children they have, the living parents. */
const from2026 = ({ partner, children, parents }: Character): PersonId[] => [
  ...(partner ? ['partner1' as const] : []), ...children.map((_, k): PersonId => `child${k + 1}`), ...(['mother', 'father'] as const).filter((who) => parents?.[who] !== undefined),
];

/** Live again from 2026 with the same choices and own words, in another future or with other luck. Each choice counts when its year comes. */
export function replayLife(simId: string, life: Life, future: FutureId): void {
  updateSession(simId, { names: namesFor(getSession(simId).names, from2026(life.character)), stage: 'year', life, future, year: FIRST_YEAR, looking: undefined, from: undefined });
}

/** One year on. 2040 is the last page. */
export function nextYear(simId: string): void {
  const year = Math.min(LAST_YEAR, getSession(simId).year + 1);
  updateSession(simId, { year, looking: undefined, stage: year === LAST_YEAR ? 'end' : 'year', from: undefined });
}

/** Look at a year already lived, without changing anything; the year being lived itself ends the looking back. */
export function lookAt(simId: string, year: Year): void {
  const s = getSession(simId);
  const back = year < s.year;
  updateSession(simId, { looking: back ? year : undefined, stage: !back && s.year === LAST_YEAR ? 'end' : 'year' });
}

/**
 * Live on from an earlier year: what was chosen or written from that year on is forgotten, the luck stays. `lived`: the years up to that
 * one. Whoever was part of the life by then keeps their name, also when they have died or left since: those years do not change.
 */
export function againFrom(simId: string, year: Year, lived: readonly LifeView[]): void {
  const s = getSession(simId);
  updateSession(simId, { stage: 'year', year, looking: undefined, choices: beforeYear(s.choices, year), notes: beforeYear(s.notes, year), names: namesFor(s.names, lived.flatMap((v) => v.people.map((p) => p.id))), from: undefined });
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
