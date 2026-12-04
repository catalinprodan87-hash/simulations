import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { FeatureCollection } from 'geojson';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { Level, SimulationData } from '../data/schema';
import { drift, figureCount, generateFigures, type Figure } from '../sim/figures';
import { LEVEL_VIEWS, levelForZoom } from '../sim/level';
import type { TimelineState } from '../sim/timeline';
import type { FigureCardProps } from './FigureCard';
import './MapView.css';

/** OpenFreeMap's muted "positron" style: free OpenStreetMap tiles, no API key. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
/** How far a dot wanders, in degrees, so the drift looks the same at every level. */
const DRIFT: Record<Level, number> = { world: 0.45, romania: 0.03, bucharest: 0.0022 };
/** One fixed crowd per level: positions stay put from year to year. */
const SEEDS: Record<Level, number> = { world: 11, romania: 23, bucharest: 37 };
const DRIFT_FRAME_MS = 100;
/** Dot colours by mood; MapView.css uses the same values for the key. */
const MOOD_COLOURS = { good: '#2b3fd1', ok: '#7d8b99', low: '#c2553f' };
const TAP_RADIUS_PX = 12;
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

type Props = {
  data: SimulationData;
  state: TimelineState;
  onZoomLevel: (level: Level) => void;
  onSelectCharacter: (id: string) => void;
  onSelectFigure: (figure: FigureCardProps) => void;
  children?: ReactNode;
};

function figureFeatures(figures: Figure[], t: number, amp: number): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: figures.map((f, i) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: amp ? drift(f.lngLat, i, t, amp) : f.lngLat },
      properties: { id: f.id, ageBand: f.ageBand, jobFamily: f.jobFamily, mood: f.mood },
    })),
  };
}

function addLayers(map: MapLibreMap) {
  map.addSource('figures', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'figures',
    type: 'circle',
    source: 'figures',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.6, 6, 2.2, 11, 3],
      'circle-color': ['match', ['get', 'mood'], 'low', MOOD_COLOURS.low, 'good', MOOD_COLOURS.good, MOOD_COLOURS.ok],
      'circle-opacity': 0.75,
    },
  });
  map.addSource('characters', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'characters-halo',
    type: 'circle',
    source: 'characters',
    paint: { 'circle-radius': 10, 'circle-color': '#ffffff', 'circle-stroke-color': '#16202b', 'circle-stroke-width': 2 },
  });
  map.addLayer({ id: 'characters', type: 'circle', source: 'characters', paint: { 'circle-radius': 5, 'circle-color': '#16202b' } });
  map.addLayer({
    id: 'character-names',
    type: 'symbol',
    source: 'characters',
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 12,
      'text-offset': [0, 1.2],
      'text-anchor': 'top',
      'text-optional': true,
    },
    paint: { 'text-color': '#16202b', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 },
  });
}

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The living map: OpenFreeMap tiles, a drifting crowd built from the population mix, and the named characters.
 * The panel is passed as children, so it keeps working when the map cannot load.
 */
export function MapView({ data, state, onZoomLevel, onSelectCharacter, onSelectFigure, children }: Props) {
  const { future, year, level } = state;
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap>();
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  // The map is created once; these refs let its event handlers see the latest props.
  const callbacks = useRef({ onZoomLevel, onSelectCharacter, onSelectFigure });
  callbacks.current = { onZoomLevel, onSelectCharacter, onSelectFigure };
  const levelRef = useRef(level);
  levelRef.current = level;

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | undefined;
    Promise.all([
      import('maplibre-gl'),
      // The worker file is self-contained; Vite serves it in dev and copies it into the build.
      import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
      import('maplibre-gl/dist/maplibre-gl.css'),
    ]).then(
      ([{ Map, NavigationControl, setWorkerUrl }, { default: workerUrl }]) => {
        if (cancelled || !box.current) return;
        setWorkerUrl(workerUrl);
        const view = LEVEL_VIEWS[levelRef.current];
        try {
          map = new Map({
            container: box.current,
            style: STYLE_URL,
            center: view.center,
            zoom: view.zoom,
            cooperativeGestures: true,
            attributionControl: { compact: true },
          });
        } catch {
          setUnavailable(true); // no WebGL, or the browser refused a context
          return;
        }
        const m = map;
        mapRef.current = m;
        // Browser tests find people and dots through this handle; it is left out of production builds.
        if (import.meta.env.DEV) (window as unknown as { __map?: MapLibreMap }).__map = m;
        let loaded = false;
        m.addControl(new NavigationControl({ showCompass: false }), 'top-right');
        // The style, sprites or worker failing before the first load means no map: say so and stop the map.
        // A failed tile (the event names its source) never does: MapLibre keeps the rest of the map.
        m.on('error', (e) => {
          // Tile errors carry the source and tile at runtime, though MapLibre's type does not list them.
          const { sourceId, tile } = e as unknown as { sourceId?: string; tile?: unknown };
          if (loaded || sourceId !== undefined || tile !== undefined) return;
          m.remove();
          mapRef.current = undefined;
          setReady(false);
          setUnavailable(true);
        });
        m.on('load', () => {
          loaded = true;
          addLayers(m);
          setReady(true);
        });
        m.on('zoomend', () => {
          const next = levelForZoom(m.getZoom());
          if (next !== levelRef.current) callbacks.current.onZoomLevel(next);
        });
        const hitsAt = (p: { x: number; y: number }) =>
          m.queryRenderedFeatures(
            [
              [p.x - TAP_RADIUS_PX, p.y - TAP_RADIUS_PX],
              [p.x + TAP_RADIUS_PX, p.y + TAP_RADIUS_PX],
            ],
            { layers: ['characters-halo', 'characters', 'figures'] },
          );
        m.on('click', (e: { point: { x: number; y: number } }) => {
          const hits = hitsAt(e.point);
          const person = hits.find((h) => h.layer.id.startsWith('characters'));
          if (person) return callbacks.current.onSelectCharacter(String(person.properties.id));
          const dot = hits.find((h) => h.layer.id === 'figures');
          if (dot) {
            const { ageBand, jobFamily, mood } = dot.properties as FigureCardProps;
            callbacks.current.onSelectFigure({ ageBand, jobFamily, mood });
          }
        });
        m.on('mousemove', (e: { point: { x: number; y: number } }) => {
          m.getCanvas().style.cursor = hitsAt(e.point).length ? 'pointer' : '';
        });
      },
      () => !cancelled && setUnavailable(true),
    );
    return () => {
      cancelled = true;
      if (map && mapRef.current === map) map.remove(); // a failed map was already removed
      mapRef.current = undefined;
    };
  }, []);

  // Level picked with the buttons: fly there, unless the camera is already in that zoom band.
  useEffect(() => {
    const map = mapRef.current;
    if (map && levelForZoom(map.getZoom()) !== level) map.flyTo({ ...LEVEL_VIEWS[level], essential: true });
  }, [level]);

  // Named characters at the level in view.
  useEffect(() => {
    if (!ready) return;
    const people = data.futures[future].characters.filter((c) => c.level === level);
    (mapRef.current?.getSource('characters') as GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: people.map((c) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: c.home },
        properties: { id: c.id, name: c.name.split(' ')[0] },
      })),
    });
  }, [ready, data, future, level]);

  // The crowd for this future, level and year (capped on phones).
  const figures = useMemo(
    () => generateFigures(data.futures[future].populationMix, level, year, figureCount(window.innerWidth), SEEDS[level]),
    [data, future, level, year],
  );

  // Is the map on screen? On phones people spend most of their time in the panel below it.
  const section = useRef<HTMLElement>(null);
  const onScreen = useRef(true);
  useEffect(() => {
    if (typeof IntersectionObserver !== 'function' || !section.current) return;
    const io = new IntersectionObserver((entries) => {
      onScreen.current = entries[entries.length - 1]?.isIntersecting ?? true;
    });
    io.observe(section.current);
    return () => io.disconnect();
  }, []);

  // One animation loop moves every dot; it redraws about ten times a second and rests in hidden tabs or off-screen.
  useEffect(() => {
    if (!ready) return;
    const source = () => mapRef.current?.getSource('figures') as GeoJSONSource | undefined;
    const still = prefersReducedMotion() || typeof requestAnimationFrame !== 'function';
    const amp = still ? 0 : DRIFT[level];
    // A new crowd (new year, future or level) starts where the drift is now, so dots do not jump.
    source()?.setData(figureFeatures(figures, performance.now(), amp));
    if (still) return;
    let frame = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last >= DRIFT_FRAME_MS && !document.hidden && onScreen.current) {
        last = t;
        source()?.setData(figureFeatures(figures, t, amp));
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [ready, figures, level]);

  return (
    <>
      <section ref={section} className="map" aria-label="Living map">
        {unavailable ? (
          <p className="map__notice" role="status">
            Map unavailable. The headlines, numbers and people below still work.
          </p>
        ) : (
          <>
            <div ref={box} className="map__canvas" />
            <p className="map__hint">
              Zoom with + and −, two fingers or Ctrl + scroll. Tap a person or a dot to meet them.
            </p>
            <ul className="map__key" aria-label="Dot colours">
              <li><span className="map__dot map__dot--good" aria-hidden="true" /> feeling good</li>
              <li><span className="map__dot map__dot--ok" aria-hidden="true" /> feeling ok</li>
              <li><span className="map__dot map__dot--low" aria-hidden="true" /> feeling low</li>
              <li><span className="map__dot map__dot--person" aria-hidden="true" /> a named person</li>
            </ul>
          </>
        )}
      </section>
      {children}
    </>
  );
}
