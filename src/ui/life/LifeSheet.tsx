/*
 * What an area, "More about" a year or a tap on the map opens: beside the map on a wide screen, a sheet from below on a phone, half
 * or fully open. The bar on top and the areas below stay where they are.
 */
import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Snap } from '../../sim/sheet';
import { useSnapSheet } from '../useSnapSheet';

type Props = {
  side: boolean;
  /** Height between the bar on top and the areas below: the panel never leaves it. */
  room: number;
  /** Another page starts at its top, with the focus on its title. */
  page: string;
  /** Said by the way back, when the panel was opened from another one. */
  back?: { label: string; onBack: () => void };
  onTaken: (taken: { left: number; bottom: number }) => void;
  onCover: (covered: boolean) => void;
  onClose: () => void;
  children: ReactNode;
};

/** The height of a line of ordinary text: it follows the reader's own text size. */
export const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
/** A strip of the map lower than this has no room for its labels and buttons, so it counts as covered. */
export const LEAST_MAP = 80;
/** Half open, the sheet shows at least this many lines; where the map would then be covered, it opens fully. */
const LEAST_LINES = 11;

/** The heights of the sheet in a room of so many pixels. Pulled down to `peek` it closes. */
export function sheetHeights(room: number, line: number): Record<Snap, number> {
  const half = Math.max(Math.round(room * 0.6), Math.min(room, LEAST_LINES * line));
  return { peek: Math.min(Math.round(room * 0.2), 96), half: room - half < LEAST_MAP ? room : half, full: room };
}

export function LifeSheet({ side, room, page, back, onTaken, onCover, onClose, children }: Props) {
  const box = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const bodyId = useId();
  const { snap, setSnap, height, heights, largest, dragging, handle } = useSnapSheet({ initial: 'half', heights: () => sheetHeights(room, rem()) });

  // The third size is the way out: a pull closes the panel, a press on the handle goes back to half.
  const before = useRef<Snap>(snap);
  useLayoutEffect(() => {
    const from = before.current;
    before.current = snap;
    if (snap !== 'peek' || side) return;
    if (from === 'half' && heights.half < heights.full) onClose();
    else setSnap('half');
  }, [snap]);

  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    // A card that was asked for by name has taken the focus already.
    if (!body.current?.contains(document.activeElement)) body.current?.querySelector<HTMLElement>('h2[tabindex]')?.focus({ preventScroll: true });
  }, [page]);

  const open = snap === 'peek' ? 'half' : snap;
  const covers = !side && room - heights[open] < LEAST_MAP;
  useEffect(() => onCover(covers), [covers, onCover]);
  // Fully open nothing of the map is seen, so its picture stays where it was.
  const bottom = side ? 0 : heights.half < heights.full ? heights.half : 0;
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
      data-snap={side ? undefined : open}
      style={side ? undefined : ({ '--lsheet-h': `${height}px` } as CSSProperties)}
    >
      <div className="lsheet__top">
        {back && <button type="button" className="lsheet__back" onClick={back.onBack}><span aria-hidden="true">‹ </span>{back.label}</button>}
        {!side && (
          <button type="button" className="lsheet__handle" aria-expanded={largest} aria-controls={bodyId} aria-label={largest ? 'Show less' : 'Show more'} disabled={heights.half === heights.full} {...handle}>
            <span className="lsheet__grip" aria-hidden="true" />
          </button>
        )}
        <button type="button" className="lsheet__close" onClick={onClose}>Close</button>
      </div>
      <div className="lsheet__body" id={bodyId} ref={body}>{children}</div>
    </section>
  );
}
