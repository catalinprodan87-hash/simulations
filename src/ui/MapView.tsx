import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { FeatureCollection } from 'geojson';
import type { DataDrivenPropertyValueSpecification, GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { Level, SimulationData } from '../data/schema';
import { LEVEL_BOUNDS, drift, figureCount, generateFigures, type Figure } from '../sim/figures';
import { LEVEL_VIEWS, levelForZoom } from '../sim/level';
import { diedBy } from '../data/query';
import type { TimelineState } from '../sim/timeline';
import type { FigureCardProps } from './FigureCard';
import { PHONE_QUERY } from './media';
import { MOOD_COLOURS, PERSON_INK, TONE_FILLS, tintMap } from './mapTint';
import { futureTone, type Tone } from './tone';
import { useSheetOpen } from './Sheet';
import './MapView.css';

/** OpenFreeMap's muted "positron" style: free OpenStreetMap tiles, no API key. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
/** How far a dot wanders, in degrees, so the drift looks the same at every level. */
const DRIFT: Record<Level, number> = { world: 0.45, romania: 0.03, bucharest: 0.0022 };
/** One fixed crowd per level: positions stay put from year to year. */
const SEEDS: Record<Level, number> = { world: 11, romania: 23, bucharest: 37 };
const DRIFT_FRAME_MS = 100;
/** Phones draw the map at up to 1.5x pixel density: sharp enough, and a full-screen map stays light on the CPU. */
const phoneScreen = () => typeof window.matchMedia === 'function' && window.matchMedia(PHONE_QUERY).matches;
const TAP_RADIUS_PX = 12;
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
/** Marks camera moves the map makes itself, so their zoom events never change the level. */
const OWN_MOVE = { ownMove: true };
/** After the load: this many tile errors, and no tile arriving within the grace time, count as a blank map. */
const TILE_ERRORS_BEFORE_NOTICE = 3;
const TILE_GRACE_MS = 4000;

/** Touch screens count their shorter side, so a phone held sideways still gets the phone-sized crowd. */
function crowdSize(): number {
  const touch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  return figureCount(touch ? Math.min(window.innerWidth, window.innerHeight) : window.innerWidth);
}

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

function inside([lng, lat]: [number, number], [[w, s], [e, n]]: [[number, number], [number, number]]) {
  return lng >= w && lng <= e && lat >= s && lat <= n;
}

type Props = {
  data: SimulationData;
  state: TimelineState;
  onZoomLevel: (level: Level) => void;
  onSelectCharacter: (id: string) => void;
  onSelectFigure: (figure: FigureCardProps) => void;
  /** Story mode: where the camera should be. A new value flies there (or jumps, for reduced motion); the level buttons are not used. */
  camera?: { center: [number, number]; zoom: number };
  /** Story mode: ids of the characters in focus, drawn with an extra ring. */
  highlight?: string[];
  /** Story mode: changes with each scene, so a scene whose camera equals the last one still flies there (the visitor may have moved the map). */
  cameraKey?: number;
  /** Something lies over the whole map: nothing in it can be reached until it is gone. */
  covered?: boolean;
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

/** Someone who has died keeps a faded marker, so the family's update can still be opened from the map. */
const FADE_DEAD: DataDrivenPropertyValueSpecification<number> = ['case', ['==', ['get', 'dead'], true], 0.4, 1];

function addLayers(map: MapLibreMap, tone: Tone) {
  map.addSource('figures', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'figures',
    type: 'circle',
    source: 'figures',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.6, 6, 2.2, 11, 3],
      'circle-color': ['match', ['get', 'mood'], 'low', MOOD_COLOURS.low, 'good', MOOD_COLOURS.good, MOOD_COLOURS.ok],
      'circle-opacity': 0.9,
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 0.75,
    },
  });
  map.addSource('characters', { type: 'geojson', data: EMPTY });
  // Story focus: a wide ring around the person, so they stand out by shape and not by colour alone.
  map.addLayer({
    id: 'characters-focus',
    type: 'circle',
    source: 'characters',
    filter: ['==', ['get', 'focus'], true],
    paint: { 'circle-radius': 19, 'circle-color': '#ffffff', 'circle-opacity': 0.25, 'circle-stroke-color': TONE_FILLS[tone], 'circle-stroke-width': 4 },
  });
  map.addLayer({
    id: 'characters-halo',
    type: 'circle',
    source: 'characters',
    paint: {
      'circle-radius': 10,
      'circle-color': '#ffffff',
      'circle-stroke-color': PERSON_INK,
      'circle-stroke-width': 2,
      'circle-opacity': FADE_DEAD,
      'circle-stroke-opacity': FADE_DEAD,
    },
  });
  map.addLayer({ id: 'characters', type: 'circle', source: 'characters', paint: { 'circle-radius': 5, 'circle-color': PERSON_INK, 'circle-opacity': FADE_DEAD } });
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
    paint: { 'text-color': PERSON_INK, 'text-halo-color': '#ffffff', 'text-halo-width': 1.5, 'text-opacity': FADE_DEAD },
  });
}

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Camera = { center: [number, number]; zoom: number };
type Box = { left: number; top: number; right: number; bottom: number };

/** Room around a person in focus: the ring (23 px), and the name under it. The second is the least a finger needs. */
const PERSON_ROOM = [
  { side: 26, under: 34 },
  { side: 14, under: 14 },
];
const AIM_STEP_PX = 6;

/**
 * Moves a story camera as little as possible so its people in focus are clear of what lies over the map (`covered`, in map
 * pixels). It zooms out, a quarter step at a time, only when they do not fit at the scene's zoom. The answer is a plain
 * centre, not a padding, which would stay on the map and shift later moves.
 */
export function aimCamera(camera: Camera, people: [number, number][], size: { width: number; height: number }, covered: Box[]): Camera {
  if (!people.length || !size.width || !size.height) return camera;
  const mercY = (lat: number) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
  const [lng, lat] = camera.center;
  for (let zoom = camera.zoom; zoom >= camera.zoom - 3; zoom -= 0.25) {
    const world = 512 * 2 ** zoom; // the whole world's width in pixels
    const at = people.map(([pLng, pLat]) => ({
      x: size.width / 2 + ((pLng - lng) / 360) * world,
      y: size.height / 2 + (mercY(pLat) - mercY(lat)) * world,
    }));
    for (const { side, under } of PERSON_ROOM) {
      const clear = (dx: number, dy: number) =>
        at.every(({ x, y }) => {
          const p = { left: x + dx - side, right: x + dx + side, top: y + dy - side, bottom: y + dy + under };
          return (
            p.left >= 0 && p.right <= size.width && p.top >= 0 && p.bottom <= size.height &&
            covered.every((b) => p.right <= b.left || p.left >= b.right || p.bottom <= b.top || p.top >= b.bottom)
          );
        });
      let best: { dx: number; dy: number; far: number } | undefined;
      const reach = (px: number) => Math.ceil(px / AIM_STEP_PX) * AIM_STEP_PX;
      for (let dx = -reach(size.width); dx <= size.width; dx += AIM_STEP_PX)
        for (let dy = -reach(size.height); dy <= size.height; dy += AIM_STEP_PX) {
          const far = dx * dx + dy * dy;
          if ((!best || far < best.far) && clear(dx, dy)) best = { dx, dy, far };
        }
      if (!best) continue;
      if (!best.far) return { center: camera.center, zoom };
      const y = mercY(lat) - best.dy / world;
      return {
        center: [lng - (best.dx / world) * 360, (Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) * 360) / Math.PI - 90],
        zoom,
      };
    }
  }
  return camera;
}

/** What lies over a story's map: on phones the button and the dot key, everywhere the zoom buttons and everything from the credit down (the year). */
function coveredParts(section: HTMLElement, canvas: HTMLElement): Box[] {
  const map = canvas.getBoundingClientRect();
  const boxes = [...section.querySelectorAll('.map__meet, .map__key, .maplibregl-ctrl-top-right .maplibregl-ctrl')].map((el) => {
    const b = el.getBoundingClientRect();
    return { left: b.left - map.left, top: b.top - map.top, right: b.right - map.left, bottom: b.bottom - map.top };
  });
  const credit = canvas.querySelector('.maplibregl-ctrl-bottom-right')?.getBoundingClientRect();
  if (credit) {
    // The credit is empty until the tiles name their sources, so its button's height (44 px and its margin) is always kept free.
    const top = credit.bottom - Math.max(credit.height, 54) - map.top;
    boxes.push({ left: 0, top, right: map.width, bottom: map.height });
  }
  return boxes;
}

/**
 * The living map: OpenFreeMap tiles, a drifting crowd built from the population mix, and the named characters.
 * The panel is passed as children, so it keeps working when the map cannot load.
 */
export const MapView = memo(function MapView({ data, state, onZoomLevel, onSelectCharacter, onSelectFigure, camera, highlight, cameraKey, covered, children }: Props) {
  const { future, year, level } = state;
  const box = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const mapRef = useRef<MapLibreMap>();
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  // The map is created once; these refs let its event handlers see the latest props.
  const callbacks = useRef({ onZoomLevel, onSelectCharacter, onSelectFigure });
  callbacks.current = { onZoomLevel, onSelectCharacter, onSelectFigure };
  const levelRef = useRef(level);
  levelRef.current = level;
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  // Joined to a string so a new array of the same ids changes nothing.
  const highlightKey = highlight?.join('|') ?? '';
  // Where a story's camera really goes: the people in focus must not end up outside the map, or under the credit, the year,
  // the key or a button.
  const aim = (to: Camera): Camera => {
    if (!section.current || !box.current) return to;
    const ids = highlightKey.split('|');
    const homes = data.futures[future].characters.filter((c) => ids.includes(c.id)).map((c) => c.home);
    return aimCamera(to, homes, { width: box.current.clientWidth, height: box.current.clientHeight }, coveredParts(section.current, box.current));
  };
  const aimRef = useRef(aim);
  aimRef.current = aim;
  /** The visitor has moved the map since its last own move: then a resize must not take it away from them. */
  const visitorMoved = useRef(false);
  /** The map was resized during a flight: aim again when the flight is over. */
  const aimAfterFlight = useRef(false);
  const tone = futureTone(data.manifest.futures, future);
  const toneRef = useRef(tone);
  toneRef.current = tone;

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | undefined;
    let stopTileTimer = () => {};
    Promise.all([
      import('maplibre-gl'),
      // The worker file is self-contained; Vite serves it in dev and copies it into the build.
      import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
      import('maplibre-gl/dist/maplibre-gl.css'),
    ]).then(
      ([{ Map, NavigationControl, setWorkerUrl }, { default: workerUrl }]) => {
        if (cancelled || !box.current) return;
        setWorkerUrl(workerUrl);
        const view = cameraRef.current ?? LEVEL_VIEWS[levelRef.current];
        try {
          map = new Map({
            container: box.current,
            style: STYLE_URL,
            center: view.center,
            zoom: view.zoom,
            cooperativeGestures: true,
            attributionControl: { compact: true },
            pixelRatio: phoneScreen() ? Math.min(window.devicePixelRatio, 1.5) : undefined,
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
        let tileErrors = 0;
        let tileTimer: ReturnType<typeof setTimeout> | undefined;
        stopTileTimer = () => clearTimeout(tileTimer);
        // A tile arriving shows the map is alive: forget earlier errors.
        m.on('sourcedata', (e) => {
          if ((e as unknown as { tile?: unknown } | undefined)?.tile === undefined) return;
          tileErrors = 0;
          clearTimeout(tileTimer);
          tileTimer = undefined;
        });
        m.addControl(new NavigationControl({ showCompass: false }), 'top-right');
        // The first scene: only now are the controls there to be measured, and nothing has been drawn yet.
        if (cameraRef.current) m.jumpTo(aimRef.current(cameraRef.current), OWN_MOVE);
        // A visitor's own move (a drag, a pinch, a key, the zoom buttons) carries the event it came from.
        m.on('move', (e) => {
          if ((e as unknown as { originalEvent?: unknown } | undefined)?.originalEvent) visitorMoved.current = true;
        });
        // Turning the phone or resizing the window changes what lies over the map: aim the scene again, without a flight.
        // A flight under way may finish first: an address bar folding away resizes the map too, and must not cut it short.
        const aimAgain = () => {
          aimAfterFlight.current = false;
          if (cameraRef.current && !visitorMoved.current) m.jumpTo(aimRef.current(cameraRef.current), OWN_MOVE);
        };
        m.on('resize', () => {
          if (m.isMoving()) aimAfterFlight.current = true;
          else aimAgain();
        });
        m.on('moveend', () => {
          if (aimAfterFlight.current) aimAgain();
        });
        // The style, sprites or worker failing before the first load means no map: say so and stop the map.
        // A failed tile (the event names its source) never does: MapLibre keeps the rest of the map.
        m.on('error', (e) => {
          // Tile errors carry the source and tile at runtime, though MapLibre's type does not list them.
          const { sourceId, tile } = e as unknown as { sourceId?: string; tile?: unknown };
          const fromTile = sourceId !== undefined || tile !== undefined;
          if (loaded && fromTile) {
            // After the load a stray tile error is fine; several in a row with no tile arriving means a blank map.
            tileErrors += 1;
            if (!tileTimer && tileErrors >= TILE_ERRORS_BEFORE_NOTICE)
              tileTimer = setTimeout(() => {
                tileTimer = undefined;
                if (tileErrors < TILE_ERRORS_BEFORE_NOTICE || cancelled) return;
                m.remove();
                mapRef.current = undefined;
                setReady(false);
                setUnavailable(true);
              }, TILE_GRACE_MS);
            return;
          }
          if (loaded || fromTile) return;
          m.remove();
          mapRef.current = undefined;
          setReady(false);
          setUnavailable(true);
        });
        // Tint as soon as the style is in, so the grey map never shows; a removed map gets no paint call.
        m.on('style.load', () => {
          if (mapRef.current === m) tintMap(m, toneRef.current);
        });
        m.on('load', () => {
          loaded = true;
          addLayers(m, toneRef.current);
          setReady(true);
        });
        m.on('zoomend', (e) => {
          // Camera moves the map made itself carry OWN_MOVE as event data (a level flight, finished or cut short).
          if ((e as unknown as { ownMove?: boolean } | undefined)?.ownMove) return;
          // A story's scene decides the level and the camera: a manual zoom changes neither.
          if (cameraRef.current) return;
          const next = levelForZoom(m.getZoom());
          if (next === levelRef.current) return;
          callbacks.current.onZoomLevel(next);
          // Zoomed into the Romania or Bucharest band somewhere else: glide to where that level's crowd lives.
          const { lng, lat } = m.getCenter();
          if (next !== 'world' && !inside([lng, lat], LEVEL_BOUNDS[next]))
            prefersReducedMotion()
              ? m.jumpTo({ center: LEVEL_VIEWS[next].center }, OWN_MOVE)
              : m.easeTo({ center: LEVEL_VIEWS[next].center, duration: 900 }, OWN_MOVE);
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
      stopTileTimer();
      if (map && mapRef.current === map) map.remove(); // a failed map was already removed
      mapRef.current = undefined;
    };
  }, []);

  // The tint follows the future; only a loaded, live map is painted (a failed one was removed and cleared from mapRef).
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    tintMap(map, tone);
    map.setPaintProperty('characters-focus', 'circle-stroke-color', TONE_FILLS[tone]);
  }, [ready, tone]);

  // Level picked with the buttons: fly there, unless the camera is already in that zoom band.
  // A story's camera drives the map instead, so the level never pulls it elsewhere.
  useEffect(() => {
    const map = mapRef.current;
    if (map && !cameraRef.current && levelForZoom(map.getZoom()) !== level) {
      if (prefersReducedMotion()) map.jumpTo(LEVEL_VIEWS[level], OWN_MOVE);
      else map.flyTo({ ...LEVEL_VIEWS[level], essential: true }, OWN_MOVE);
    }
  }, [level]);

  // Story mode: a new camera position (compared by value, not identity) moves the map there.
  const [camLng, camLat] = camera?.center ?? [];
  const camZoom = camera?.zoom;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || camLng === undefined || camLat === undefined || camZoom === undefined) return;
    visitorMoved.current = false;
    aimAfterFlight.current = false; // this scene is aimed at the new size anyway
    const target = aimRef.current({ center: [camLng, camLat], zoom: camZoom });
    if (prefersReducedMotion()) map.jumpTo(target, OWN_MOVE);
    else map.flyTo({ ...target, essential: true }, OWN_MOVE);
  }, [camLng, camLat, camZoom, cameraKey]);

  const anyDead = data.futures[future].characters.some((c) => c.level === level && diedBy(c, year));

  // Named characters at the level in view.
  useEffect(() => {
    if (!ready) return;
    const people = data.futures[future].characters.filter((c) => c.level === level);
    (mapRef.current?.getSource('characters') as GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: people.map((c) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: c.home },
        properties: { id: c.id, name: c.name.split(' ')[0], focus: highlightKey.split('|').includes(c.id), dead: diedBy(c, year) },
      })),
    });
  }, [ready, data, future, level, year, highlightKey]);

  // The crowd for this future, level and year (capped on phones; rotating a phone or resizing re-checks the cap).
  const [count, setCount] = useState(crowdSize);
  useEffect(() => {
    const onResize = () => setCount(crowdSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // The phone's map credit sits just under the dot key, whatever size the key is (text zoom): publish where the key ends.
  useEffect(() => {
    const el = key.current;
    const box = section.current;
    if (!el || !box || typeof ResizeObserver !== 'function') return;
    const publish = () => box.style.setProperty('--map-key-bottom', `${el.offsetTop + el.offsetHeight}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => ro.disconnect();
  }, [unavailable]);
  const figures = useMemo(
    () => generateFigures(data.futures[future].populationMix, level, year, count, SEEDS[level]),
    [data, future, level, year, count],
  );
  const meetSomeone = () => {
    const f = figures[Math.floor(Math.random() * figures.length)];
    if (f) onSelectFigure({ ageBand: f.ageBand, jobFamily: f.jobFamily, mood: f.mood });
  };

  // Is the map on screen? On phones people spend most of their time in the panel below it.
  const key = useRef<HTMLUListElement>(null);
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
  const sheetOpen = useSheetOpen();
  useEffect(() => {
    if (!ready || sheetOpen) return; // a modal sheet covers the map: nothing to redraw until it closes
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
  }, [ready, figures, level, sheetOpen]);

  return (
    <>
      <section ref={section} className="map" aria-label="Living map" {...(covered ? { inert: '' } : {})}>
        {unavailable ? (
          <p className="map__notice" role="status">
            Map unavailable. Everything else on this page still works.
          </p>
        ) : (
          <>
            <div ref={box} className="map__canvas" />
            <div className="map__bar">
              <p className="map__hint">
                Zoom with + and −, two fingers or {isMac() ? '⌘' : 'Ctrl'} + scroll. Tap a person or a dot to meet
                them; the people are also listed below.
              </p>
              {figures.length > 0 && (
                <button type="button" className="btn map__meet" onClick={meetSomeone}>
                  Meet someone in the crowd
                </button>
              )}
            </div>
            <ul ref={key} className="map__key" aria-label="Dot colours">
              <li><span className="map__dot map__dot--good" aria-hidden="true" /> feeling good</li>
              <li><span className="map__dot map__dot--ok" aria-hidden="true" /> feeling ok</li>
              <li><span className="map__dot map__dot--low" aria-hidden="true" /> feeling low</li>
              <li><span className="map__dot map__dot--person" aria-hidden="true" /> a named person</li>
              {anyDead && (
                <li><span className="map__dot map__dot--person map__dot--died" aria-hidden="true" /> a named person who has died</li>
              )}
            </ul>
          </>
        )}
      </section>
      {children}
    </>
  );
});
