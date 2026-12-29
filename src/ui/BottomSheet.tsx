import { useLayoutEffect, useId, type CSSProperties, type ReactNode } from 'react';
import { snapHeights, type Snap } from '../sim/sheet';
import { useSnapSheet } from './useSnapSheet';
import './BottomSheet.css';

/**
 * The phone's swipe-up panel: a handle, an always-visible bar, and content that scrolls inside.
 * Three snap points (peek, half, full). Only the handle takes touches; the map above keeps its own pan and pinch.
 */
export function BottomSheet({ bar, children, initial = 'peek', onCover }: {
  bar: ReactNode;
  children: ReactNode;
  initial?: Snap;
  /** Fully open, the panel covers what is behind it: true then, false otherwise. */
  onCover?: (covers: boolean) => void;
}) {
  const { snap, height, dragging, handle } = useSnapSheet({ initial, heights: snapHeights });
  const bodyId = useId();

  const covers = snap === 'full';
  // Before the screen is drawn, so the map is never still closed to the keyboard once the sheet is lowered.
  useLayoutEffect(() => onCover?.(covers), [covers, onCover]);

  const atPeek = snap === 'peek' && !dragging;

  return (
    <section
      className={`bsheet${dragging ? ' bsheet--dragging' : ''}`}
      aria-label="Explore panel"
      data-testid="bottom-sheet"
      data-snap={snap}
      style={{ '--bsheet-h': `${height}px` } as CSSProperties}
    >
      <button
        type="button"
        className="bsheet__handle"
        aria-expanded={snap !== 'peek'}
        aria-controls={bodyId}
        aria-label={snap === 'full' ? 'Show less' : 'Show more'}
        {...handle}
      >
        <span className="bsheet__grip" aria-hidden="true" />
      </button>
      <div className="bsheet__bar">{bar}</div>
      <div
        id={bodyId}
        className="bsheet__body"
        data-testid="bottom-sheet-body"
        {...(atPeek ? { inert: '' } : {})}
      >
        {children}
      </div>
    </section>
  );
}
