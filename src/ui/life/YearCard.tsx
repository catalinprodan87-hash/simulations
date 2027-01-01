/* What happened, in a small card on the map. It can be folded to one line; everything else of the year is a tap away. */
import { forwardRef, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { Year } from '../../data/schema';

type Props = {
  year: Year;
  /** What the card is about, said by its folded line. */
  title: string;
  folded: boolean;
  onFold: (folded: boolean) => void;
  onMore: () => void;
  /** The part of the map it takes: from the left edge, and from its own upper edge down. */
  onTaken: (taken: { right: number; height: number }) => void;
  /** The sentence being read aloud, to keep it in view. */
  speaking?: number;
  /** Stands beside "More about": read aloud. */
  tools: ReactNode;
  /** "Why?", where luck decided something this year. */
  why?: ReactNode;
  /** The ways to what this year asks the reader to decide. */
  asks?: ReactNode;
  children: ReactNode;
};

const Arrow = ({ up }: { up: boolean }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d={up ? 'M2.5 11 8 5.5l5.5 5.5' : 'M2.5 5 8 10.5 13.5 5'} fill="none" stroke="currentColor" strokeWidth="2.4" /></svg>
);

export const YearCard = forwardRef<HTMLButtonElement, Props>(function YearCard({ year, title, folded, onFold, onMore, onTaken, speaking, tools, why, asks, children }, more) {
  const box = useRef<HTMLElement>(null);
  const said = useRef<HTMLDivElement>(null);
  const fold = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => onTaken({ right: el.offsetLeft + el.offsetWidth, height: el.offsetHeight });
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [onTaken]);

  useEffect(() => {
    if (said.current) said.current.scrollTop = 0;
  }, [year]);
  useEffect(() => {
    const lit = speaking === undefined ? null : said.current?.querySelector<HTMLElement>('.sentence--lit');
    const view = said.current;
    if (!lit || !view) return;
    const [line, seen] = [lit.getBoundingClientRect(), view.getBoundingClientRect()];
    if (line.top < seen.top || line.bottom > seen.bottom) view.scrollTop += line.top - seen.top;
  }, [speaking]);

  const turn = () => {
    onFold(!folded);
    // The same button stands elsewhere in the card once it is folded.
    requestAnimationFrame(() => fold.current?.focus({ preventScroll: true }));
  };
  return (
    <section className="yearcard" ref={box} aria-labelledby={folded ? undefined : 'card-title'} aria-label={folded ? title : undefined} data-folded={folded || undefined}>
      {folded ? (
        <button type="button" className="yearcard__line" ref={fold} aria-expanded={false} onClick={turn}>
          <span>{title}</span> <Arrow up />
        </button>
      ) : (
        <>
          <h2 className="visually-hidden" id="card-title">{title}</h2>
          <div className="yearcard__said" ref={said}>{children}</div>
          {asks}
          <div className="yearcard__foot">
            {tools}
            {why}
            <button type="button" className="yearcard__more" ref={more} onClick={onMore}>More about {year}</button>
            <button type="button" className="yearcard__fold" ref={fold} aria-expanded aria-label={title} onClick={turn}><Arrow up={false} /></button>
          </div>
        </>
      )}
    </section>
  );
});
