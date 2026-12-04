// Life-event draws for the 30 characters from base rates and each future's data.
// Common random numbers: the same uniform draw per character/event/year in every future,
// so differences between futures come from the data, not from noise.
import fs from 'node:fs';
// Run from anywhere: node docs/mankind-2040/life-plan/simulate.mjs (writes draws.json next to this file)
const HERE = new URL('.', import.meta.url).pathname;
const ROOT = new URL('../../../public/simulations/mankind-2040', import.meta.url).pathname;
const _r = JSON.parse(fs.readFileSync(`${HERE}/roster.json`, 'utf8')); const roster = Array.isArray(_r) ? _r : (_r.characters ?? Object.values(_r));
const canon = JSON.parse(fs.readFileSync(`${HERE}/canonical-family.json`, 'utf8'));
const FUT = ['ai-boom', 'fractured', 'managed'];
const YEARS = Array.from({ length: 14 }, (_, i) => 2027 + i);
const ind = Object.fromEntries(FUT.map((f) => [f, JSON.parse(fs.readFileSync(`${ROOT}/futures/${f}/indicators.json`, 'utf8'))]));
const mix = Object.fromEntries(FUT.map((f) => [f, JSON.parse(fs.readFileSync(`${ROOT}/futures/${f}/population-mix.json`, 'utf8'))]));
const series = (f, lv, id) => ind[f].find((s) => s.level === lv && s.indicator === id);
const val = (f, lv, id, y) => { const s = series(f, lv, id) ?? series(f, 'world', id); return s.values[String(y)].value; };

// Uniform draw per key and year from SHA-256 (deterministic, well mixed)
import crypto from 'node:crypto';
const hashU = (key) => crypto.createHash('sha256').update(`mankind-2040|${key}`).digest().readUInt32BE(0) / 4294967296;
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let u; // set per run

// Annual probability of death at exactly 60 by country and sex, from WHO GHO life tables for 2019 (the last year before COVID):
// indicator LIFE_0000000030, 5q60 (probability of dying between 60 and 64). Annual rate = 1 - (1 - 5q60)^(1/5) at mid-age 62.5,
// moved back to 60 with the Gompertz slope 0.09 used below. https://ghoapi.azureedge.net/api/LIFE_0000000030
const Q60 = { Nigeria: { female: 0.0137, male: 0.0159 }, India: { male: 0.0163, female: 0.0122 }, China: { female: 0.0053, male: 0.0107 }, Brazil: { male: 0.0119, female: 0.007 },
  Kenya: { female: 0.0144, male: 0.02 }, Japan: { male: 0.0061, female: 0.0027 }, 'Türkiye': { female: 0.0049, male: 0.0108 }, USA: { female: 0.0064, male: 0.0101 },
  Germany: { male: 0.0092, female: 0.0049 }, Mexico: { female: 0.0083, male: 0.0131 }, Romania: { male: 0.0197, female: 0.0077 }, Nepal: { male: 0.016, female: 0.012 }, Ukraine: { female: 0.0076, male: 0.0222 } };
const COUNTRY = { w01: 'Nigeria', w02: 'India', w03: 'China', w04: 'Brazil', w05: 'Kenya', w06: 'Japan', w07: 'Türkiye', w08: 'USA', w09: 'Germany', w10: 'Mexico' };
const country = (c) => COUNTRY[c.id] ?? 'Romania';
// Exposure of a job family to AI and automation (ILO 2025 exposure gradients, IMF 2024; transport adds autonomous driving)
const EXPO = { office: 0.85, tech: 0.6, creative: 0.6, public: 0.4, services: 0.35, education: 0.3, transport: 0.45, care: 0.15, trades: 0.25, farming: 0.1 };
// Students' future field and graduation year
const STUDENT = { w07: ['tech', 2030], w10: ['care', 2028], r09: ['care', 2032], b08: ['tech', 2030] };
const RETIRE_AGE = 65;
const PARTNERED = new Set(['w02', 'w04', 'w09', 'r01', 'r02', 'r03', 'r05', 'r06', 'r08', 'r10', 'b02', 'b05', 'b06', 'b07', 'b10']);
// Illness and separation follow the same base rates in every future: no published source ties their incidence to these scenarios,
// so futures differ in treatment, care and money (written in the plan), not in luck.
// Emigration follows each future's own Romania net-migration series. Gross emigration was about 220,000 a year in 2024
// (INS long-term emigrants, 215,000-230,000). Holding immigration equal across futures, a lower net-migration average
// means that much more emigration: multiplier = (E0 + avg net in AI Boom - avg net in this future) / E0.
const E0 = 220000;
const avgNet = (f) => YEARS.reduce((a, y) => a + val(f, 'romania', 'netMigration', y), 0) / YEARS.length;
const futF = Object.fromEntries(FUT.map((f) => [f, { sep: 1, ill: 1, emig: (E0 + avgNet('ai-boom') - avgNet(f)) / E0 }]));
console.log('emigration multipliers:', Object.fromEntries(FUT.map((f) => [f, +futF[f].emig.toFixed(2)])));

function deathHazard(f, lv, cty, sex, age, y, mult = 1) {
  const le0 = val(f, lv, 'lifeExpectancy', 2026), le = val(f, lv, 'lifeExpectancy', y);
  return Math.min(0.6, Q60[cty][sex] * Math.exp(0.09 * (age - 60)) * Math.exp(-0.1 * (le - le0)) * mult);
}

function runOnce(f) {
  const res = {};
  for (const c of roster) {
    const lv = c.level, cty = country(c), ev = [];
    let alive = true, ill = false, partnered = PARTNERED.has(c.id), abroad = false;
    let fam = c.jobFamily, status = fam === 'retired' ? 'retired' : fam === 'student' ? 'student' : 'employed', unempYears = 0;
    for (const y of YEARS) {
      if (!alive) break;
      const age = c.age2026 + (y - 2026);
      // death
      if (u(`${c.id}:death`, y) < deathHazard(f, lv, cty, c.sex, age, y, ill ? 2 : 1)) { alive = false; ev.push([y, `dies (age ${age})`]); break; }
      // chronic illness onset
      if (!ill && age >= 40 && u(`${c.id}:ill`, y) < 0.008 * Math.exp(0.06 * (age - 40)) * futF[f].ill) { ill = true; ev.push([y, 'serious chronic illness diagnosed']); }
      // separation / new partner
      if (partnered && u(`${c.id}:sep`, y) < (cty === 'USA' ? 0.018 : 0.012) * (age >= 50 ? 0.35 : 1) * futF[f].sep) { partnered = false; ev.push([y, 'separation or divorce']); }
      else if (!partnered && age >= 22 && age <= 45 && u(`${c.id}:pair`, y) < 0.09) { partnered = true; ev.push([y, 'new partner']); }
      // labour market
      const Ut = val(f, abroad ? 'world' : lv, 'unemployment', y), U0 = val(f, abroad ? 'world' : lv, 'unemployment', 2026);
      const dT = val(f, lv, 'tasksAutomatedShare', y) - val(f, lv, 'tasksAutomatedShare', y - 1);
      if (status === 'student' && STUDENT[c.id] && y >= STUDENT[c.id][1]) {
        fam = STUDENT[c.id][0];
        const yU = val(f, lv, 'youthUnemployment', y);
        status = u(`${c.id}:grad`, y) < yU / 100 ? 'unemployed' : 'employed';
        ev.push([y, status === 'employed' ? `graduates into a ${fam} job` : `graduates; no job found (youth unemployment ${yU}%)`]);
      } else if (status === 'employed' && age >= RETIRE_AGE) { status = 'retired'; ev.push([y, 'retires']); }
      else if (status === 'employed') {
        const h = 0.02 * (Ut / U0) + (EXPO[fam] ?? 0.3) * Math.max(0, dT) * 0.012;
        if (u(`${c.id}:job`, y) < h) { status = 'unemployed'; unempYears = 0; ev.push([y, `loses job (hazard ${(h * 100).toFixed(1)}%)`]); }
      } else if (status === 'unemployed') {
        unempYears++;
        let p = 0.55 * (U0 / Ut) * (age >= 55 ? 0.5 : 1) * ((EXPO[fam] ?? 0) > 0.6 ? 0.7 : 1);
        if (u(`${c.id}:rehire`, y) < p) { status = 'employed'; ev.push([y, `re-employed (often lower pay or new field)`]); }
        else if (age >= RETIRE_AGE) { status = 'retired'; ev.push([y, 'retires from unemployment']); }
      }
      // emigration (Romania and Bucharest, age 18-45)
      if (lv !== 'world' && !abroad && age >= 18 && age <= 45 && c.id !== 'b04' && c.id !== 'b05') {
        const h = 0.006 * futF[f].emig * (status === 'unemployed' ? 4 : 1) * (age < 30 ? 2 : 1);
        if (u(`${c.id}:emig`, y) < h) { abroad = true; ev.push([y, 'emigrates']); }
      }
    }
    res[c.id] = { alive, ill, partnered, abroad, status: alive ? status : 'dead', events: ev };
  }
  const rel = {};
  for (const [cid, v] of Object.entries(canon)) for (const r of v.relatives) {
    if (!r.age2026 || r.age2026 < 55 || r.role.startsWith('co-worker')) continue;
    const ch = roster.find((x) => x.id === cid), sex = /wife|mother|grandmother|daughter|sister/.test(r.role) ? 'female' : 'male';
    const mult = r.name === 'Keiko' ? 12 : r.name === 'Mariana' ? 1.5 : 1; // Keiko: advanced dementia in a care home, about 20% a year
    let died = null;
    for (const y of YEARS) { const age = r.age2026 + (y - 2026); if (u(`${cid}:${r.name}:death`, y) < deathHazard(f, ch.level, country(ch), sex, age, y, mult)) { died = y; break; } }
    rel[`${cid} ${r.role} ${r.name} (${r.age2026})`] = died;
  }
  return { res, rel };
}

// Monte Carlo: probabilities and event-year distributions per character and future
const N = 4000;
const KINDS = { died: /^dies/, ill: /illness/, separated: /separation/, lostJob: /loses job|no job found/, emigrated: /emigrates/, newPartner: /new partner/ };
const prob = {};
for (const f of FUT) {
  prob[f] = {};
  for (let k = 0; k < N; k++) {
    const r = mulberry(k * 7919 + 13); const cache = {};
    u = (key) => (cache[key] ??= r());
    // independent draw per key+year
    const base = u; u = (key, y) => base(`${key}|${y}`);
    const { res, rel } = runOnce(f);
    for (const [id, d] of Object.entries(res)) {
      const P = (prob[f][id] ??= { n: 0, unemployed2040: 0, kinds: Object.fromEntries(Object.keys(KINDS).map((x) => [x, []])) });
      P.n++; if (d.status === 'unemployed') P.unemployed2040++;
      for (const [kind, re] of Object.entries(KINDS)) { const e = d.events.find((e) => re.test(e[1])); if (e) P.kinds[kind].push(e[0]); }
    }
    for (const [name, y] of Object.entries(rel)) { const P = (prob[f]['rel:' + name] ??= { n: 0, years: [] }); P.n++; if (y) P.years.push(y); }
  }
}
// Select one realisation whose group counts match expectations: rank by common uniform / probability
const LEVEL = Object.fromEntries(roster.map((c) => [c.id, c.level]));
const plan = {};
const quantileYear = (years, q) => { const s = [...years].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
for (const f of FUT) {
  plan[f] = Object.fromEntries(roster.map((c) => [c.id, { name: c.name, age2040: c.age2026 + 14, events: [] }]));
  const race = (key, p) => -Math.log(hashU(key)) / p;
  const has = (id, kind) => plan[f][id].events.some((e) => e[1] === kind);
  const pick = (kind, groupOf, eligible) => {
    const groups = {};
    for (const c of roster) { const P = prob[f][c.id]; const p = P.kinds[kind].length / P.n; (groups[groupOf(c)] ??= []).push({ c, p, years: P.kinds[kind] }); }
    for (const list of Object.values(groups)) {
      const E = list.reduce((a, b) => a + b.p, 0);
      // Near-certain events (p >= 0.9) always happen; the rest of the expected count goes by the race.
      const ok = list.filter((x) => x.p > 0 && (!eligible || eligible(x.c)));
      const n = Math.max(Math.round(E), ok.filter((x) => x.p >= 0.9).length);
      ok.sort((a, b) => (b.p >= 0.9) - (a.p >= 0.9) || race(`${a.c.id}:${kind}`, a.p) - race(`${b.c.id}:${kind}`, b.p)).slice(0, n)
        .forEach((x) => plan[f][x.c.id].events.push([quantileYear(x.years, hashU(`${x.c.id}:${kind}:year`)), kind, +(x.p * 100).toFixed(0)]));
      plan[f]._expected = { ...(plan[f]._expected ?? {}), [`${kind}:${list[0] && groupOf(list[0].c)}`]: +E.toFixed(2) };
    }
  };
  pick('died', () => 'all'); pick('ill', () => 'all'); pick('separated', () => 'all');
  pick('newPartner', () => 'all', (c) => !PARTNERED.has(c.id) || has(c.id, 'separated'));
  pick('lostJob', (c) => c.level); pick('emigrated', (c) => (c.level === 'world' ? 'none' : 'ro'));
  // unemployed in 2040, per level, among those who lost a job
  for (const lv of ['world', 'romania', 'bucharest']) {
    const list = roster.filter((c) => c.level === lv).map((c) => ({ c, p: prob[f][c.id].unemployed2040 / prob[f][c.id].n }));
    const E = list.reduce((a, b) => a + b.p, 0);
    // Unemployed in 2040: the expected count, given to the people who lost a job with the highest chance of still being out of work.
    list.filter((x) => has(x.c.id, 'lostJob') && x.p > 0).sort((a, b) => b.p - a.p).slice(0, Math.round(E)).forEach((x) => plan[f][x.c.id].events.push([2040, 'unemployed in 2040', +(x.p * 100).toFixed(0)]));
    plan[f]._expected[`unemployed2040:${lv}`] = +E.toFixed(2);
  }
  // relatives: deaths by probability ranking within the whole set
  const rels = Object.entries(prob[f]).filter(([k]) => k.startsWith('rel:')).map(([k, P]) => ({ k: k.slice(4), p: P.years.length / P.n, years: P.years }));
  const E = rels.reduce((a, b) => a + b.p, 0);
  // Each relative is drawn on their own with the common uniform (dies if U < p), so near-certain deaths are never dropped.
  plan[f]._relatives = rels.filter((x) => hashU(`${x.k}:death`) < x.p).map((x) => `${x.k} dies ${quantileYear(x.years, hashU(`${x.k}:year`))} (p ${Math.round(x.p * 100)}%)`);
  plan[f]._expected.relativeDeaths = +E.toFixed(2);
  for (const c of roster) {
    const ev = plan[f][c.id].events.sort((a, b) => a[0] - b[0]);
    const d = ev.find((e) => e[1] === 'died');
    if (d) plan[f][c.id].events = ev.filter((e) => e === d || e[0] < d[0]).filter((e) => e[1] !== 'unemployed in 2040');
    const sep = ev.find((e) => e[1] === 'separated'), np = ev.find((e) => e[1] === 'newPartner');
    if (sep && np && np[0] <= sep[0]) np[0] = Math.min(2040, sep[0] + 2);
  }
}
// quotas per future and level, 10 characters each
const quotas = {};
for (const f of FUT) for (const lv of ['world', 'romania', 'bucharest']) {
  const m = mix[f].find((p) => p.level === lv).years['2040'].moods;
  const raw = Object.entries(m).map(([k, v]) => [k, (v / 100) * 10]);
  const fl = raw.map(([k, v]) => [k, Math.floor(v), v - Math.floor(v)]); let rest = 10 - fl.reduce((a, b) => a + b[1], 0);
  fl.sort((a, b) => b[2] - a[2]).forEach((x) => { if (rest > 0) { x[1]++; rest--; } });
  quotas[`${f} ${lv}`] = { moods: Object.fromEntries(fl.map(([k, n]) => [k, n])), povertyRate: val(f, lv, 'povertyRate', 2040), expectedPoor: +((val(f, lv, 'povertyRate', 2040) / 100) * 10).toFixed(1), unemployment: val(f, lv, 'unemployment', 2040), youthUnemployment: val(f, lv, 'youthUnemployment', 2040), happiness: [val(f, lv, 'happiness', 2026), val(f, lv, 'happiness', 2040)] };
}
const probs = Object.fromEntries(FUT.map((f) => [f, Object.fromEntries(roster.map((c) => { const P = prob[f][c.id]; return [c.id, Object.fromEntries([...Object.entries(P.kinds).map(([k, v]) => [k, Math.round((v.length / P.n) * 100)]), ['unemployed2040', Math.round((P.unemployed2040 / P.n) * 100)]])]; }))]));
fs.writeFileSync(`${HERE}/draws.json`, JSON.stringify({ quotas, probabilities: probs, plan }, null, 2));
for (const f of FUT) {
  console.log(`\n##### ${f}  expected: ${JSON.stringify(plan[f]._expected)}`);
  for (const c of roster) { const e = plan[f][c.id].events; if (e.length) console.log(`${c.id} ${c.name.padEnd(20)} ${e.map(([y, k, p]) => `${y} ${k} (p${p}%)`).join('; ')}`); }
  console.log('relatives:', plan[f]._relatives.join(' | '));
}
