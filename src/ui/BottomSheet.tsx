import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { clampHeight, nextSnap, settle, snapHeights, type Snap } from '../sim/sheet';
import './BottomSheet.css';

const DRAG_THRESHOLD_PX = 6;

type Drag = { startY: number; startHeight: number; from: Snap; moved: boolean; lastY: number; lastT: number; velocity: number };

/**
 * The phone's swipe-up panel: a handle, an always-visible bar, and content that scrolls inside.
 * Three snap points (peek, half, full). Only the handle takes touches; the map above keeps its own pan and pinch.
 */
export function BottomSheet({ bar, children, initial = 'half' }: { bar: ReactNode; children: ReactNode; initial?: Snap }) {
  const [snap, setSnap] = useState<Snap>(initial);
  const [vh, setVh] = useState(() => window.innerHeight);
  const [dragHeight, setDragHeight] = useState<number>();
  const drag = useRef<Drag>();
  const suppressClick = useRef(false);
  const bodyId = useId();

  useEffect(() => {
    const onResize = () => setVh(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const height = dragHeight ?? snapHeights(vh)[snap];
  const atPeek = snap === 'peek' && dragHeight === undefined;

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = {
      startY: e.clientY, startHeight: snapHeights(vh)[snap], from: snap, moved: false,
      lastY: e.clientY, lastT: e.timeStamp, velocity: 0,
    };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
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
      suppressClick.current = true; // the click that follows a drag is not a tap
      setTimeout(() => (suppressClick.current = false), 0);
      const h = clampHeight(d.startHeight + (d.startY - e.clientY), vh);
      setSnap(cancelled ? d.from : settle(h, d.velocity, vh));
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
        aria-label={snap === 'peek' ? 'Show more' : 'Show less'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onClick={() => {
          if (suppressClick.current) return;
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
