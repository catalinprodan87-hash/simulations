import { useEffect, useState } from 'react';

/** Phones get the map-on-top layout with the swipe-up panel; 768 px and wider keep the desktop layout. */
export const PHONE_QUERY = '(max-width: 767.98px)';

/** Whether a media query matches; follows rotation, resizing and settings. */
export function useMedia(query: string): boolean {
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

/** True on a phone-sized screen; follows rotation and resizing. */
export const useIsPhone = (): boolean => useMedia(PHONE_QUERY);
