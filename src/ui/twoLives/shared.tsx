/* Small parts that several screens of Two lives use. */
import { useEffect, useRef } from 'react';
import type { MouseEvent, ReactNode, Ref } from 'react';
import { Link } from 'react-router-dom';
import type { Moment, PlaceKey } from '../../twoLives/schema';

export const PLACE_NAMES: Record<PlaceKey, string> = { village: 'The village', bucharest: 'Bucharest' };
/** The colour of each place, as the `data-tone` of styles.css. */
export const PLACE_TONES: Record<PlaceKey, 1 | 3> = { village: 3, bucharest: 1 };

export const titleOf = ({ age, title }: Moment) => (age ? `At ${age}, ${title}` : title);

/** For a button that leads to other buttons: the second click of a double click must not press what has just appeared there. */
export const once = (action: () => void) => (event: MouseEvent) => {
  if (event.detail <= 1) action();
};

/** What happens in each place, side by side. */
export function Outcomes({ texts, heading: Heading = 'h2' }: { texts: Record<PlaceKey, string>; heading?: 'h2' | 'h3' }) {
  return (
    <div className="two__outcomes">
      {(['village', 'bucharest'] as const).map((place) => (
        <section key={place} className="two__outcome" data-tone={PLACE_TONES[place]}>
          <Heading>{PLACE_NAMES[place]}</Heading>
          <p>{texts[place]}</p>
        </section>
      ))}
    </div>
  );
}

/** The row of buttons that stays at the bottom of the screen while the text above it scrolls. */
export const Foot = ({ children }: { children: ReactNode }) => <div className="two__foot">{children}</div>;

export const Links = () => (
  <nav className="two__links" aria-label="Two lives">
    <Link to="/sim/two-lives/about">How this works</Link>
    <Link to="/">Back to all simulations</Link>
  </nav>
);

/**
 * Moves the focus when the screen changes, not when it opens (the router does that): to the outcome when there is one, or to the
 * title at the top of the page.
 */
export function useFocusOn(screen: string, outcome?: Ref<HTMLDivElement> & { current: HTMLDivElement | null }) {
  const seen = useRef(screen);
  useEffect(() => {
    if (seen.current === screen) return;
    seen.current = screen;
    if (outcome?.current) {
      outcome.current.focus({ preventScroll: true });
      outcome.current.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [screen, outcome]);
}
