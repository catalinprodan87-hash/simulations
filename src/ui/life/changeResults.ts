/* Asks the lives client and hands the answer to a card, never one that belongs to another year or person. */
import { useEffect, useRef, useState } from 'react';
import type { FutureId, Year } from '../../data/schema';
import { beforeYear } from '../../life/choices';
import type { LivesClient, TriedAction } from '../../life/livesClient';
import type { ActionId } from '../../life/numbers';
import type { Choices, Life, Suggestion } from '../../life/types';

export type Asked = { client: LivesClient; life: Life; choices: Choices; year: Year };
/** undefined while waiting. */
export type Answered<T> = { value: T } | { failed: true } | undefined;

/** A year must stand this long before its 100 lives are asked for, so that they are not counted for years that are only passed through. */
export const SETTLE_MS = 450;

/** The same question has the same key: choices of this year and later ones are not part of it. */
export function questionKey({ life, choices, year }: Omit<Asked, 'client'>, ...more: string[]): string {
  return JSON.stringify([life, beforeYear(choices, year), year, ...more]);
}

/** `client` and `key` are left out while nothing is to be asked. What has been answered is not asked again. */
function useAnswer<T>(key: string | null, client: LivesClient | undefined, ask: (client: LivesClient) => Promise<T>, settle = 0): [Answered<T>, () => void] {
  const [got, setGot] = useState<{ key: string; answer: Answered<T> }>();
  const [round, setRound] = useState(0);
  const answered = useRef<string>();
  useEffect(() => {
    if (key === null || !client || answered.current === key) return;
    let left = false;
    const tell = (answer: Answered<T>) => {
      if (left) return;
      answered.current = key;
      setGot({ key, answer });
    };
    const go = () => void ask(client).then((value) => tell({ value }), () => tell({ failed: true }));
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (settle > 0) timer = setTimeout(go, settle);
    else go();
    return () => {
      left = true;
      clearTimeout(timer);
    };
    // `ask` reads only what `key` already names.
  }, [key, client, round, settle]);
  const again = () => {
    answered.current = undefined;
    setGot(undefined);
    setRound(round + 1);
  };
  return [got && got.key === key ? got.answer : undefined, again];
}

/** The suggestions of a year, and a way to ask for them again. */
export type Found = ReturnType<typeof useSuggestions>;

/** `stands`: the year stands still. While years are playing, or an earlier one is looked at, the 100 lives are left alone. */
export const useSuggestions = ({ client, ...asked }: Omit<Asked, 'client'> & { client?: LivesClient }, future: FutureId, stands = true) =>
  useAnswer<Suggestion[]>(stands ? questionKey(asked, future) : null, client, (c) => c.suggest(future, asked.life, asked.choices, asked.year), SETTLE_MS);

/** One action over the 100 lives; nothing is asked before `open`. */
export const useTried = (asked: Asked, future: FutureId, action: ActionId, open = true) =>
  useAnswer<TriedAction>(open ? questionKey(asked, future, action) : null, asked.client, (c) => c.tryIn(future, asked.life, asked.choices, asked.year, action));
