/** Snap logic for the phone's swipe-up panel. Pure functions: heights are in px, velocity in px/ms (positive = growing). */
export type Snap = 'peek' | 'half' | 'full';
export const SNAPS: readonly Snap[] = ['peek', 'half', 'full'];

/** Peek shows the handle and the timeline bar only. */
export const PEEK_PX = 144;
/** A drag faster than this (px/ms) is a flick and goes on to the next point. */
export const FLICK_PX_PER_MS = 0.5;

export function snapHeights(vh: number): Record<Snap, number> {
  return { peek: PEEK_PX, half: Math.round(vh * 0.5), full: Math.round(vh * 0.88) };
}

/** `heights`: a panel with sizes of its own passes them; the Explore panel uses snapHeights. */
export function clampHeight(height: number, vh: number, heights = snapHeights(vh)): number {
  const { peek, full } = heights;
  return Math.min(full, Math.max(peek, height));
}

/** A tap on the handle: peek, half, full, then back to peek. */
export function nextSnap(current: Snap): Snap {
  return SNAPS[(SNAPS.indexOf(current) + 1) % SNAPS.length];
}

/** A finger that rested before lifting is not flicking: velocity older than this many ms counts as zero. */
export const FLICK_IDLE_MS = 80;

export function releaseVelocity(velocity: number, idleMs: number): number {
  return idleMs > FLICK_IDLE_MS ? 0 : velocity;
}

/** Where a released drag lands: on a flick, the next point past where the finger let go in that direction; otherwise the nearest point. */
export function settle(height: number, velocity: number, vh: number, heights = snapHeights(vh)): Snap {
  const h = clampHeight(height, vh, heights);
  if (Math.abs(velocity) >= FLICK_PX_PER_MS) {
    const up = velocity > 0;
    const ahead = SNAPS.filter((s) => (up ? heights[s] > h : heights[s] < h));
    if (ahead.length === 0) return up ? 'full' : 'peek';
    return up ? ahead[0] : ahead[ahead.length - 1];
  }
  return SNAPS.reduce((best, s) => (Math.abs(heights[s] - h) < Math.abs(heights[best] - h) ? s : best));
}
