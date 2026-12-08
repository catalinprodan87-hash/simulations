// Mock-up helper: a real OpenFreeMap map, recoloured per design direction, with a mood-coloured crowd
// and named people. Serve the repo root (python3 -m http.server) so the maplibre import resolves.
import { Map, Marker, setWorkerUrl } from '/node_modules/maplibre-gl/dist/maplibre-gl.mjs';

setWorkerUrl('/node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs');
window.mapsPending = (window.mapsPending || 0);

const ROMANIA = [[20.3,46.1],[21.2,46.4],[22.0,47.4],[22.9,48.0],[24.9,47.7],[26.6,48.2],[27.4,47.6],[28.1,46.9],[28.2,45.5],[29.6,45.2],[29.5,44.8],[28.6,43.75],[27.0,44.1],[25.4,43.7],[24.0,43.8],[22.9,43.9],[22.5,44.5],[21.4,44.8]];

function inPoly([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function rng(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** A crowd of dots: 'bucharest' fills the city, 'romania' fills the country outline. */
export function crowd(kind, n, seed = 7) {
  const r = rng(seed);
  const pts = [];
  while (pts.length < n) {
    let p;
    if (kind === 'bucharest') {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.095;
      p = [26.1 + Math.cos(a) * d * 1.35, 44.435 + Math.sin(a) * d];
    } else {
      p = [20.3 + r() * 9.4, 43.7 + r() * 4.5];
      if (!inPoly(p, ROMANIA)) continue;
    }
    const m = r();
    pts.push({ type: 'Feature', geometry: { type: 'Point', coordinates: p }, properties: { mood: m < 0.42 ? 'good' : m < 0.8 ? 'ok' : 'low' } });
  }
  return { type: 'FeatureCollection', features: pts };
}

function recolour(map, c) {
  for (const l of map.getStyle().layers) {
    const id = l.id;
    const set = (prop, val) => val !== undefined && map.setPaintProperty(id, prop, val);
    if (id === 'background') set('background-color', c.land);
    else if (id === 'water') set('fill-color', c.water);
    else if (id === 'waterway') set('line-color', c.waterLine ?? c.water);
    else if (id === 'park' || id.startsWith('landcover_wood')) { set('fill-color', c.park); set('fill-opacity', 1); }
    else if (id === 'landuse_residential') { set('fill-color', c.urban); set('fill-opacity', 1); }
    else if (id.startsWith('landcover')) set('fill-color', c.land);
    else if (id === 'building') { set('fill-color', c.building ?? c.urban); set('fill-outline-color', c.building ?? c.urban); }
    else if (l.type === 'line' && /casing/.test(id)) set('line-color', c.casing ?? c.road);
    else if (l.type === 'line' && /motorway|major/.test(id)) set('line-color', c.roadMajor ?? c.road);
    else if (l.type === 'line' && /highway|road|tunnel|aeroway/.test(id)) set('line-color', c.road);
    else if (l.type === 'line' && /railway/.test(id)) set('line-color', c.rail ?? c.road);
    else if (l.type === 'line' && /boundary/.test(id)) { set('line-color', c.boundary); if (c.boundaryDash) map.setPaintProperty(id, 'line-dasharray', c.boundaryDash); }
    else if (l.type === 'symbol') {
      if (c.hideLabels && c.hideLabels.test(id)) { map.setLayoutProperty(id, 'visibility', 'none'); continue; }
      set('text-color', /water/.test(id) ? (c.waterLabel ?? c.label) : c.label);
      set('text-halo-color', c.halo);
      set('text-halo-width', 1.4);
    }
  }
}

/**
 * Draws a map in `el`. opts: center, zoom, colours (see recolour), moods {good, ok, low},
 * crowd {kind, n, seed}, people [{name, at:[lng,lat], focus?}], marker(person) => HTMLElement.
 */
export function drawMap(el, opts) {
  window.mapsPending++;
  (window.maps = window.maps || []);
  const map = new Map({
    container: el,
    style: 'https://tiles.openfreemap.org/styles/positron',
    center: opts.center,
    zoom: opts.zoom,
    attributionControl: false,
    interactive: false,
    fadeDuration: 0,
    pixelRatio: 2,
    canvasContextAttributes: { preserveDrawingBuffer: true },
  });
  map.on('load', () => {
    recolour(map, opts.colours);
    if (opts.crowd) {
      map.addSource('crowd', { type: 'geojson', data: crowd(opts.crowd.kind, opts.crowd.n, opts.crowd.seed) });
      map.addLayer({
        id: 'crowd', type: 'circle', source: 'crowd',
        paint: {
          'circle-radius': opts.dotRadius ?? 2.6,
          'circle-color': ['match', ['get', 'mood'], 'good', opts.moods.good, 'ok', opts.moods.ok, opts.moods.low],
          'circle-opacity': opts.dotOpacity ?? 0.9,
          'circle-stroke-width': opts.dotStroke ?? 0,
          'circle-stroke-color': opts.colours.land,
        },
      });
    }
    for (const p of opts.people ?? []) new Marker({ element: opts.marker(p), anchor: 'center' }).setLngLat(p.at).addTo(map);
    map.once('idle', () => window.mapsPending--);
    window.maps.push(map);
  });
  return map;
}
