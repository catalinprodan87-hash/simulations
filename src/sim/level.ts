import type { Level } from '../data/schema';

/** Zoom bands (spec §10): world below 5, Romania 5 to just under 9, Bucharest 9 and up. */
export const ROMANIA_MIN_ZOOM = 5;
export const BUCHAREST_MIN_ZOOM = 9;

export function levelForZoom(z: number): Level {
  if (z < ROMANIA_MIN_ZOOM) return 'world';
  if (z < BUCHAREST_MIN_ZOOM) return 'romania';
  return 'bucharest';
}

/** Where the camera goes when a level is picked with the buttons. */
export const LEVEL_VIEWS: Record<Level, { center: [number, number]; zoom: number }> = {
  world: { center: [15, 25], zoom: 1.3 },
  romania: { center: [25, 45.9], zoom: 5.9 },
  bucharest: { center: [26.1, 44.435], zoom: 10.6 },
};
