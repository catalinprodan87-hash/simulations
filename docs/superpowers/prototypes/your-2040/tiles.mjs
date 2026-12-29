import { VectorTile } from '@mapbox/vector-tile'; import * as P from 'pbf'; import fs from 'fs';
const Pbf=P.default??P.PbfReader??P.Pbf;
const C=[26.1605,44.4225], Z=14, n=2**Z;
const tx=l=>(l+180)/360*n, ty=a=>{const r=a*Math.PI/180;return (1-Math.asinh(Math.tan(r))/Math.PI)/2*n};
const mpt=40075016.686*Math.cos(C[1]*Math.PI/180)/n; const cx=tx(C[0]),cy=ty(C[1]);
const out={}; const R=700;
for(const X of new Set([Math.floor(cx-R/mpt),Math.floor(cx+R/mpt)])) for(const Y of new Set([Math.floor(cy-R/mpt),Math.floor(cy+R/mpt)])){
 const url=JSON.parse(fs.readFileSync('../tj.json')).tiles[0].replace('{z}',Z).replace('{x}',X).replace('{y}',Y);
 const b=Buffer.from(await (await fetch(url)).arrayBuffer()); const t=new VectorTile(new Pbf(b));
 for(const L of ['building','water','landcover','landuse','park','transportation','poi']){const l=t.layers[L]; if(!l) continue; out[L]??=[];
  for(let i=0;i<l.length;i++){const f=l.feature(i); const g=f.loadGeometry().map(r=>r.map(p=>[+(((X+p.x/l.extent)-cx)*mpt).toFixed(1),+(((Y+p.y/l.extent)-cy)*mpt).toFixed(1)]));
   if(!g.flat().some(p=>Math.abs(p[0])<R&&Math.abs(p[1])<R)) continue; const q=f.properties; out[L].push({t:f.type,g,c:q.class,s:q.subclass,h:q.render_height,n:q.name,b:q.brunnel,k:`${X}/${Y}`});}}
}
fs.writeFileSync('raw.json',JSON.stringify(out));
for(const k in out) console.log(k,out[k].length,JSON.stringify(Object.entries(out[k].reduce((a,f)=>(a[f.c+'/'+(f.s||'')]=(a[f.c+'/'+(f.s||'')]||0)+1,a),{})).slice(0,14)));
console.log((out.poi||[]).filter(f=>/railway|school|hospital|college/.test(f.c)).map(f=>f.c+' '+f.n+' '+f.g[0][0]).join('\n')); console.log(fs.statSync('raw.json').size);
