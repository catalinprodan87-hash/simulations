/* The panel of a year: beside the map on a wide screen, a sheet of three sizes on a phone. Its buttons never scroll away. */
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Snap } from '../../sim/sheet';
import { useSnapSheet } from '../useSnapSheet';

export type SheetControl = {
  /** Out of the way, until back() or open(). */
  small(): void;
  /** The size it had before small(), unless the reader has changed it since. */
  back(): void;
  /** At least half open. */
  open(): void;
};

type Props = {
  side: boolean;
  /** Height of the bar on top, which the sheet never covers. */
  top: number;
  /** Another page starts at its top. */
  page: string;
  onTaken: (taken: { left: number; bottom: number }) => void;
  onCover: (covered: boolean) => void;
  onEscape?: () => void;
  foot: ReactNode;
  children: ReactNode;
};

/** The height of a line of ordinary text: it follows the reader's own text size. */
export const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
/** A strip of the map lower than this has no room for its labels and buttons, so it counts as covered. */
const LEAST_MAP = 80;
/** Half open, this much of the map stays in view where the screen allows it. */
const ENOUGH_MAP = 120;

/** The three heights of the sheet under a bar of `top` pixels, which it never covers. */
export function sheetHeights(vh: number, top: number, line: number): Record<Snap, number> {
  const full = Math.max(Math.round(vh * 0.6), vh - top);
  const peek = Math.min(full, Math.round(vh * 0.4), Math.round(14 * line));
  const half = Math.min(full, Math.round(vh * 0.52), vh - top - ENOUGH_MAP);
  // Too low a screen for the map and a readable half at once: then it is the one or the other.
  return { peek, half: half < peek ? full : half, full };
}

export const LifeSheet = forwardRef<SheetControl, Props>(function LifeSheet({ side, top, page, onTaken, onCover, onEscape, foot, children }, ref) {
  const box = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const bodyId = useId();
  const { snap, setSnap, height, heights, largest, dragging, handle } = useSnapSheet({
    initial: 'half',
    heights: (vh) => sheetHeights(vh, top, rem()),
  });
  const size = useRef(snap);
  size.current = snap;
  const before = useRef<Snap>();

  useImperativeHandle(ref, () => ({
    small: () => {
      before.current = size.current;
      setSnap('peek');
    },
    back: () => {
      if (before.current && size.current === 'peek') setSnap(before.current);
      before.current = undefined;
    },
    open: () => {
      const then = before.current;
      before.current = undefined;
      setSnap((s) => (s !== 'peek' ? s : then && then !== 'peek' ? then : 'half'));
    },
  }), [setSnap]);

  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [page]);

  const covers = !side && window.innerHeight - top - heights[snap] < LEAST_MAP;
  useEffect(() => onCover(covers), [covers, onCover]);
  // Fully open nothing of the map is seen, so its picture stays where it was.
  const bottom = side ? 0 : heights[!covers ? snap : heights.half < heights.full ? 'half' : 'peek'];
  useEffect(() => {
    if (!side) return onTaken({ left: 0, bottom });
    const el = box.current!;
    const read = () => onTaken({ left: Math.round(el.getBoundingClientRect().width), bottom: 0 });
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [side, bottom, onTaken]);

  return (
    <section
      ref={box}
      className={`lsheet${side ? ' lsheet--side' : ''}${dragging ? ' lsheet--dragging' : ''}`}
      aria-label="Your year"
      data-testid="life-sheet"
      data-snap={side ? undefined : snap}
      style={side ? undefined : ({ '--lsheet-h': `${height}px` } as CSSProperties)}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !onEscape) return;
        e.stopPropagation();
        onEscape();
      }}
    >
      {!side && (
        <button type="button" className="lsheet__handle" aria-expanded={snap !== 'peek'} aria-controls={bodyId} aria-label={largest ? 'Show less' : 'Show more'} {...handle}>
          <span className="lsheet__grip" aria-hidden="true" />
        </button>
      )}
      <div className="lsheet__body" id={bodyId} ref={body}>{children}</div>
      <div className="lsheet__foot">{foot}</div>
    </section>
  );
});
