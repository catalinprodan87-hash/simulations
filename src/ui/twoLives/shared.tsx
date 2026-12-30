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

/** A double tap is over in this time, in milliseconds; two taps meant one by one take longer. */
const DOUBLE_TAP = 300;
let lastPress = -Infinity;

/** For a button that leads to other buttons: the second click of a double click must not press what has just appeared there. */
export const once = (action: () => void) => (event: MouseEvent) => {
  const now = performance.now();
  if (event.detail > 1 && now - lastPress < DOUBLE_TAP) return;
  lastPress = now;
  action();
};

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

/** The row of buttons under a moment. With the way on in it (`stays`), it stays at the bottom of the screen while the text scrolls. */
export const Foot = ({ stays, children }: { stays: boolean; children: ReactNode }) => (
  <div className={`two__foot${stays ? ' two__foot--stays' : ''}`}>{children}</div>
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
