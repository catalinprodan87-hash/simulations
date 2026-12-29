/* Where the camera is and how it moves: around a point on the ground, never under it, and calmly from view to view. */
import type { Insets } from './props';
import { VIEW_TILT, VIEW_TURN, type P } from './plan';

/** Up and down angle of view, in degrees. */
export const LENS = 38;
export type View = { x: number; y: number; far: number; turn: number; tilt: number };

const NEAREST = 120;
const FURTHEST = 1400;
const EDGE = 620;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export const keepInside = (v: View): View => ({
  x: clamp(v.x, -EDGE, EDGE),
  y: clamp(v.y, -EDGE, EDGE),
  far: clamp(v.far, NEAREST, FURTHEST),
  turn: v.turn,
  tilt: clamp(v.tilt, 0.3, 1.35),
});

export type Size = { width: number; height: number };
/** The part of the map nothing covers. At least a strip stays, however large the sheet is. */
export function freeArea({ width, height }: Size, i: Insets) {
  const left = clamp(i.left, 0, Math.max(0, width - 80));
  const right = Math.max(left + 80, width - i.right);
  const top = clamp(i.top, 0, Math.max(0, height - 80));
  const bottom = Math.max(top + 80, height - i.bottom);
  return { left, top, right: Math.min(width, right), bottom: Math.min(height, bottom) };
}

/** A view that shows this many metres to each side of a point, in the free part of the map. */
export function viewOf(at: P, metres: { across: number; deep: number }, size: Size, insets: Insets, tilt = VIEW_TILT): View {
  const free = freeArea(size, insets);
  const half = Math.tan((LENS * Math.PI) / 360);
  const across = metres.across / (half * ((free.right - free.left) / size.height));
  // The labels on top and the row with the map credit below take a strip each.
  const deep = (metres.deep * Math.sin(tilt)) / (half * (Math.max(60, free.bottom - free.top - 70) / size.height));
  return keepInside({ x: at[0], y: at[1], far: Math.max(across, deep), turn: VIEW_TURN, tilt });
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export function between(a: View, b: View, t: number): View {
  const e = ease(clamp(t, 0, 1));
  const mix = (p: number, q: number) => p + (q - p) * e;
  const turn = Math.atan2(Math.sin(b.turn - a.turn), Math.cos(b.turn - a.turn));
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), far: Math.exp(mix(Math.log(a.far), Math.log(b.far))), turn: a.turn + turn * e, tilt: mix(a.tilt, b.tilt) };
}
/** Longer ways take longer, but never long. */
export const flightTime = (a: View, b: View) => clamp(0.7 + Math.hypot(a.x - b.x, a.y - b.y) / 260 + Math.abs(Math.log(a.far / b.far)) * 0.6, 0.7, 2);
export const isSame = (a: View, b: View) => Math.hypot(a.x - b.x, a.y - b.y) < 0.5 && Math.abs(a.far - b.far) < 1 && Math.abs(a.turn - b.turn) < 0.002 && Math.abs(a.tilt - b.tilt) < 0.002;
