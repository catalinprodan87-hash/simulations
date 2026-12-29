import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { clampHeight, nextSnap, releaseVelocity, settle, snapHeights, type Snap } from '../sim/sheet';
import './BottomSheet.css';

/** Under this many px a press is a tap; a click within this many ms of a drag's end is the drag's own click. */
const DRAG_THRESHOLD_PX = 10;
const CLICK_AFTER_DRAG_MS = 350;

type Drag = { startY: number; startHeight: number; from: Snap; moved: boolean; lastY: number; lastT: number; velocity: number };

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
  const [snap, setSnap] = useState<Snap>(initial);
  const [vh, setVh] = useState(() => window.innerHeight);
  const [dragHeight, setDragHeight] = useState<number>();
  const drag = useRef<Drag>();
  const dragEndedAt = useRef(-Infinity);
  const bodyId = useId();

  useEffect(() => {
    const onResize = () => setVh(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const covers = snap === 'full';
  useEffect(() => onCover?.(covers), [covers, onCover]);

  const height = dragHeight ?? snapHeights(vh)[snap];
  const atPeek = snap === 'peek' && dragHeight === undefined;

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragEndedAt.current = -Infinity; // a new press is never the tail of an old drag
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = {
      startY: e.clientY, startHeight: snapHeights(vh)[snap], from: snap, moved: false,
      lastY: e.clientY, lastT: e.timeStamp, velocity: 0,
    };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) return finish(e, true); // the button was let go elsewhere
    if (!d.moved && Math.abs(d.startY - e.clientY) < DRAG_THRESHOLD_PX) return;
    d.moved = true;
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.velocity = 0.6 * d.velocity + 0.4 * ((d.lastY - e.clientY) / dt);
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    setDragHeight(clampHeight(d.startHeight + (d.startY - e.clientY), vh));
  };
  const finish = (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const d = drag.current;
    drag.current = undefined;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (!d) return;
    if (d.moved) {
      dragEndedAt.current = performance.now(); // the click that follows a drag is not a tap
      const h = clampHeight(d.startHeight + (d.startY - e.clientY), vh);
      setSnap(cancelled ? d.from : settle(h, releaseVelocity(d.velocity, e.timeStamp - d.lastT), vh));
    }
    setDragHeight(undefined);
  };

  return (
    <section
      className={`bsheet${dragHeight !== undefined ? ' bsheet--dragging' : ''}`}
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
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onLostPointerCapture={(e) => finish(e, true)}
        onClick={() => {
          if (performance.now() - dragEndedAt.current < CLICK_AFTER_DRAG_MS) return;
          setSnap((s) => nextSnap(s));
        }}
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
