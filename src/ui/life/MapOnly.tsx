/*
 * Nothing but the map. Where the browser can fill the whole screen (not on an iPhone) it is asked to; where it cannot, or does not,
 * the map takes the whole page all the same.
 */
import { useCallback, useEffect, useState } from 'react';

export type MapOnly = { on: boolean; enter: () => void; leave: () => void };

const screenIsFull = () => !!document.fullscreenElement;
const leaveScreen = () => {
  if (screenIsFull()) void document.exitFullscreen().catch(() => {});
};

export function useMapOnly(): MapOnly {
  const [on, setOn] = useState(false);
  const enter = useCallback(() => setOn(true), []);
  const leave = useCallback(() => setOn(false), []);

  useEffect(() => {
    if (!on) return;
    let left = false;
    // Leaving the full screen by the browser's own way comes back to the game too.
    const follow = () => !screenIsFull() && setOn(false);
    document.addEventListener('fullscreenchange', follow);
    // The whole page, not the map alone: what opens over the page has to be seen as well.
    void document.documentElement.requestFullscreen?.().then(
      () => left && leaveScreen(),
      () => {},
    );
    return () => {
      left = true;
      document.removeEventListener('fullscreenchange', follow);
      leaveScreen();
    };
  }, [on]);

  return { on, enter, leave };
}

/** The way back, in place of everything that was there. */
export const BackToGame = ({ onBack }: { onBack: () => void }) => (
  <button type="button" className="game__other hud__back" autoFocus onClick={onBack}>Back to the game</button>
);
