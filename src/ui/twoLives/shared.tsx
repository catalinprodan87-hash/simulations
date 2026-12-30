/* Small parts that several screens of Two lives use. */
import { useEffect, useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PLACES, type Moment, type PlaceKey } from '../../twoLives/schema';

export const PLACE_NAMES: Record<PlaceKey, string> = { village: 'The village', bucharest: 'Bucharest' };
/** The colour of each place, as the `data-tone` of styles.css. */
export const PLACE_TONES: Record<PlaceKey, 1 | 3> = { village: 3, bucharest: 1 };

/** The same thing for each place. */
export const both = <T,>(of: (place: PlaceKey) => T) => Object.fromEntries(PLACES.map((p) => [p, of(p)])) as Record<PlaceKey, T>;

export const titleOf = ({ age, title }: Moment) => (age ? `At ${age}, ${title}` : title);

/** An answer as it reads after a colon: "tell someone", but "I need my own space". */
export const asYou = (label: string) => (label.startsWith('I ') ? label : label.charAt(0).toLowerCase() + label.slice(1));

/** A double tap is over in this time, in milliseconds, and stays within this many pixels. */
const DOUBLE_TAP = { time: 300, reach: 40 };

/**
 * For the box around all screens: the second click of a double tap must not press what has just appeared under the finger, a link
 * included. Whether it is the second is told from its time and place, because Safari on a phone counts every tap as the first.
 * Presses by keyboard (detail 0) always count.
 */
export function useOneTapAScreen(screen: string) {
  const last = useRef({ screen, at: -Infinity, x: 0, y: 0 });
  return (event: MouseEvent) => {
    if (event.detail === 0) return;
    const { timeStamp: at, clientX: x, clientY: y } = event;
    const before = last.current;
    if (before.screen !== screen && at - before.at < DOUBLE_TAP.time && Math.hypot(x - before.x, y - before.y) < DOUBLE_TAP.reach) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    last.current = { screen, at, x, y };
  };
}

/** What happens in each place, side by side. */
export function Outcomes({ texts, heading: Heading = 'h2' }: { texts: Record<PlaceKey, string>; heading?: 'h2' | 'h3' }) {
  return (
    <div className="two__outcomes">
      {PLACES.map((place) => (
        <section key={place} className="two__outcome" data-tone={PLACE_TONES[place]}>
          <Heading>{PLACE_NAMES[place]}</Heading>
          <p>{texts[place]}</p>
        </section>
      ))}
    </div>
  );
}

/** The row of buttons under a moment. With the way on in it, it stays at the bottom of the screen while the text scrolls; `wish`: only
 * where the three wishes fit beside each other. */
export const Foot = ({ stays, children }: { stays?: 'always' | 'wish'; children: ReactNode }) => (
  <div className={`two__foot${stays ? ` two__foot--${stays}` : ''}`}>{children}</div>
);

export const Links = () => (
  <nav className="two__links" aria-label="Two lives">
    <Link to="/sim/two-lives/about">How this works</Link>
    <Link to="/">Back to all simulations</Link>
  </nav>
);

/** The id of what happened after an answer; the focus goes there. */
export const RESULT = 'two-result';

/** Moves the focus when the screen changes, not when it opens (the router does that): to what happened, or to the title at the top. */
export function useFocusOn(screen: string) {
  const seen = useRef(screen);
  useEffect(() => {
    if (seen.current === screen) return;
    seen.current = screen;
    const result = document.getElementById(RESULT);
    if (result) {
      result.focus({ preventScroll: true });
      result.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [screen]);
}
