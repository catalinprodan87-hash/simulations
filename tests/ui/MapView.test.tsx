import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LEVEL_VIEWS } from '../../src/sim/level';
import type { TimelineState } from '../../src/sim/timeline';
import { MapView } from '../../src/ui/MapView';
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
    constructor(opts: { zoom: number }) {
      if (state.throwOnCreate) throw new Error('WebGL not supported');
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
    addSource() {}
    addLayer() {}
    getSource(id: string) {
      return { setData: (d: { features: unknown[] }) => ((state.lastData[id] = d), Promise.resolve()) };
    }
    getZoom() {
      return this.zoom;
    }
    flyTo(o: unknown) {
      this.flown.push(o);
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

describe('MapView', () => {
  it('shows "Map unavailable" when the tiles fail, and the panel still renders', async () => {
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
