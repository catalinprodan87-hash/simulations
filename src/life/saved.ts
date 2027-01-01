/*
 * A life saved in this browser, only when the reader asks for it (session.ts writes it, then each change). One for each
 * simulation, in localStorage; it is sent nowhere. What is read back is checked in full: anything that does not fit is
 * 'broken', never half a life. Nothing here throws when storage is blocked or full.
 */
import { z } from 'zod';
import { FIRST_YEAR, FUTURE_IDS, LAST_YEAR } from '../data/years';
import { START_LEVELS } from './factors';
import { ANSWER_IDS, MOMENTS, TOPICS } from './moments';
import { ACTION_IDS, PLACE_IDS } from './numbers';
import { MAX_WISH } from './readWish';
import type { LifeSession } from './session';
import { GENDERS, MATTERS, MAX_MATTERS, SAVE_PLANS, TENURES, WORKS, WORK_KINDS, type LifeContext, type WorldId } from './types';

const key = (simId: string) => `simulations.life.${simId}`;

const money = z.number().nonnegative();
const parentAge = z.union([z.number().int().min(0).max(130), z.literal('unknown')]);
const level = <F extends keyof typeof START_LEVELS>(f: F) => z.enum(START_LEVELS[f]).optional();
const years = z.number().int().min(0).max(80).optional();
const once = (list: readonly unknown[]) => new Set(list).size === list.length;
/** The most the question offers: "Over €30,000" is stored as this. */
const MOST_DEBTS = 40_000;
/** What the reader told about the start, each part only when they answered it. */
const start = z.strictObject({
  education: level('education'),
  contract: level('contract'),
  tenure: years,
  partnerEducation: level('education'),
  partnerContract: level('contract'),
  partnerIll: z.boolean().optional(),
  married: level('married'),
  together: years,
  closeness: level('closeness'),
  smoking: level('smoking'),
  alcohol: level('alcohol'),
  sport: level('sport'),
  sleep: level('sleep'),
  mood: level('mood'),
  lonely: level('lonely'),
  debts: money.max(MOST_DEBTS).optional(),
  help: z.boolean().optional(),
  school: z.array(z.enum(START_LEVELS.school).nullable()).max(5).optional(),
  childhood: level('childhood'),
});
/** The youngest age for a first job, and for living with a partner, as the questions take them. */
const [FIRST_JOB, FIRST_COUPLE] = [16, 14];
const character = z.strictObject({
  gender: z.enum(GENDERS),
  age: z.number().int().min(18).max(90),
  work: z.enum(WORKS),
  lastWork: z.enum(WORK_KINDS).optional(),
  pay: money,
  partner: z.boolean(),
  partnerPay: money,
  partnerAge: z.number().int().min(18).max(100).optional(),
  children: z.array(z.number().int().min(0).max(25)).max(5),
  parents: z.strictObject({ mother: parentAge.optional(), father: parentAge.optional() }).optional(),
  place: z.enum(PLACE_IDS),
  home: z.enum(TENURES),
  savings: money,
  homePay: money.optional(),
  ill: z.boolean().optional(),
  matters: z.array(z.enum(MATTERS)).min(1).max(MAX_MATTERS),
  start: start.optional(),
  leaveOut: z.array(z.enum(TOPICS)).refine(once).optional(),
}).refine(({ age, partnerAge = age, start: told = {} }) => (told.tenure ?? 0) <= Math.max(0, age - FIRST_JOB) && (told.together ?? 0) <= Math.max(0, Math.min(age, partnerAge) - FIRST_COUPLE));

/** 2026 to 2039: the years in which something can be chosen or written. */
const yearKey = z.string().regex(/^20(2[6-9]|3\d)$/);
/** One change, or several in the order in which they were chosen. */
const changes = z.union([z.enum(ACTION_IDS), z.array(z.enum(ACTION_IDS)).min(1).refine(once)]);
/** What a decision is kept under, with the answers it has: "argueMore", and for a child "marksFall/child2". */
const ASKED = new Map(MOMENTS.flatMap((m) => (m.asks ? [[m.id as string, { ofChild: m.about === 'child', answers: m.asks.answers.map((a) => a.id) }] as const] : [])));
const answers = z.record(z.string(), z.enum(ANSWER_IDS)).refine((said) =>
  Object.entries(said).every(([key, answer]) => {
    const [, moment, child] = /^([a-zA-Z]+)(\/child[1-9]\d?)?$/.exec(key) ?? [];
    const asked = ASKED.get(moment);
    return asked !== undefined && asked.ofChild === (child !== undefined) && asked.answers.includes(answer);
  }));
const SavedSchema = z
  .strictObject({
    v: z.literal(1),
    /** The fingerprint of the numbers this was last written with. */
    numbers: z.string(),
    /** The one it had before, when it was opened with other numbers and has not gone on since. */
    from: z.string().optional(),
    life: z.strictObject({
      seed: z.string().min(1).max(100),
      character,
      /** Left out by whoever made none, and in lives saved before there were plans. */
      plans: z.record(yearKey, z.union([z.literal(SAVE_PLANS), z.literal('usual')])).optional(),
      /** What the reader decided when a year asked; left out by whoever decided nothing, and in lives saved before release 6. */
      answers: z.record(yearKey, answers).optional(),
      /** The luck of a drawn world, where it is not that of the seed. */
      world: z.string().min(1).max(100).optional(),
    }),
    /** A written future, or a drawn world. */
    future: z.enum([...FUTURE_IDS, 'drawn']),
    year: z.number().int().min(FIRST_YEAR).max(LAST_YEAR),
    stage: z.enum(['year', 'end']),
    choices: z.record(yearKey, changes),
    notes: z.record(yearKey, z.string().max(MAX_WISH)),
    names: z.record(z.string().regex(/^(mother|father|(partner|child)[1-9]\d?)$/), z.string().max(24)),
  })
  .refine((s) => (s.stage === 'end') === (s.year === LAST_YEAR));

export type Saved = z.infer<typeof SavedSchema>;

/**
 * The lives this page is writing, each with the text it last read or wrote: the reader asked for it, and has not
 * forgotten them or started another.
 */
const saving = new Map<string, string | null>();
export const isSaving = (simId: string): boolean => saving.has(simId);
/** From now on each change of the life in memory is written over what is stored now. */
export const keepSaving = (simId: string): void => void saving.set(simId, stored(simId));
export const stopSaving = (simId: string): void => void saving.delete(simId);

/** The fingerprint of the numbers of each future and of the drawn worlds, told by the screen that has loaded them. */
const printed = new Map<string, string>();
export function rememberNumbers(simId: string, contexts: Partial<Record<WorldId, LifeContext>>): void {
  for (const [f, ctx] of Object.entries(contexts)) printed.set(`${simId}/${f}`, fingerprint(ctx));
}
export const numbersOf = (simId: string, future: WorldId): string | undefined => printed.get(`${simId}/${future}`);

/**
 * Raise it when the rules in engine/ change what a life comes to with the same numbers, so that a saved life says that
 * some years may differ. tests/life/saved.test.ts fails when that happens.
 */
export const MODEL = 6;

/** Short, and the same for the same numbers and rules: the values the model reads, not the words about them. */
export function fingerprint({ numbers, dropped, world, drawn }: LifeContext): string {
  const text = JSON.stringify([
    MODEL,
    Object.entries(numbers).map(([id, n]) => `${id} ${n.low} ${n.mid} ${n.high}`).sort(),
    [...dropped].sort(),
    world,
    ...(drawn ? [drawn] : []),
  ]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Writes the life and goes on writing it from now on. False when there is no life, or the browser does not take it. */
export function saveLife(simId: string, s: LifeSession): boolean {
  if (!s.life || !s.future) return false;
  const numbers = numbersOf(simId, s.future) ?? s.named ?? '';
  const saved = SavedSchema.safeParse({
    v: 1,
    numbers,
    ...(s.from && s.from !== numbers ? { from: s.from } : {}),
    life: s.life,
    future: s.future,
    year: s.year,
    stage: s.year === LAST_YEAR ? 'end' : 'year',
    choices: s.choices,
    notes: s.notes,
    names: s.names,
  });
  // Never written in a shape that could not be read back.
  if (!saved.success) return false;
  try {
    localStorage.setItem(key(simId), JSON.stringify(saved.data));
  } catch {
    return false;
  }
  keepSaving(simId);
  return true;
}

/** What is stored, as it stands; null when nothing is, or when storage cannot be read. */
function stored(simId: string): string | null {
  try {
    return localStorage.getItem(key(simId));
  } catch {
    return null;
  }
}

export const hasSaved = (simId: string): boolean => stored(simId) !== null;

/**
 * True when what is stored is not what this page last read or wrote: the life was forgotten or written in another tab.
 * False when the storage cannot be read.
 */
export function changedElsewhere(simId: string): boolean {
  try {
    return localStorage.getItem(key(simId)) !== saving.get(simId);
  } catch {
    return false;
  }
}

export function readSaved(simId: string): Saved | 'broken' | null {
  const text = stored(simId);
  if (text === null) return null;
  try {
    const saved = SavedSchema.safeParse(JSON.parse(text));
    return saved.success ? saved.data : 'broken';
  } catch {
    return 'broken';
  }
}

export function forgetSaved(simId: string): void {
  stopSaving(simId);
  try {
    localStorage.removeItem(key(simId));
  } catch {
    // Storage that cannot be written to holds nothing this app could read.
  }
}

/** The simulation a storage key belongs to. */
export const savedSimOf = (storageKey: string): string | undefined =>
  storageKey.startsWith(key('')) ? storageKey.slice(key('').length) : undefined;
