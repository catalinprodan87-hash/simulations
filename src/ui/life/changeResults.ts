/* Asks the lives client and hands the answer to a card, never one that belongs to another year or person. */
import { useEffect, useRef, useState } from 'react';
import type { Year } from '../../data/schema';
import { beforeYear, chosenIn } from '../../life/choices';
import type { LivesClient, TriedAction } from '../../life/livesClient';
import type { ActionId } from '../../life/numbers';
import type { Choices, EachWay, Life, Suggestion, WorldId } from '../../life/types';

export type Asked = { client: LivesClient; life: Life; choices: Choices; year: Year };
/** undefined while waiting. */
export type Answered<T> = { value: T } | { failed: true } | undefined;

/** A year must stand this long before its 100 lives are asked for, so that they are not counted for years that are only passed through. */
export const SETTLE_MS = 450;

/** A year of a life, whatever is chosen in it: what is open on the screen stays open while this is the same. */
export const yearKey = ({ life, choices, year }: Omit<Asked, 'client'>, future: WorldId): string => JSON.stringify([life, beforeYear(choices, year), year, future]);

/** The same question has the same key: what is chosen for the year is part of it, choices of later years are not. */
export function questionKey({ life, choices, year }: Omit<Asked, 'client'>, ...more: string[]): string {
  return JSON.stringify([life, beforeYear(choices, year), chosenIn(choices, year), year, ...more]);
}

/** A change is tried beside what else is chosen. The one chosen last has the result that it had as one more, so choosing it asks nothing again. */
function triedKey({ life, choices, year }: Omit<Asked, 'client'>, future: WorldId, action: ActionId): string {
  const chosen = chosenIn(choices, year);
  return questionKey({ life, choices: chosen[chosen.length - 1] === action ? { ...choices, [year]: chosen.slice(0, -1) } : choices, year }, future, action);
}

/** What has been answered, so that it stands at once where it is shown again. It goes with the client of the life. */
const known = new WeakMap<LivesClient, Map<string, { value: unknown }>>();
function remember(client: LivesClient, key: string, answer: { value: unknown }) {
  let of = known.get(client);
  if (!of) known.set(client, (of = new Map()));
  of.set(key, answer);
}

/**
 * `client` and `key` are left out while nothing is to be asked. What has been answered is not asked again. `beside`: what is chosen for the
 * year. The client drops questions that wait when that changes, so one without an answer is then asked again.
 */
function useAnswer<T>(key: string | null, client: LivesClient | undefined, ask: (client: LivesClient) => Promise<T>, settle = 0, beside = ''): [Answered<T>, () => void] {
  const [got, setGot] = useState<{ key: string; answer: Answered<T> }>();
  const [round, setRound] = useState(0);
  const answered = useRef<string>();
  const before = key === null || !client ? undefined : (known.get(client)?.get(key) as { value: T } | undefined);
  useEffect(() => {
    if (key === null || !client || answered.current === key || known.get(client)?.has(key)) return;
    let left = false;
    const tell = (answer: Answered<T>) => {
      if (left) return;
      answered.current = key;
      if (answer && 'value' in answer) remember(client, key, answer);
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
  }, [key, client, round, settle, beside]);
  const again = () => {
    answered.current = undefined;
    setGot(undefined);
    setRound(round + 1);
  };
  return [before ?? (got && got.key === key ? got.answer : undefined), again];
}

/** The suggestions of a year, and a way to ask for them again. */
export type Found = ReturnType<typeof useSuggestions>;

/** `stands`: the year stands still. While years are playing, or an earlier one is looked at, the 100 lives are left alone. */
export const useSuggestions = ({ client, ...asked }: Omit<Asked, 'client'> & { client?: LivesClient }, future: WorldId, stands = true) =>
  useAnswer<Suggestion[]>(stands ? questionKey(asked, future) : null, client, async (c) => {
    const found = await c.suggest(future, asked.life, asked.choices, asked.year);
    // Each of them has been tried as a change of its own.
    for (const s of found) remember(c, triedKey(asked, future, s.id), { value: s });
    return found;
  }, SETTLE_MS);

/** One action over the 100 lives; nothing is asked before `open`. */
export const useTried = (asked: Asked, future: WorldId, action: ActionId, open = true) =>
  useAnswer<TriedAction>(open ? triedKey(asked, future, action) : null, asked.client, (c) => c.tryIn(future, asked.life, asked.choices, asked.year, action), 0, chosenIn(asked.choices, asked.year).join(' '));

/** All the changes chosen for the year together. */
export const useTriedSet = (asked: Asked, future: WorldId, open = true) =>
  useAnswer<TriedAction>(open ? questionKey(asked, future, 'set') : null, asked.client, (c) => c.trySet(future, asked.life, asked.choices, asked.year));

/** A large decision with it and without it, person by person. */
export const useEachWay = (asked: Asked, future: WorldId, action: ActionId) =>
  useAnswer<EachWay>(questionKey(asked, future, 'eachWay', action), asked.client, (c) => c.eachWay(future, asked.life, asked.choices, asked.year, action));
