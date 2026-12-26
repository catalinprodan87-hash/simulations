import type { Map as MapLibreMap } from 'maplibre-gl';
import type { Tone } from './tone';

/** Crowd dot colours by mood; MapView.css uses the same values for the key. */
export const MOOD_COLOURS = { good: '#1a1844', ok: '#66688f', low: '#b0245e' };

/** The ink of the named people and the map's own text; MapView.css uses it for the person dot. */
export const PERSON_INK = '#1a1844';

/** A future's fill colour, as in styles.css (`--tone-fill`): the map's own layers cannot read CSS variables. */
export const TONE_FILLS: Record<Tone, string> = { 1: '#4246d8', 2: '#c7401f', 3: '#0d7f69' };

export type MapPalette = {
  land: string;
  halo: string;
  water: string;
  waterLine: string;
  urban: string;
  park: string;
  building: string;
  road: string;
  casing: string;
  rail: string;
  boundary: string;
  label: string;
};

const palette = (land: string, c: Omit<MapPalette, 'land' | 'halo'>): MapPalette => ({ land, halo: land, ...c });

/** One pale colour world per future, with the same number as the tone. Roads stay white in all three. */
export const MAP_PALETTES: Record<Tone, MapPalette> = {
  1: palette('#e9e9f8', { water: '#c4c6f0', waterLine: '#b3b6ec', urban: '#dfe0f6', park: '#dcdff3', building: '#d4d5f0', road: '#ffffff', casing: '#cfd0ec', rail: '#c5c6e6', boundary: '#8d8fc4', label: '#3f4170' }),
  2: palette('#fbeae4', { water: '#f0c9bc', waterLine: '#e9b8a8', urban: '#f6dfd7', park: '#f3dcd2', building: '#eed3c8', road: '#ffffff', casing: '#efcfc3', rail: '#e6c3b6', boundary: '#b98573', label: '#5a3226' }),
  3: palette('#e1f1ec', { water: '#b3dbd0', waterLine: '#9fd0c3', urban: '#d6ebe4', park: '#d0e8e0', building: '#c8e2da', road: '#ffffff', casing: '#c2dfd6', rail: '#b6d6cc', boundary: '#6fa597', label: '#1f4a41' }),
};

/** The app's own layers: the tint must never repaint them. */
const OWN_LAYERS = new Set(['figures', 'characters-focus', 'characters-halo', 'characters', 'character-names']);

/** Recolours the OpenFreeMap "positron" style by matching layer ids and types (as docs/mockups/shared/map.js does). */
export function tintMap(map: Pick<MapLibreMap, 'getStyle' | 'setPaintProperty'>, tone: Tone): void {
  const c = MAP_PALETTES[tone];
  for (const { id, type } of map.getStyle()?.layers ?? []) {
    if (OWN_LAYERS.has(id)) continue;
    const set = (prop: string, value: string | number) => map.setPaintProperty(id, prop as never, value as never); // property names are checked by the tests, not the types
    if (id === 'background') set('background-color', c.land);
    else if (id === 'water') set('fill-color', c.water);
    else if (id === 'waterway') set('line-color', c.waterLine);
    else if (id === 'park' || id.startsWith('landcover_wood')) {
      set('fill-color', c.park);
      set('fill-opacity', 1);
    } else if (id === 'landuse_residential') {
      set('fill-color', c.urban);
      set('fill-opacity', 1);
    } else if (id.startsWith('landcover')) set('fill-color', c.land);
    else if (id === 'building') {
      set('fill-color', c.building);
      set('fill-outline-color', c.building);
    } else if (type === 'line' && /casing/.test(id)) set('line-color', c.casing);
    else if (type === 'line' && /highway|road|tunnel|aeroway|motorway|major/.test(id)) set('line-color', c.road);
    else if (type === 'line' && /railway/.test(id)) set('line-color', c.rail);
    else if (type === 'line' && /boundary/.test(id)) set('line-color', c.boundary);
    else if (type === 'symbol') {
      set('text-color', c.label);
      set('text-halo-color', c.halo);
      set('text-halo-width', 1.4);
    }
  }
}
