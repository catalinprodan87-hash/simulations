/*
 * The life being lived, kept in memory while the app stays open. Leaving for Explore and coming back finds it as it was;
 * closing or reloading the page ends it, unless the reader has asked to save it on this device (saved.ts): from then on
 * each change is written there. It is never sent anywhere.
 */
import { useSyncExternalStore } from 'react';
import { FIRST_YEAR, LAST_YEAR, type Year } from '../data/schema';
import { beforeYear, chosenIn, planIn } from './choices';
import type { AnswerId } from './moments';
import type { ActionId } from './numbers';
import { changedElsewhere, forgetSaved, isSaving, keepSaving, numbersOf, saveLife, savedSimOf, stopSaving, type Saved } from './saved';
import type { AskKey, Character, Choices, Life, LifeView, Names, PersonId, SavePlan, WorldId } from './types';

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
  future?: WorldId;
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
  /** The saved life was written or forgotten in another tab, so this one is no longer saved, until the reader saves it again. */
  savedElsewhere?: boolean;
  /** The fingerprint of the numbers a life was opened with, until it goes on. */
  from?: string;
  /** The one its names were given with, until today's numbers are known: see `settleNames`. */
  named?: string;
  /** Names were left out for that reason; said until the life goes on. */
  namesDropped?: boolean;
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
    if (changedElsewhere(simId)) {
      stopSaving(simId);
      next.savedElsewhere = true;
    } else next.saveFailed = !saveLife(simId, next);
  }
  put(simId, next);
}

/** "Save this life on this device": writes it now, and each change after. */
export function keepLife(simId: string): void {
  const s = getSession(simId);
  const saveFailed = !saveLife(simId, s);
  updateSession(simId, { saveFailed, savedElsewhere: saveFailed ? s.savedElsewhere : undefined });
}

/** Takes the saved life off the device; the one in memory goes on. */
export function forgetLife(simId: string): void {
  forgetSaved(simId);
  put(simId, { ...getSession(simId), saveFailed: undefined, savedElsewhere: undefined });
}

/** Go on with the life read from the device. */
export function openSaved(simId: string, { life, future, year, stage, choices, notes, names, numbers, from }: Saved): void {
  keepSaving(simId);
  put(simId, { ...fresh(), stage, life: life as Life, future, year, draft: life.character, choices, notes, names: names as Names, from: from ?? numbers, named: numbers });
  settleNames(simId);
}

/**
 * With other numbers another person can come into the life under the same number, so only the names of those who were there in 2026 stay.
 * Asked when a saved life is opened, and again once today's numbers are loaded.
 */
export function settleNames(simId: string): void {
  const s = getSession(simId);
  const now = s.future && numbersOf(simId, s.future);
  if (!s.named || !s.life || !now) return;
  const names = s.named === now ? s.names : namesFor(s.names, from2026(s.life.character));
  put(simId, { ...s, named: undefined, names, namesDropped: Object.keys(names).length < Object.keys(s.names).length });
}

// A second tab: once it forgets or writes the saved life, this one stops writing until the reader asks again.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    const simIds = e.key === null ? [...sessions.keys()] : [savedSimOf(e.key)];
    for (const simId of simIds) {
      if (simId === undefined) continue;
      const lost = isSaving(simId) && changedElsewhere(simId);
      if (lost) stopSaving(simId);
      // A new object, so that the screens read the storage again.
      put(simId, { ...getSession(simId), ...(lost ? { savedElsewhere: true } : {}) });
    }
  });
}

/** Start again from the welcome page. A saved life stays on the device until another one is saved. */
export function clearSession(simId: string): void {
  stopSaving(simId);
  put(simId, fresh());
}

/** This life with these plans for saving and these answers; without any it is the life of someone who never made or gave one. */
function withOwn({ plans: _before, answers: _said, ...life }: Life, plans: Life['plans'] = {}, answers: Life['answers'] = {}): Life {
  return { ...life, ...(Object.keys(plans).length > 0 ? { plans } : {}), ...(Object.keys(answers).length > 0 ? { answers } : {}) };
}

/** Start living: the same life can begin again in another future, without the choices, plans and answers it had. */
export function beginLife(simId: string, life: Life, future: WorldId): void {
  // A new life is never written over a saved one unless the reader asks again.
  stopSaving(simId);
  updateSession(simId, { stage: 'year', life: withOwn(life), future, draft: life.character, year: FIRST_YEAR, looking: undefined, choices: {}, notes: {}, names: {}, saveFailed: undefined, savedElsewhere: undefined, from: undefined, named: undefined });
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

/**
 * Live again from 2026 with the same choices, plans for saving, answers and own words, in another future, another drawn world or with other
 * luck. Each choice counts when its year comes, and an answer only where the same year asks the same again.
 */
export function replayLife(simId: string, life: Life, future: WorldId): void {
  updateSession(simId, { names: namesFor(getSession(simId).names, from2026(life.character)), stage: 'year', life, future, year: FIRST_YEAR, looking: undefined, from: undefined });
}

/**
 * What the reader plans to save from `year` on, until another plan takes its place. A year already lived keeps what it had, and in 2040
 * there is nothing left to plan. A plan equal to the one before it is not kept: it changes nothing.
 */
export function setPlan(simId: string, year: Year, plan: SavePlan): void {
  const { life, year: now } = getSession(simId);
  if (!life || year < now || year >= LAST_YEAR) return;
  const { [year]: _old, ...others } = life.plans ?? {};
  updateSession(simId, { life: withOwn(life, planIn({ ...life, plans: others }, year) === plan ? others : { ...others, [year]: plan }, life.answers) });
}

/** The changes of a year are kept as they were chosen: none, one, or a list. */
function setChanges(simId: string, year: Year, ids: readonly ActionId[]): void {
  const { [year]: _old, ...others } = getSession(simId).choices;
  updateSession(simId, { choices: ids.length === 0 ? others : { ...others, [year]: ids.length === 1 ? ids[0] : ids } });
}
/** Only the year being lived and later ones are still open, and nothing chosen in 2040 would show. */
const open = (simId: string, year: Year) => year >= getSession(simId).year && year < LAST_YEAR;

/** One more change for a year, after those chosen before it. */
export function addChange(simId: string, year: Year, id: ActionId): void {
  const chosen = chosenIn(getSession(simId).choices, year);
  if (open(simId, year) && !chosen.includes(id)) setChanges(simId, year, [...chosen, id]);
}

/** Takes one change of a year back; the others keep their order. */
export function takeBack(simId: string, year: Year, id: ActionId): void {
  const chosen = chosenIn(getSession(simId).choices, year);
  if (open(simId, year) && chosen.includes(id)) setChanges(simId, year, chosen.filter((x) => x !== id));
}

/** What the reader decides when a year asks; left out, the question is open again. It can be changed until the year is left. */
export function setAnswer(simId: string, year: Year, key: AskKey, answer?: AnswerId): void {
  const { life } = getSession(simId);
  if (!life || !open(simId, year)) return;
  const { [year]: now = {}, ...others } = life.answers ?? {};
  const { [key]: _old, ...rest } = now;
  const said = answer === undefined ? rest : { ...rest, [key]: answer };
  updateSession(simId, { life: withOwn(life, life.plans, Object.keys(said).length > 0 ? { ...others, [year]: said } : others) });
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
 * Live on from an earlier year: what was chosen, planned, answered or written from that year on is forgotten, the luck stays. `lived`: the years up to that
 * one. Whoever was part of the life by then keeps their name, also when they have died or left since: those years do not change.
 */
export function againFrom(simId: string, year: Year, lived: readonly LifeView[]): void {
  const s = getSession(simId);
  updateSession(simId, { ...(s.life ? { life: withOwn(s.life, beforeYear(s.life.plans ?? {}, year), beforeYear(s.life.answers ?? {}, year)) } : {}), stage: 'year', year, looking: undefined, choices: beforeYear(s.choices, year), notes: beforeYear(s.notes, year), names: namesFor(s.names, lived.flatMap((v) => v.people.map((p) => p.id))), from: undefined });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useSession = (simId: string): LifeSession => useSyncExternalStore(subscribe, () => getSession(simId));

/** The future and year of the life in memory, or null: for "Back to my life". */
export function lifeInProgress(s: LifeSession): { future: WorldId; year: Year } | null {
  return s.life && s.future && (s.stage === 'year' || s.stage === 'end') ? { future: s.future, year: s.year } : null;
}
