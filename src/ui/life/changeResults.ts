/* Asks the lives client and hands the answer to a card, never one that belongs to another year or person. */
import { useEffect, useState } from 'react';
import type { FutureId, Year } from '../../data/schema';
import type { LivesClient, TriedAction } from '../../life/livesClient';
import type { ActionId } from '../../life/numbers';
import type { Choices, Life, Suggestion } from '../../life/types';

export type Asked = { client: LivesClient; life: Life; choices: Choices; year: Year };
/** undefined while waiting. */
export type Answered<T> = { value: T } | { failed: true } | undefined;

/** A year must stand this long before its suggestions show, so that they don't flash past while years are playing. */
export const SETTLE_MS = 450;

/** The same question has the same key: choices of this year and later ones are not part of it. */
export function questionKey({ life, choices, year }: Omit<Asked, 'client'>, ...more: string[]): string {
  const before = Object.entries(choices).filter(([y]) => Number(y) < year);
  return JSON.stringify([life, before, year, ...more]);
}

function useAnswer<T>(key: string | null, client: LivesClient, ask: () => Promise<T>, settle = 0): [Answered<T>, () => void] {
  const [got, setGot] = useState<{ key: string; answer: Answered<T> }>();
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (key === null) return;
    let left = false;
    const tell = (answer: Answered<T>) => !left && setGot({ key, answer });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stands = settle > 0 ? new Promise<void>((go) => (timer = setTimeout(go, settle))) : undefined;
    Promise.all([ask(), stands]).then(([value]) => tell({ value }), () => tell({ failed: true }));
    return () => {
      left = true;
      clearTimeout(timer);
    };
    // `ask` reads only what `key` already names.
  }, [key, client, round, settle]);
  const again = () => {
    setGot(undefined);
    setRound(round + 1);
  };
  return [got && got.key === key ? got.answer : undefined, again];
}

export const useSuggestions = (asked: Asked, future: FutureId) =>
  useAnswer<Suggestion[]>(questionKey(asked, future), asked.client, () => asked.client.suggest(future, asked.life, asked.choices, asked.year), SETTLE_MS);

/** One action over the 100 lives; nothing is asked before `open`. */
export const useTried = (asked: Asked, future: FutureId, action: ActionId, open = true) =>
  useAnswer<TriedAction>(open ? questionKey(asked, future, action) : null, asked.client, () => asked.client.tryIn(future, asked.life, asked.choices, asked.year, action));
