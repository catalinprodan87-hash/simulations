/* What a screen reader is told when the changes of a year change, said once by the panel in which it happens. */
import { useEffect, useRef, useState } from 'react';
import type { YearNow } from './yearNow';

/** Chosen, taken back, and what that makes impossible: never silently. */
function difference(before: YearNow, now: YearNow): string {
  const has = (year: YearNow, id: string) => year.picked.find((p) => p.id === id);
  const added = now.picked.filter((p) => !has(before, p.id));
  const gone = before.picked.filter((p) => !has(now, p.id));
  const stuck = now.picked.filter((p) => !p.option.possible && has(before, p.id)?.option.possible);
  return [
    ...added.map((p) => `${p.title}: starts next year.`),
    ...(gone.length > 0 && now.picked.length === 0 ? ['Nothing changes this year.'] : gone.map((p) => `${p.title}: taken back.`)),
    ...stuck.map((p) => `${p.title} is not possible any more: ${p.option.reason}`),
  ].join(' ');
}

/** `key`: the year of the life. `more`: something else worth saying when it changes. */
export function useSaid(key: string, now: YearNow, more = ''): string {
  const [said, setSaid] = useState('');
  const before = useRef({ key, now, more });
  useEffect(() => {
    const last = before.current;
    before.current = { key, now, more };
    if (last.key !== key) return setSaid(more);
    const words = last.now === now ? '' : difference(last.now, now);
    if (words) setSaid(words);
    else if (more && more !== last.more) setSaid(more);
  }, [key, now, more]);
  return said;
}
