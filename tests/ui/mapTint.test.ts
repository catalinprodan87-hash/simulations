import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAP_PALETTES, MOOD_COLOURS, PERSON_INK, TONE_FILLS, tintMap } from '../../src/ui/mapTint';
import type { Tone } from '../../src/ui/tone';
import { contrast } from './contrast';

const css = readFileSync('src/styles.css', 'utf8');
const darkAt = css.indexOf('prefers-color-scheme: dark');
/** `--tone-year` of a tone in the light block (first) or the dark block (after `darkAt`). */
function toneYear(n: number, from: number): string {
  const at = css.indexOf(`[data-tone='${n}']`, from);
  const body = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
  return /--tone-year:\s*(#[0-9a-fA-F]{6})/.exec(body)![1];
}

describe('map palettes', () => {
  for (const n of [1, 2, 3] as Tone[]) {
    const p = MAP_PALETTES[n];
    for (const [name, ground] of [['land', p.land], ['water', p.water]] as const) {
      it(`tone ${n}: moods, label and year read on ${name}`, () => {
        for (const [mood, colour] of Object.entries(MOOD_COLOURS)) expect(contrast(colour, ground), mood).toBeGreaterThanOrEqual(3);
        expect(contrast(TONE_FILLS[n], ground), 'focus ring').toBeGreaterThanOrEqual(3);
        expect(contrast(p.label, ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(toneYear(n, 0), ground), 'year, light').toBeGreaterThanOrEqual(3);
        expect(contrast(toneYear(n, darkAt), ground), 'year, dark').toBeGreaterThanOrEqual(3);
      });
    }
  }
});

type Layer = { id: string; type: string };
/** Paint properties MapLibre accepts per layer type (those tintMap may use); anything else throws, as the real map does. */
const PAINT: Record<string, string[]> = {
  background: ['background-color'],
  fill: ['fill-color', 'fill-opacity', 'fill-outline-color'],
  line: ['line-color'],
  symbol: ['text-color', 'text-halo-color', 'text-halo-width'],
  circle: ['circle-color', 'circle-stroke-color'],
  raster: ['raster-opacity'],
};
function fakeStyle(layers: Layer[]) {
  const calls: [string, string, unknown][] = [];
  const map = {
    getStyle: () => ({ layers }),
    setPaintProperty: (id: string, prop: string, value: unknown) => {
      const type = layers.find((l) => l.id === id)?.type;
      if (!type || !PAINT[type]?.includes(prop)) throw new Error(`${prop} is not a paint property of ${type} layer ${id}`);
      calls.push([id, prop, value]);
    },
  };
  return Object.assign(map as unknown as Parameters<typeof tintMap>[0], { calls });
}
const find = (calls: [string, string, unknown][], id: string, prop: string) => calls.find((c) => c[0] === id && c[1] === prop)?.[2];

describe('tintMap', () => {
  it('paints the known layers from the palette and leaves others alone', () => {
    const map = fakeStyle([
      { id: 'background', type: 'background' },
      { id: 'water', type: 'fill' },
      { id: 'highway_minor', type: 'line' },
      { id: 'label_city', type: 'symbol' },
      { id: 'raster', type: 'raster' },
    ]);
    tintMap(map, 2);
    const p = MAP_PALETTES[2];
    expect(find(map.calls, 'background', 'background-color')).toBe(p.land);
    expect(find(map.calls, 'water', 'fill-color')).toBe(p.water);
    expect(find(map.calls, 'highway_minor', 'line-color')).toBe(p.road);
    expect(find(map.calls, 'label_city', 'text-color')).toBe(p.label);
    expect(find(map.calls, 'label_city', 'text-halo-color')).toBe(p.halo);
    expect(find(map.calls, 'label_city', 'text-halo-width')).toBe(1.4);
    expect(map.calls.some((c) => c[0] === 'raster')).toBe(false);
  });

  it("never paints the app's own layers", () => {
    const map = fakeStyle([
      { id: 'figures', type: 'circle' },
      { id: 'character-names', type: 'symbol' },
      { id: 'characters-focus', type: 'circle' },
    ]);
    tintMap(map, 1);
    expect(map.calls).toEqual([]);
  });

  it('does not throw when the style has none of the known layers', () => {
    expect(() => tintMap(fakeStyle([{ id: 'x', type: 'fill' }]), 3)).not.toThrow();
    expect(() => tintMap({ getStyle: () => undefined, setPaintProperty: () => {} } as never, 3)).not.toThrow();
  });
});

describe('colours copied into CSS and the map', () => {
  const styles = readFileSync('src/styles.css', 'utf8');
  const mapCss = readFileSync('src/ui/MapView.css', 'utf8');
  const rule = (sel: string) => {
    const at = mapCss.indexOf(`${sel} {`);
    return mapCss.slice(at, mapCss.indexOf('}', at));
  };

  it('TONE_FILLS equals each tone\'s --tone-fill in styles.css', () => {
    for (const n of [1, 2, 3] as Tone[]) {
      const at = styles.indexOf(`[data-tone='${n}']`);
      const body = styles.slice(styles.indexOf('{', at), styles.indexOf('}', at));
      expect(/--tone-fill:\s*(#[0-9a-f]{6})/i.exec(body)![1]).toBe(TONE_FILLS[n]);
    }
  });

  it('the key dots equal MOOD_COLOURS and the person dot equals PERSON_INK', () => {
    for (const mood of ['good', 'ok', 'low'] as const)
      expect(new RegExp(`\\.map__dot--${mood} \\{ background: (#[0-9a-f]{6})`, 'i').exec(mapCss)![1]).toBe(MOOD_COLOURS[mood]);
    expect(/background: (#[0-9a-f]{6})/i.exec(rule('.map__dot--person'))![1]).toBe(PERSON_INK);
    expect(/0 0 0 3\.5px (#[0-9a-f]{6})/i.exec(rule('.map__dot--person'))![1], 'its outer ring').toBe(PERSON_INK);
  });
});
