import fs from 'fs'; import {FUTURES,MATTERS,Q,recommend,live,meters} from './sim.mjs';
const W=JSON.parse(fs.readFileSync('world.json')); let sd=11; const R=()=>(sd=(sd*48271)%2147483647)/2147483647; const pick=o=>{const k=Object.keys(o);return k[R()*k.length|0]};
const avg=(m,k)=>k.reduce((s,x)=>s+m[x],0)/k.length; let N=0,up0=0,up1=0,all3=0,recs=0,noDown=0,emptyYears=0,years=0,lost=0,ill=0; const d0=[],d1=[],spreadF=[],spreadP=[],ends=[];
for(let z=0;z<240;z++){const c=Object.fromEntries(Object.keys(Q).map(k=>[k,pick(Q[k].o)])); if(c.job==='retired')c.age='66'; c.matters=Object.keys(MATTERS).filter(()=>R()<.4); if(!c.matters.length)c.matters=['money'];
 const byF=[];for(const f of FUTURES){const s=live(c,W[f],{},14);byF.push(avg(meters(s,W[f],14),c.matters))} spreadF.push(Math.max(...byF)-Math.min(...byF));
 const f=FUTURES[z%3],ch={};for(let i=0;i<14;i++){years++;const r=recommend(c,W,f,ch,i);if(!r.length)emptyYears++;for(const x of r){recs++;if(x.helps.length===3)all3++;if(!Object.values(x.e).some(v=>v<-0.6))noDown++}if(r[0])ch[i]=r[0].id}
 const a=avg(meters(live(c,W[f],{},0),W[f],0),c.matters),b=avg(meters(live(c,W[f],{},14),W[f],14),c.matters),g=avg(meters(live(c,W[f],ch,14),W[f],14),c.matters);N++;d0.push(b-a);d1.push(g-a);if(b>a)up0++;if(g>a)up1++;ends.push(b)}
const m=a=>(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1);const p=(a,b)=>Math.round(a/b*100)+'%';
console.log({people:N,changeNothing_avg:m(d0),changeNothing_better:p(up0,N),follow_avg:m(d1),follow_better:p(up1,N),recs_all3:p(all3,recs),recs_noDownside:p(noDown,recs),emptyYears:p(emptyYears,years),futures_differ_avg:m(spreadF)});
