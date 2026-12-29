import { useEffect, useState } from 'react';

function useMedia(query: string): boolean {
  const ask = () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  const [on, setOn] = useState(ask);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    const follow = () => setOn(mq.matches);
    follow();
    mq.addEventListener('change', follow);
    return () => mq.removeEventListener('change', follow);
  }, [query]);
  return on;
}

/** The reader's dark mode: the map then shows the town after dark. */
export const useDark = () => useMedia('(prefers-color-scheme: dark)');
/** The reader asked for less motion: nothing moves by itself and changes are instant. */
export const useStill = () => useMedia('(prefers-reduced-motion: reduce)');
