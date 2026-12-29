import fs from 'fs'; const o=JSON.parse(fs.readFileSync('raw.json')); const R=640;
const area=r=>r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;
const cen=r=>[r.reduce((s,p)=>s+p[0],0)/r.length,r.reduce((s,p)=>s+p[1],0)/r.length];
const Z=14,n=2**Z,C=[26.1605,44.4225],mpt=40075016.686*Math.cos(C[1]*Math.PI/180)/n;
const cx=(C[0]+180)/360*n, r0=C[1]*Math.PI/180, cy=(1-Math.asinh(Math.tan(r0))/Math.PI)/2*n;
const tileOf=c=>`${Math.floor(c[0]/mpt+cx)}/${Math.floor(c[1]/mpt+cy)}`;
const open=r=>{const a=r.slice();const l=a.at(-1);if(a.length>1&&l[0]===a[0][0]&&l[1]===a[0][1])a.pop();return a};
const polys=(f)=>{const out=[];for(const r0 of f.g){const r=open(r0);if(r.length<3)continue;const a=area(r);if(a>0)out.push({p:r,h:[]});else if(out.length)out.at(-1).h.push(r)}return out};
const take=(fs2,near=R)=>fs2.flatMap(f=>polys(f).map(x=>({...x,f})).filter(x=>{const c=cen(x.p);return tileOf(c)===x.f.k&&Math.hypot(...c)<near}));
const areaPolys=(fs2)=>fs2.flatMap(f=>polys(f).map(x=>({p:x.p,h:x.h,c:f.c})));
const city={
 buildings:take(o.building).map(x=>({p:x.p,h:x.h,z:x.f.h,a:Math.round(area(x.p))})).filter(b=>b.a>25),
 water:areaPolys(o.water), green:areaPolys(o.landcover.filter(f=>f.s!=='wood')), wood:areaPolys(o.landcover.filter(f=>f.s==='wood')),
 roads:o.transportation.filter(f=>f.t===2&&f.b!=='tunnel'&&f.c!=='transit').flatMap(f=>f.g.map(l=>({c:f.c,l}))),
 tram:o.transportation.filter(f=>f.s==='tram').flatMap(f=>f.g),
 schools:o.poi.filter(f=>f.c==='school'&&f.n).map(f=>({n:f.n,p:f.g[0][0]})), clinics:o.poi.filter(f=>f.c==='hospital').map(f=>({n:f.n,p:f.g[0][0]})),
 metro:o.poi.filter(f=>f.n==='Titan'&&f.c==='railway').map(f=>f.g[0][0])[0], stops:o.poi.filter(f=>f.c==='bus').map(f=>f.g[0][0]).slice(0,17)};
fs.writeFileSync('city.json',JSON.stringify(city)); for(const k in city) console.log(k,Array.isArray(city[k])?city[k].length:city[k]); 
const h={};city.buildings.forEach(b=>h[b.z]=(h[b.z]||0)+1);console.log(h,fs.statSync('city.json').size);
// world: Bucharest numbers and events straight from the app's data
const r='/home/user/simulations/public/simulations/mankind-2040/';const j=p=>JSON.parse(fs.readFileSync(r+p));const w={};
const want=['avgRentEur','unemployment','youthUnemployment','tasksAutomatedShare','energyPriceIndex','happiness','airQualityPm25','extremeWeatherIndex','commuteMinutes','remoteWorkShare','lonelinessShare','gdpPerPerson','aiUsersShare','netMigration'];
for(const f of j('manifest.json').futures){const i=j(`futures/${f.id}/indicators.json`).filter(x=>x.level==='bucharest');w[f.id]={title:f.title,short:f.shortTitle,tagline:f.tagline,pct:f.likelihood.percent,
 v:Object.fromEntries(want.map(k=>[k,Array.from({length:15},(_,y)=>i.find(x=>x.indicator===k).values[2026+y].value)])),
 tension:(()=>{const a=j(`futures/${f.id}/indicators.json`).filter(x=>x.indicator==='conflictIntensity');const q=a.find(x=>x.level==='romania')??a[0];return Array.from({length:15},(_,y)=>q.values[2026+y].value)})(),
 news:j(`futures/${f.id}/headlines.json`).filter(x=>x.level==='bucharest').map(x=>({y:x.year,t:x.title,b:x.blurb,k:x.theme}))}}
fs.writeFileSync('world.json',JSON.stringify(w));console.log('world',fs.statSync('world.json').size,JSON.stringify(w['ai-boom'].v.avgRentEur));

for(const f in w)console.log(f,'tension',w[f].tension.join(' '));