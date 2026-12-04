import { useEffect, useState } from 'react';

/** Phones get the map-on-top layout with the swipe-up panel; 768 px and wider keep the desktop layout. */
export const PHONE_QUERY = '(max-width: 767.98px)';

/** True on a phone-sized screen; follows rotation and resizing. */
export function useIsPhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(PHONE_QUERY).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(PHONE_QUERY);
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}
