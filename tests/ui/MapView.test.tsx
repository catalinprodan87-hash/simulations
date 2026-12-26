import { readFileSync } from 'node:fs';
import { useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVEL_VIEWS } from '../../src/sim/level';
import { drift, generateFigures } from '../../src/sim/figures';
import type { Character, Story } from '../../src/data/schema';
import type { TimelineState } from '../../src/sim/timeline';
import { MapView, aimCamera } from '../../src/ui/MapView';
import { Sheet } from '../../src/ui/Sheet';
import { makeData } from './makeData';

type Handler = (e?: unknown) => void;

// MapLibre needs WebGL, which jsdom lacks: a stand-in records what MapView asks of the map and lets tests fire map events.
const fake = vi.hoisted(() => {
  const state = { last: undefined as undefined | FakeMap, throwOnCreate: false, rendered: [] as unknown[], lastData: {} as Record<string, { features: unknown[] }> };
  class FakeMap {
    handlers: Record<string, Handler[]> = {};
    zoom: number;
    flown: unknown[] = [];
    removed = false;
    opts: { zoom: number; center?: [number, number] };
    jumped: unknown[] = [];
    constructor(opts: { zoom: number; center?: [number, number] }) {
      if (state.throwOnCreate) throw new Error('WebGL not supported');
      this.opts = opts;
      this.zoom = opts.zoom;
      state.last = this;
    }
    on(type: string, fn: Handler) {
      (this.handlers[type] ??= []).push(fn);
      return this;
    }
    emit(type: string, e?: unknown) {
      for (const fn of this.handlers[type] ?? []) fn(e);
    }
    addControl() {}
    paints: [string, string, unknown][] = [];
    getStyle() {
      return { layers: [{ id: 'background', type: 'background' }] };
    }
    setPaintProperty(id: string, prop: string, value: unknown) {
      if (this.removed) throw new Error('painted a removed map');
      this.paints.push([id, prop, value]);
    }
    background() {
      return this.paints.filter((p) => p[0] === 'background').map((p) => p[2]).at(-1);
    }
    addSource() {}
    addLayer() {}
    getSource(id: string) {
      return { setData: (d: { features: unknown[] }) => ((state.lastData[id] = d), Promise.resolve()) };
    }
    getZoom() {
      return this.zoom;
    }
    center = { lng: 15, lat: 25 };
    eased: unknown[] = [];
    moving = false;
    isMoving() {
      return this.moving;
    }
    flyTo(o: unknown, eventData?: unknown) {
      if (this.moving) this.emit('moveend', {}); // as MapLibre does: a new flight first ends the one under way
      this.moving = true;
      this.flown.push(o);
      this.flightData.push(eventData);
    }
    flightData: unknown[] = [];
    jumpTo(o: unknown, eventData?: unknown) {
      this.jumped.push(o);
      this.jumpData.push(eventData);
    }
    jumpData: unknown[] = [];
    easeTo(o: unknown) {
      this.eased.push(o);
    }
    getCenter() {
      return this.center;
    }
    queryRenderedFeatures() {
      return state.rendered;
    }
    getCanvas() {
      return { style: {} };
    }
    remove() {
      this.removed = true;
    }
  }
  return { state, FakeMap };
});

vi.mock('maplibre-gl', () => ({ Map: fake.FakeMap, NavigationControl: class {}, setWorkerUrl: () => {} }));

const base: TimelineState = { future: 'ai-boom', year: 2030, level: 'world', playing: false, speed: 1 };

function setup(state: TimelineState = base) {
  const handlers = { onZoomLevel: vi.fn(), onSelectCharacter: vi.fn(), onSelectFigure: vi.fn() };
  const utils = render(
    <MapView data={makeData()} state={state} {...handlers}>
      <p>Panel here</p>
    </MapView>,
  );
  return { ...handlers, ...utils };
}

const mapReady = () => waitFor(() => expect(fake.state.last).toBeDefined());

describe('aimCamera', () => {
  // A phone's map (390 by 338) with the meet button, the dot key, the zoom buttons and everything from the credit down.
  const size = { width: 390, height: 338 };
  const covered = [
    { left: 8, top: 8, right: 250, bottom: 52 },
    { left: 8, top: 60, right: 131, bottom: 150 },
    { left: 336, top: 10, right: 380, bottom: 99 },
    { left: 0, top: 220, right: 390, bottom: 338 },
  ];
  /** Where a place lands on the map, in Web Mercator. */
  const at = (view: { center: [number, number]; zoom: number }, [lng, lat]: [number, number], size = { width: 390, height: 338 }) => {
    const world = 512 * 2 ** view.zoom;
    const y = (d: number) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (d * Math.PI) / 360)) / (2 * Math.PI);
    return { x: size.width / 2 + ((lng - view.center[0]) / 360) * world, y: size.height / 2 + (y(lat) - y(view.center[1])) * world };
  };
  const clear = (p: { x: number; y: number }) =>
    p.x > 0 && p.x < size.width && p.y > 0 && p.y < size.height && covered.every((b) => p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom);

  it('leaves a camera alone when its people are already clear, or when nothing is measured', () => {
    const view = { center: [3.38, 6.52] as [number, number], zoom: 2.5 };
    expect(aimCamera(view, [[3.38, 6.52]], size, covered.slice(0, 3))).toEqual(view);
    expect(aimCamera(view, [], size, covered)).toEqual(view);
    expect(aimCamera(view, [[3.38, 6.52]], { width: 0, height: 0 }, [])).toEqual(view);
  });

  it('moves the map so a person under the credit is clear of everything over the map', () => {
    const view = { center: [10, 20] as [number, number], zoom: 1.6 };
    const lagos: [number, number] = [3.3792, 6.5244];
    expect(clear(at(view, lagos))).toBe(false);
    const aimed = aimCamera(view, [lagos], size, covered);
    expect(aimed.zoom).toBe(1.6);
    expect(clear(at(aimed, lagos))).toBe(true);
  });

  it('zooms out only when two people do not fit at the scene\'s zoom', () => {
    const lagos: [number, number] = [3.3792, 6.5244];
    const saoPaulo: [number, number] = [-46.6333, -23.5505];
    const wide = aimCamera({ center: [-21.6, -8.5], zoom: 1.8 }, [lagos, saoPaulo], size, covered);
    expect(wide.zoom).toBe(1.8);
    const close = aimCamera({ center: [-21.6, -8.5], zoom: 3 }, [lagos, saoPaulo], size, covered);
    expect(close.zoom).toBeLessThan(3);
    for (const v of [wide, close]) for (const p of [lagos, saoPaulo]) expect(clear(at(v, p))).toBe(true);
  });

  // The maps of three phones and what lies over them, as measured in the browser with the dot key at its longest (five
  // rows): the meet button, the key, the zoom buttons, and everything from the credit down.
  const PHONES = [
    { phone: '390x844', size: { width: 390, height: 338 }, creditTop: 219 },
    { phone: '360x640', size: { width: 360, height: 280 }, creditTop: 159 },
    { phone: '320x568', size: { width: 320, height: 280 }, creditTop: 159 },
  ];
  const FINGER = 14; // half the least room a finger needs

  for (const { phone, size, creditTop } of PHONES) {
    it(`finds a view for every scene of the three real stories at ${phone}, with each person in focus free to tap`, () => {
      const over = [
        { left: 8, top: 8, right: 250, bottom: 52 },
        { left: 8, top: 60, right: 144, bottom: 158 },
        { left: size.width - 54, top: 11, right: size.width - 10, bottom: 99 },
        { left: 0, top: creditTop, right: size.width, bottom: size.height },
      ];
      const hidden = { before: [] as string[], after: [] as string[] };
      for (const future of ['ai-boom', 'fractured', 'managed']) {
        const read = (file: string) => JSON.parse(readFileSync(`public/simulations/mankind-2040/futures/${future}/${file}.json`, 'utf8'));
        const people = read('characters') as Character[];
        (read('story') as Story).scenes.forEach((scene, i) => {
          const homes = people.filter((c) => scene.focusCharacters.includes(c.id)).map((c) => c.home);
          expect(homes).toHaveLength(scene.focusCharacters.length);
          const aimed = aimCamera(scene.camera, homes, size, over);
          for (const [when, view] of [['before', scene.camera], ['after', aimed]] as const) {
            const free = homes.every((home) => {
              const { x, y } = at(view, home, size);
              const p = { left: x - FINGER, right: x + FINGER, top: y - FINGER, bottom: y + FINGER };
              // Half a pixel is lost in the rounding from pixels to degrees and back.
              return (
                p.left > -0.5 && p.right < size.width + 0.5 && p.top > -0.5 && p.bottom < size.height + 0.5 &&
                over.every((b) => p.right < b.left + 0.5 || p.left > b.right - 0.5 || p.bottom < b.top + 0.5 || p.top > b.bottom - 0.5)
              );
            });
            if (!free) hidden[when].push(`${future} scene ${i + 1}`);
          }
        });
      }
      expect(hidden.after).toEqual([]);
      expect(hidden.before.length, 'the aim has something to do').toBeGreaterThan(0);
    });
  }
});

describe('MapView', () => {
  describe('the tint', () => {
    const view = (future: TimelineState['future']) => (
      <MapView data={makeData()} state={{ ...base, future }} onZoomLevel={vi.fn()} onSelectCharacter={vi.fn()} onSelectFigure={vi.fn()} />
    );

    it("paints the map in the state's future colour after load, and again when the future changes", async () => {
      fake.state.last = undefined;
      const { rerender } = render(view('ai-boom'));
      await mapReady();
      const map = fake.state.last!;
      act(() => map.emit('load'));
      expect(map.background()).toBe('#e9e9f8');
      rerender(view('fractured'));
      expect(map.background()).toBe('#fbeae4');
    });

    it("recolours the story focus ring with the future's fill", async () => {
      fake.state.last = undefined;
      const { rerender } = render(view('ai-boom'));
      await mapReady();
      const map = fake.state.last!;
      act(() => map.emit('load'));
      const ring = () => map.paints.filter((p) => p[0] === 'characters-focus' && p[1] === 'circle-stroke-color').map((p) => p[2]).at(-1);
      expect(ring()).toBe('#4246d8');
      rerender(view('fractured'));
      expect(ring()).toBe('#c7401f');
    });

    it('ends on the latest future when it changed before the map loaded', async () => {
      fake.state.last = undefined;
      const { rerender } = render(view('ai-boom'));
      await mapReady();
      const map = fake.state.last!;
      rerender(view('managed'));
      expect(map.paints).toEqual([]);
      act(() => map.emit('load'));
      expect(map.background()).toBe('#e1f1ec');
    });

    it('tints on style.load too, so the grey map never shows', async () => {
      fake.state.last = undefined;
      render(view('fractured'));
      await mapReady();
      act(() => fake.state.last!.emit('style.load'));
      expect(fake.state.last!.background()).toBe('#fbeae4');
    });

    it('never paints a map that failed or was removed', async () => {
      fake.state.throwOnCreate = true;
      render(view('ai-boom'));
      expect(await screen.findByText(/Map unavailable/)).toBeInTheDocument();
      fake.state.throwOnCreate = false;
      fake.state.last = undefined;
      const { rerender } = render(view('ai-boom'));
      await mapReady();
      const map = fake.state.last!;
      act(() => map.emit('error', { error: new Error('style failed') }));
      expect(map.removed).toBe(true);
      expect(() => act(() => map.emit('style.load'))).not.toThrow();
      rerender(view('managed'));
      expect(map.paints).toEqual([]);
    });
  });

  it('shows "Map unavailable" when the style fails to load, and the panel still renders', async () => {
    fake.state.last = undefined;
    setup();
    await mapReady();
    act(() => fake.state.last!.emit('error', { error: new Error('tiles failed') }));
    expect(await screen.findByText(/Map unavailable/)).toBeInTheDocument();
    expect(screen.getByText('Panel here')).toBeInTheDocument();
  });

  it('shows "Map unavailable" when the map cannot be created (no WebGL)', async () => {
    fake.state.throwOnCreate = true;
    setup();
    expect(await screen.findByText(/Map unavailable/)).toBeInTheDocument();
    expect(screen.getByText('Panel here')).toBeInTheDocument();
    fake.state.throwOnCreate = false;
  });

  it('keeps the map when a single tile fails during the first load', async () => {
    fake.state.last = undefined;
    setup();
    await mapReady();
    act(() => fake.state.last!.emit('error', { error: new Error('503'), sourceId: 'openmaptiles', tile: {} }));
    expect(screen.queryByText(/Map unavailable/)).not.toBeInTheDocument();
    expect(fake.state.last!.removed).toBe(false);
  });

  it('removes the broken map when it shows the notice, so nothing keeps running behind it', async () => {
    fake.state.last = undefined;
    setup();
    await mapReady();
    const map = fake.state.last!;
    act(() => map.emit('error', { error: new Error('style failed') }));
    expect(await screen.findByText(/Map unavailable/)).toBeInTheDocument();
    expect(map.removed).toBe(true);
  });

  it('ignores a tile error after the map has loaded', async () => {
    fake.state.last = undefined;
    setup();
    await mapReady();
    act(() => {
      fake.state.last!.emit('load');
      fake.state.last!.emit('error', { error: new Error('one tile') });
    });
    expect(screen.queryByText(/Map unavailable/)).not.toBeInTheDocument();
  });

  describe('tiles failing after the map has loaded', () => {
    const tileError = { error: new Error('503'), sourceId: 'openmaptiles', tile: {} };
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());
    const loadedMap = async () => {
      fake.state.last = undefined;
      setup();
      await vi.waitFor(() => expect(fake.state.last).toBeDefined());
      act(() => fake.state.last!.emit('load'));
      return fake.state.last!;
    };

    it('shows the notice when several tile errors arrive and no tile loads', async () => {
      const map = await loadedMap();
      act(() => { for (let i = 0; i < 3; i++) map.emit('error', tileError); });
      expect(screen.queryByText(/Map unavailable/)).not.toBeInTheDocument();
      act(() => { vi.advanceTimersByTime(5000); });
      expect(screen.getByText(/Map unavailable/)).toBeInTheDocument();
      expect(screen.getByText('Panel here')).toBeInTheDocument();
      expect(map.removed).toBe(true);
    });

    it('keeps the map when a tile loads after the errors', async () => {
      const map = await loadedMap();
      act(() => { for (let i = 0; i < 3; i++) map.emit('error', tileError); });
      act(() => map.emit('sourcedata', { tile: {} }));
      act(() => { vi.advanceTimersByTime(5000); });
      expect(screen.queryByText(/Map unavailable/)).not.toBeInTheDocument();
      expect(map.removed).toBe(false);
    });

    it('keeps the map after only one or two tile errors', async () => {
      const map = await loadedMap();
      act(() => { map.emit('error', tileError); map.emit('error', tileError); });
      act(() => { vi.advanceTimersByTime(10000); });
      expect(screen.queryByText(/Map unavailable/)).not.toBeInTheDocument();
    });
  });

  it('reports the level for the zoom after a zoom, only when it changes', async () => {
    fake.state.last = undefined;
    const { onZoomLevel } = setup();
    await mapReady();
    const map = fake.state.last!;
    map.zoom = 9.5;
    act(() => map.emit('zoomend'));
    expect(onZoomLevel).toHaveBeenCalledWith('bucharest');
    onZoomLevel.mockClear();
    map.zoom = 3;
    act(() => map.emit('zoomend'));
    expect(onZoomLevel).not.toHaveBeenCalled();
  });

  it('flies to a level picked with the buttons', async () => {
    fake.state.last = undefined;
    const { rerender } = setup();
    await mapReady();
    rerender(
      <MapView data={makeData()} state={{ ...base, level: 'romania' }} onZoomLevel={vi.fn()} onSelectCharacter={vi.fn()} onSelectFigure={vi.fn()}>
        <p>Panel here</p>
      </MapView>,
    );
    expect(fake.state.last!.flown).toContainEqual(expect.objectContaining(LEVEL_VIEWS.romania));
  });

  describe('with reduced motion', () => {
    beforeEach(() => vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} })));
    afterEach(() => vi.unstubAllGlobals());

    it('jumps to a level picked with the buttons instead of flying', async () => {
      fake.state.last = undefined;
      const { rerender } = setup();
      await mapReady();
      rerender(
        <MapView data={makeData()} state={{ ...base, level: 'romania' }} onZoomLevel={vi.fn()} onSelectCharacter={vi.fn()} onSelectFigure={vi.fn()}>
          <p>Panel here</p>
        </MapView>,
      );
      expect(fake.state.last!.flown).toHaveLength(0);
      expect(fake.state.last!.jumped).toEqual([expect.objectContaining(LEVEL_VIEWS.romania)]);
    });

    it('jumps instead of gliding when a zoom lands far from the level crowd', async () => {
      fake.state.last = undefined;
      setup();
      await mapReady();
      const map = fake.state.last!;
      map.zoom = 6;
      map.center = { lng: 100, lat: 0 };
      act(() => map.emit('zoomend'));
      expect(map.eased).toHaveLength(0);
      expect(map.jumped).toEqual([expect.objectContaining({ center: LEVEL_VIEWS.romania.center })]);
    });
  });

  it('opens a character, preferring it over a dot under the same tap', async () => {
    fake.state.last = undefined;
    const { onSelectCharacter, onSelectFigure } = setup();
    await mapReady();
    fake.state.rendered = [
      { layer: { id: 'figures' }, properties: { id: 'f3' } },
      { layer: { id: 'characters' }, properties: { id: 'maria' } },
    ];
    act(() => fake.state.last!.emit('click', { point: { x: 10, y: 10 } }));
    expect(onSelectCharacter).toHaveBeenCalledWith('maria');
    expect(onSelectFigure).not.toHaveBeenCalled();
  });

  it('opens a background figure with its age, job and mood', async () => {
    fake.state.last = undefined;
    const { onSelectFigure } = setup();
    await mapReady();
    fake.state.rendered = [{ layer: { id: 'figures' }, properties: { id: 'f3', ageBand: '30-44', jobFamily: 'care', mood: 'ok' } }];
    act(() => fake.state.last!.emit('click', { point: { x: 10, y: 10 } }));
    expect(onSelectFigure).toHaveBeenCalledWith({ ageBand: '30-44', jobFamily: 'care', mood: 'ok' });
  });

  it('draws at most 2,000 dots on a phone-width screen', async () => {
    fake.state.last = undefined;
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390);
    const data = makeData();
    const shares = { ageBands: { '0-17': 20, '30-44': 80 }, jobFamilies: { child: 20, office: 80 }, moods: { ok: 100 } };
    data.futures['ai-boom'].populationMix = [{ level: 'world', years: { '2030': shares } }];
    render(
      <MapView data={data} state={base} onZoomLevel={vi.fn()} onSelectCharacter={vi.fn()} onSelectFigure={vi.fn()}>
        <p>Panel here</p>
      </MapView>,
    );
    await mapReady();
    act(() => fake.state.last!.emit('load'));
    await waitFor(() => expect(fake.state.lastData.figures?.features).toHaveLength(2000));
  });

  describe('the drift loop', () => {
    const shares = { ageBands: { '0-17': 20, '30-44': 80 }, jobFamilies: { child: 20, office: 80 }, moods: { ok: 100 } };
    const withCrowd = () => {
      const data = makeData();
      data.futures['ai-boom'].populationMix = [{ level: 'world', years: { '2030': shares, '2031': shares } }];
      return data;
    };
    let frames: Map<number, FrameRequestCallback>;
    let observe: (visible: boolean) => void;
    const runFrame = (t: number) => act(() => [...frames.entries()].forEach(([id, cb]) => (frames.delete(id), cb(t))));

    beforeEach(() => {
      frames = new Map();
      let next = 1;
      vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => (frames.set(next, cb), next++));
      vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
            observe = (visible) => act(() => cb([{ isIntersecting: visible }]));
          }
          observe() {}
          disconnect() {}
        },
      );
    });
    afterEach(() => vi.unstubAllGlobals());

    async function start(state = base) {
      fake.state.last = undefined;
      fake.state.lastData = {};
      const utils = render(
        <MapView data={withCrowd()} state={state} onZoomLevel={vi.fn()} onSelectCharacter={vi.fn()} onSelectFigure={vi.fn()} />,
      );
      await mapReady();
      act(() => fake.state.last!.emit('load'));
      await waitFor(() => expect(fake.state.lastData.figures).toBeDefined());
      return utils;
    }

    it('starts each new crowd already drifted, so dots do not jump when the year changes', async () => {
      vi.spyOn(performance, 'now').mockReturnValue(5000);
      await start();
      const home = generateFigures(withCrowd().futures['ai-boom'].populationMix, 'world', 2030, 3500, 11)[0].lngLat;
      const first = fake.state.lastData.figures.features[0] as { geometry: { coordinates: number[] } };
      expect(first.geometry.coordinates).toEqual(drift(home, 0, 5000, 0.45));
    });

    it('rests while a modal sheet is open and carries on when it closes', async () => {
      fake.state.last = undefined;
      fake.state.lastData = {};
      const tree = (open: boolean) => (
        <>
          <MapView data={withCrowd()} state={base} onZoomLevel={vi.fn()} onSelectCharacter={vi.fn()} onSelectFigure={vi.fn()} />
          {open && (
            <Sheet title="T" onClose={() => {}}>
              <p>x</p>
            </Sheet>
          )}
        </>
      );
      const { rerender } = render(tree(false));
      await mapReady();
      act(() => fake.state.last!.emit('load'));
      await waitFor(() => expect(fake.state.lastData.figures).toBeDefined());
      expect(frames.size).toBe(1);
      rerender(tree(true));
      expect(frames.size).toBe(0);
      fake.state.lastData = {};
      runFrame(5000);
      expect(fake.state.lastData.figures).toBeUndefined();
      rerender(tree(false));
      expect(frames.size).toBe(1);
      runFrame(6000);
      expect(fake.state.lastData.figures).toBeDefined();
    });

    it('runs one animation loop, pauses while the map is off-screen, and stops on unmount', async () => {
      const { unmount } = await start();
      expect(frames.size).toBe(1);
      fake.state.lastData = {};
      runFrame(1000);
      expect(fake.state.lastData.figures).toBeDefined();
      expect(frames.size).toBe(1);

      observe(false);
      fake.state.lastData = {};
      runFrame(2000);
      expect(fake.state.lastData.figures).toBeUndefined();
      expect(frames.size).toBe(1);

      observe(true);
      runFrame(3000);
      expect(fake.state.lastData.figures).toBeDefined();
      unmount();
      expect(frames.size).toBe(0);
    });
  });

  it('ignores zoom events from a level-button flight, so the level does not flicker mid-flight', async () => {
    fake.state.last = undefined;
    const { onZoomLevel, rerender } = setup();
    await mapReady();
    const map = fake.state.last!;
    rerender(
      <MapView data={makeData()} state={{ ...base, level: 'bucharest' }} onZoomLevel={onZoomLevel} onSelectCharacter={vi.fn()} onSelectFigure={vi.fn()}>
        <p>Panel here</p>
      </MapView>,
    );
    const tag = map.flightData[map.flightData.length - 1];
    expect(tag).toBeTruthy();
    map.zoom = 6; // interrupted half way, in the Romania band
    act(() => map.emit('zoomend', tag));
    expect(onZoomLevel).not.toHaveBeenCalled();
  });

  it('glides toward Romania when a zoom enters its band somewhere else', async () => {
    fake.state.last = undefined;
    const { onZoomLevel } = setup();
    await mapReady();
    const map = fake.state.last!;
    map.zoom = 6;
    map.center = { lng: 2.3, lat: 48.8 }; // over France
    act(() => map.emit('zoomend'));
    expect(onZoomLevel).toHaveBeenCalledWith('romania');
    expect(map.eased).toContainEqual(expect.objectContaining({ center: LEVEL_VIEWS.romania.center }));
  });

  it('does not move the camera when a zoom enters the band over Romania itself', async () => {
    fake.state.last = undefined;
    setup();
    await mapReady();
    const map = fake.state.last!;
    map.zoom = 6;
    map.center = { lng: 24.5, lat: 45.8 };
    act(() => map.emit('zoomend'));
    expect(map.eased).toEqual([]);
  });

  it('says ⌘ + scroll on a Mac and Ctrl + scroll elsewhere', async () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const first = setup();
    expect(await screen.findByText(/⌘ \+ scroll/)).toBeInTheDocument();
    first.unmount();
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
    setup();
    expect(await screen.findByText(/Ctrl \+ scroll/)).toBeInTheDocument();
  });

  it('caps a phone held sideways at 2,000 dots (touch screens count their shorter side)', async () => {
    fake.state.last = undefined;
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(844);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(390);
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), addEventListener() {}, removeEventListener() {} }));
    const data = makeData();
    const shares = { ageBands: { '0-17': 20, '30-44': 80 }, jobFamilies: { child: 20, office: 80 }, moods: { ok: 100 } };
    data.futures['ai-boom'].populationMix = [{ level: 'world', years: { '2030': shares } }];
    render(<MapView data={data} state={base} onZoomLevel={vi.fn()} onSelectCharacter={vi.fn()} onSelectFigure={vi.fn()} />);
    await mapReady();
    act(() => fake.state.last!.emit('load'));
    await waitFor(() => expect(fake.state.lastData.figures?.features).toHaveLength(2000));
    vi.unstubAllGlobals();
  });

  it('lets keyboard users meet someone in the crowd', async () => {
    fake.state.last = undefined;
    const onSelectFigure = vi.fn();
    const data = makeData();
    const shares = { ageBands: { '30-44': 100 }, jobFamilies: { care: 100 }, moods: { good: 100 } };
    data.futures['ai-boom'].populationMix = [{ level: 'world', years: { '2030': shares } }];
    render(<MapView data={data} state={base} onZoomLevel={vi.fn()} onSelectCharacter={vi.fn()} onSelectFigure={onSelectFigure} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Meet someone in the crowd' }));
    expect(onSelectFigure).toHaveBeenCalledWith({ ageBand: '30-44', jobFamily: 'care', mood: 'good' });
  });

  describe('story camera and highlight', () => {
    const camA = { center: [26.1, 44.43] as [number, number], zoom: 10.2 };
    const camB = { center: [23.6, 46.77] as [number, number], zoom: 6.4 };
    const view = (props: Partial<React.ComponentProps<typeof MapView>>, level: TimelineState['level'] = 'world') => (
      <MapView data={makeData()} state={{ ...base, level }} onZoomLevel={vi.fn()} onSelectCharacter={vi.fn()} onSelectFigure={vi.fn()} {...props}>
        <p>Panel here</p>
      </MapView>
    );

    it('starts where the camera says, not at the level view', async () => {
      fake.state.last = undefined;
      render(view({ camera: camA }));
      await mapReady();
      expect(fake.state.last!.opts).toMatchObject({ center: camA.center, zoom: camA.zoom });
    });

    it('flies to the camera when it changes, tagged as its own move so the level never changes', async () => {
      fake.state.last = undefined;
      const { rerender } = render(view({ camera: camA }));
      await mapReady();
      const map = fake.state.last!;
      expect(map.flown).toHaveLength(0);
      rerender(view({ camera: camB }, 'romania'));
      expect(map.flown).toEqual([expect.objectContaining({ center: camB.center, zoom: camB.zoom })]);
      expect(map.flightData[0]).toEqual({ ownMove: true });
    });

    it('does not fly again for an equal camera object, nor to the level view when a camera drives the map', async () => {
      fake.state.last = undefined;
      const { rerender } = render(view({ camera: camA }));
      await mapReady();
      const map = fake.state.last!;
      rerender(view({ camera: { center: [...camA.center], zoom: camA.zoom } }));
      rerender(view({ camera: { center: [...camA.center], zoom: camA.zoom } }, 'bucharest'));
      expect(map.flown).toHaveLength(0);
    });

    it('jumps instead of flying when the visitor prefers reduced motion', async () => {
      vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
      fake.state.last = undefined;
      const { rerender } = render(view({ camera: camA }));
      await mapReady();
      const map = fake.state.last!;
      expect(map.jumped).toEqual([expect.objectContaining({ center: camA.center, zoom: camA.zoom })]); // the first scene, aimed before it is drawn
      map.jumped.length = 0;
      rerender(view({ camera: camB }, 'romania'));
      expect(map.flown).toHaveLength(0);
      expect(map.jumped).toEqual([expect.objectContaining({ center: camB.center, zoom: camB.zoom })]);
      vi.unstubAllGlobals();
    });

    describe('when the map is resized (a phone is turned)', () => {
      const open = async (props: Partial<React.ComponentProps<typeof MapView>> = { camera: camA, cameraKey: 0 }) => {
        fake.state.last = undefined;
        const utils = render(view(props));
        await mapReady();
        const map = fake.state.last!;
        map.jumped.length = map.jumpData.length = 0;
        return { map, ...utils };
      };

      it("goes back to the scene's camera at once, as its own move", async () => {
        const { map } = await open();
        act(() => map.emit('resize'));
        expect(map.jumped).toEqual([expect.objectContaining({ center: camA.center, zoom: camA.zoom })]);
        expect(map.jumpData).toEqual([{ ownMove: true }]);
        expect(map.flown).toHaveLength(0);
      });

      it('leaves a map the visitor has moved alone, until the next scene moves it again', async () => {
        const { map, rerender } = await open();
        act(() => map.emit('move', { originalEvent: {} })); // a drag, a pinch or the + button
        act(() => map.emit('resize'));
        expect(map.jumped).toHaveLength(0);
        rerender(view({ camera: camB, cameraKey: 1 }));
        map.moving = false; // the flight there is over
        act(() => map.emit('resize'));
        expect(map.jumped).toEqual([expect.objectContaining({ center: camB.center, zoom: camB.zoom })]);
      });

      it('lets a flight finish first (an address bar folding away must not cut it short), then aims once', async () => {
        const { map, rerender } = await open();
        rerender(view({ camera: camB, cameraKey: 1 }));
        act(() => map.emit('resize'));
        act(() => map.emit('resize'));
        expect(map.jumped).toHaveLength(0);
        map.moving = false;
        act(() => map.emit('moveend', { ownMove: true }));
        act(() => map.emit('moveend', { ownMove: true }));
        expect(map.jumped).toEqual([expect.objectContaining({ center: camB.center, zoom: camB.zoom })]);
      });

      it('does not aim after the flight if the visitor took hold of the map meanwhile', async () => {
        const { map, rerender } = await open();
        rerender(view({ camera: camB, cameraKey: 1 }));
        act(() => map.emit('resize'));
        act(() => map.emit('move', { originalEvent: {} }));
        map.moving = false;
        act(() => map.emit('moveend', { originalEvent: {} }));
        expect(map.jumped).toHaveLength(0);
      });

      it('a next scene that cuts the flight short still flies: the waiting aim is dropped', async () => {
        const { map, rerender } = await open();
        rerender(view({ camera: camB, cameraKey: 1 }));
        act(() => map.emit('resize'));
        rerender(view({ camera: camA, cameraKey: 2 }));
        expect(map.flown).toHaveLength(2);
        expect(map.jumped).toHaveLength(0);
      });

      it("does not count the map's own moves, or a resize's, as the visitor's", async () => {
        const { map } = await open();
        act(() => map.emit('move', { ownMove: true }));
        act(() => map.emit('move', {}));
        act(() => map.emit('resize'));
        expect(map.jumped).toHaveLength(1);
      });

      it('stays where it is in Explore, which has no scene', async () => {
        const { map } = await open({});
        act(() => map.emit('resize'));
        expect(map.jumped).toHaveLength(0);
      });
    });

    it('with a camera, a manual zoom into another band neither changes the level nor glides', async () => {
      fake.state.last = undefined;
      const onZoomLevel = vi.fn();
      render(view({ camera: camA, onZoomLevel }));
      await mapReady();
      const map = fake.state.last!;
      map.zoom = 6;
      map.center = { lng: 100, lat: 0 };
      act(() => map.emit('zoomend'));
      expect(onZoomLevel).not.toHaveBeenCalled();
      expect(map.eased).toHaveLength(0);
    });

    it('flies again for a new cameraKey even when the camera values are the same', async () => {
      fake.state.last = undefined;
      const { rerender } = render(view({ camera: camA, cameraKey: 0 }));
      await mapReady();
      const map = fake.state.last!;
      rerender(view({ camera: { center: [...camA.center], zoom: camA.zoom }, cameraKey: 0 }));
      expect(map.flown).toHaveLength(0);
      rerender(view({ camera: { center: [...camA.center], zoom: camA.zoom }, cameraKey: 1 }));
      expect(map.flown).toEqual([expect.objectContaining({ center: camA.center, zoom: camA.zoom })]);
    });

    it('marks the highlighted characters, and only those, in the characters source', async () => {
      fake.state.last = undefined;
      render(view({ highlight: ['maria'] }));
      await mapReady();
      act(() => fake.state.last!.emit('load'));
      const feats = fake.state.lastData.characters.features as { properties: { id: string; focus: boolean } }[];
      expect(feats.find((f) => f.properties.id === 'maria')!.properties.focus).toBe(true);
      expect(feats.filter((f) => f.properties.focus)).toHaveLength(1);
    });

    it('marks a person as dead from their death year, so the map can fade their marker', async () => {
      fake.state.last = undefined;
      const d = makeData();
      d.futures['ai-boom'].characters = [{ ...d.futures['ai-boom'].characters[0], diedYear: 2028 }];
      render(view({ data: d }));
      await mapReady();
      act(() => fake.state.last!.emit('load'));
      const feats = fake.state.lastData.characters.features as { properties: { dead: boolean } }[];
      expect(feats[0].properties.dead).toBe(true);
      expect(screen.getByText('a named person who has died')).toBeInTheDocument();
    });

    it('without a highlight, nobody is marked', async () => {
      fake.state.last = undefined;
      render(view({}));
      await mapReady();
      act(() => fake.state.last!.emit('load'));
      const feats = fake.state.lastData.characters.features as { properties: { focus: boolean } }[];
      expect(feats.length).toBeGreaterThan(0);
      expect(feats.every((f) => !f.properties.focus)).toBe(true);
    });
  });

  it('does not render again when a parent re-renders with the same props and a stable callback', async () => {
    fake.state.last = undefined;
    const data = makeData();
    const handlers = { onZoomLevel: vi.fn(), onSelectCharacter: vi.fn(), onSelectFigure: vi.fn() };
    const panel = <p>Panel here</p>;
    // MapView reads navigator.platform on every render (for the zoom hint), so that read counts its renders.
    const renders = vi.spyOn(navigator, 'platform', 'get');
    let bump = () => {};
    function Parent({ stable }: { stable: boolean }) {
      const [, setN] = useState(0);
      bump = () => setN((n) => n + 1);
      return (
        <>
          <MapView data={data} state={base} {...handlers} onZoomLevel={stable ? handlers.onZoomLevel : (l) => handlers.onZoomLevel(l)}>
            {panel}
          </MapView>
        </>
      );
    }
    const { rerender } = render(<Parent stable />);
    await mapReady();
    renders.mockClear();
    act(() => bump());
    expect(renders).not.toHaveBeenCalled();
    // Control: a new callback each time does re-render it, so the check above can fail.
    rerender(<Parent stable={false} />);
    renders.mockClear();
    act(() => bump());
    expect(renders).toHaveBeenCalled();
    renders.mockRestore();
  });

  it('explains what the dot colours mean', async () => {
    setup();
    expect(await screen.findByText(/feeling good/)).toBeInTheDocument();
    expect(screen.getByText(/feeling low/)).toBeInTheDocument();
  });

  it('removes the map on unmount', async () => {
    fake.state.last = undefined;
    const { unmount } = setup();
    await mapReady();
    const map = fake.state.last!;
    unmount();
    expect(map.removed).toBe(true);
  });
});
