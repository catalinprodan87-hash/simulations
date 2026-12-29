// Step 1. Reads the zoom 14 map tiles of Bucharest (OpenFreeMap, OpenStreetMap data) and keeps what the calculation needs.
//   node docs/mankind-2040/commute/1-map.mjs <work folder>      writes <work folder>/osm.json (about 9 MB)
import { writeFileSync } from 'node:fs';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

const work = process.argv[2];
if (!work) throw new Error('Give a work folder outside the repository.');
const info = await (await fetch('https://tiles.openfreemap.org/planet')).json();
console.log('map version', info.tiles[0]);
const N = 2 ** 14;
const lon = (x) => +((x / N) * 360 - 180).toFixed(5);
const lat = (y) => +((Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI).toFixed(5);
const out = { b: [], poi: [], bound: [], land: [] };

async function read([x, y]) {
  const res = await fetch(info.tiles[0].replace('{z}', 14).replace('{x}', x).replace('{y}', y));
  if (!res.ok) throw new Error(`tile ${x}/${y} answered ${res.status}`);
  const tile = new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer())));
  const each = (name, use) => {
    const layer = tile.layers[name];
    for (let i = 0; layer && i < layer.length; i++) use(layer.feature(i), layer.extent);
  };
  const line = (g, e) => g.map((q) => [lon(x + q.x / e), lat(y + q.y / e)]);
  const here = (q, e) => q.x >= 0 && q.y >= 0 && q.x < e && q.y < e; // neighbouring tiles overlap a little
  each('building', (f, e) => {
    for (const g of f.loadGeometry()) {
      const area = g.slice(1).reduce((s, q, i) => s + g[i].x * q.y - q.x * g[i].y, 0) / 2;
      const pts = g.slice(0, -1);
      const c = { x: pts.reduce((s, q) => s + q.x, 0) / pts.length, y: pts.reduce((s, q) => s + q.y, 0) / pts.length };
      if (!here(c, e)) continue;
      const la = lat(y + c.y / e);
      const metres = (40075016.686 * Math.cos((la * Math.PI) / 180)) / N / e;
      out.b.push([lon(x + c.x / e), la, Math.round(area * metres * metres), f.properties.render_height ?? 0]);
    }
  });
  each('poi', (f, e) => {
    const q = f.loadGeometry()[0][0];
    if (here(q, e)) out.poi.push([lon(x + q.x / e), lat(y + q.y / e), f.properties.class]);
  });
  each('boundary', (f, e) => f.loadGeometry().forEach((g) => out.bound.push([f.properties.admin_level, line(g, e)])));
  each('landuse', (f, e) => out.land.push([f.properties.class, line(f.loadGeometry()[0], e)]));
}

const tiles = [];
for (let x = 9373; x <= 9386; x++) for (let y = 5922; y <= 5936; y++) tiles.push([x, y]);
for (const t of tiles) await read(t); // one after the other, so the result is the same every time
writeFileSync(`${work}/osm.json`, JSON.stringify(out));
console.log(`${out.b.length} buildings, ${out.poi.length} places`);
