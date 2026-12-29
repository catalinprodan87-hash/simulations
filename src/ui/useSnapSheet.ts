import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { clampHeight, nextSnap, releaseVelocity, settle, type Snap } from '../sim/sheet';

/** Under this many px a press is a tap; a click within this many ms of a drag's end is the drag's own click. */
const DRAG_THRESHOLD_PX = 10;
const CLICK_AFTER_DRAG_MS = 350;

type Drag = { startY: number; startHeight: number; from: Snap; moved: boolean; lastY: number; lastT: number; velocity: number };
type Press = PointerEvent<HTMLButtonElement>;

/** A panel at the bottom of a phone with three sizes: its handle is dragged, or pressed to go on to the next size. */
export function useSnapSheet({ initial, heights: heightsFor }: { initial: Snap; heights: (vh: number) => Record<Snap, number> }) {
  const [snap, setSnap] = useState<Snap>(initial);
  const [vh, setVh] = useState(() => window.innerHeight);
  const [dragHeight, setDragHeight] = useState<number>();
  const drag = useRef<Drag>();
  const dragEndedAt = useRef(-Infinity);

  useEffect(() => {
    const onResize = () => setVh(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const heights = heightsFor(vh);

  const onPointerDown = (e: Press) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragEndedAt.current = -Infinity; // a new press is never the tail of an old drag
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = {
      startY: e.clientY, startHeight: heights[snap], from: snap, moved: false,
      lastY: e.clientY, lastT: e.timeStamp, velocity: 0,
    };
  };
  const onPointerMove = (e: Press) => {
    const d = drag.current;
    if (!d) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) return finish(e, true); // the button was let go elsewhere
    if (!d.moved && Math.abs(d.startY - e.clientY) < DRAG_THRESHOLD_PX) return;
    d.moved = true;
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.velocity = 0.6 * d.velocity + 0.4 * ((d.lastY - e.clientY) / dt);
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    setDragHeight(clampHeight(d.startHeight + (d.startY - e.clientY), vh, heights));
  };
  const finish = (e: Press, cancelled: boolean) => {
    const d = drag.current;
    drag.current = undefined;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (!d) return;
    if (d.moved) {
      dragEndedAt.current = performance.now(); // the click that follows a drag is not a tap
      const h = clampHeight(d.startHeight + (d.startY - e.clientY), vh, heights);
      setSnap(cancelled ? d.from : settle(h, releaseVelocity(d.velocity, e.timeStamp - d.lastT), vh, heights));
    }
    setDragHeight(undefined);
  };

  return {
    snap,
    setSnap,
    /** Now, also while dragging. */
    height: dragHeight ?? heights[snap],
    heights,
    /** Nothing larger is left. */
    largest: heights[snap] === heights.full,
    dragging: dragHeight !== undefined,
    /** Everything the handle needs; it must be a button. */
    handle: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: Press) => finish(e, false),
      onPointerCancel: (e: Press) => finish(e, true),
      onLostPointerCapture: (e: Press) => finish(e, true),
      onClick: () => {
        if (performance.now() - dragEndedAt.current < CLICK_AFTER_DRAG_MS) return;
        // On a very low screen two sizes can be the same height: a press always changes something.
        setSnap((s) => (heights[nextSnap(s)] === heights[s] ? nextSnap(nextSnap(s)) : nextSnap(s)));
      },
    },
  };
}
