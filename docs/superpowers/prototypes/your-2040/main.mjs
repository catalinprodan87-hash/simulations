import world from './world.json';
import { ACTIONS, END, FUTURES, MATTERS, Q, START, act, costs, income, live, meters, pass, possible, read, recommend } from './sim.mjs';
import { makeScene } from './scene.mjs';

const $ = (q) => document.querySelector(q), app = $('#app'), sheet = $('#sheet'), hud = $('#hud'), note = $('#note');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const eur = (n) => (n < 0 ? '−€' : '€') + Math.abs(Math.round(n / 10) * 10).toLocaleString('en-GB');
const toneOf = (f) => FUTURES.indexOf(f) + 1;
const news = (f, re, y) => world[f].news.find((n) => re.test(n.t) && (!y || n.y === y));
/** What each future adds to the neighbourhood, each tied to a news item in the app's data. `only`: that year alone. */
const THINGS = {
  'ai-boom': [['cowork', 2028, 'Co-working space', /Co-working/], ['cooling', 2029, 'Cooling centre', /cooling centres/], ['robots', 2029, 'Delivery robots', /Delivery robots/], ['shelter', 2031, 'Metro shelter', /shelters after/], ['march', 2033, 'March for retraining', /march for retraining/, true]],
  fractured: [['shelter', 2029, 'Metro shelter', /City checks shelters/], ['food', 2032, 'Food bank', /Food banks/], ['buses', 2036, 'First electric bus', /Electric buses join/], ['school', 2037, 'Merged school', /Schools merge/], ['flood', 2038, 'Flooded street', /Flash floods/, true], ['march', 2038, 'March against bills', /march against bills/, true]],
  managed: [['nursery', 2030, 'New nursery', /New nurseries/], ['buses', 2032, 'Electric buses', /Electric buses and trams/], ['club', 2032, 'Neighbourhood club', /Neighbourhood clubs/], ['clinic', 2035, 'Mental health clinic', /Mental health clinics/], ['solar', 2036, 'Solar roofs', /Solar panels/], ['cooling', 2037, 'Cooling shelter', /cooling shelters/], ['trees', 2037, 'Green corridor', /green corridors/], ['office', 2039, 'Offices turned into homes', /Empty offices/]],
};
const thingsIn = (f, y) => THINGS[f].filter(([, from, , , only]) => (only ? y === from : y >= from)).map(([id, from, label, re]) => ({ id, label, from, isNew: y === from, few: f === 'fractured', news: news(f, re) }));

let me = {}, step = 0, future = null, i = 0, choices = {}, notes = {}, said = [], playing = null, scene = null, open = true;
const w = () => world[future], year = () => START + i;
window.__game = { get state() { return { me, future, i, choices, notes, life: future && live(me, w(), choices, i) }; }, get scene() { return scene; } };

function show(html, focus = true) { app.hidden = false; app.innerHTML = html; app.scrollTop = 0; if (focus) app.querySelector('h1, h2')?.focus(); }
function home() {
  document.body.dataset.tone = 0; stop(); hud.hidden = sheet.hidden = note.hidden = true; $('#labels').hidden = true;
  show(`<div class="page intro"><p class="kicker">Prototype</p><h1 tabindex="-1">Your 2040</h1><p class="lead">Live your next 14 years in Titan, Bucharest. The world changes around you. Change your own life too, if you want.</p>
  <div class="stack"><button class="go" data-do="create">Create your character</button><button class="ghosty" data-do="random">Surprise me with a character</button></div>
  <p class="small">City numbers, news and likelihoods come from the Mankind 2040 app. Pay, costs and the size of every effect on your life are placeholders. This is a possible life, not advice. Nothing you enter leaves this page.</p></div>`);
}
const KEYS = Object.keys(Q);
function create() {
  const total = KEYS.length + 1, bar = `<div class="progress" role="img" aria-label="Question ${step + 1} of ${total}"><i style="width:${((step + 1) / total) * 100}%"></i></div>`;
  if (step < KEYS.length) { const k = KEYS[step], q = Q[k]; const keys = k === 'income' || k === 'saved' || k === 'age' ? Object.keys(q.o).sort((a, b) => a - b) : Object.keys(q.o);
    show(`<div class="page">${bar}<button class="back" data-do="prev">Back</button><h2 tabindex="-1">${q.q}</h2>${q.hint ? `<p class="hint">${q.hint}</p>` : ''}<div class="opts ${keys.length > 6 ? 'two' : ''}">${keys.map((v) => `<button class="opt" data-pick="${v}" aria-pressed="${me[k] === v}">${q.o[v]}</button>`).join('')}</div></div>`); }
  else { me.matters ??= []; show(`<div class="page">${bar}<button class="back" data-do="prev">Back</button><h2 tabindex="-1">What matters most to you?</h2><p class="hint">Pick up to five. Every year, the suggestions aim for these.</p><div class="opts two">${Object.entries(MATTERS).map(([k, v]) => `<button class="opt" data-matter="${k}" aria-pressed="${me.matters.includes(k)}">${v}</button>`).join('')}</div><button class="go" data-do="futures" ${me.matters.length ? '' : 'disabled'}>Choose your future</button></div>`); }
}
function futures() {
  show(`<div class="page wide"><button class="back" data-do="tomatters">Back</button><h2 tabindex="-1">Choose your future</h2><p class="hint">The same life goes differently in each one.</p><div class="bands">${FUTURES.map((f) => `<button class="band" data-tone="${toneOf(f)}" data-future="${f}" style="flex-grow:${world[f].pct}"><b>${world[f].title}</b><span>${world[f].tagline}</span><em>${world[f].pct}% likely</em></button>`).join('')}</div><button class="ghosty" data-do="chance">Let chance decide</button></div>`);
}
function randomMe() { const pick = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; }; me = Object.fromEntries(KEYS.map((k) => [k, pick(Q[k].o)])); if (me.job === 'retired') me.age = '66'; else if (me.age === '66') me.age = '52'; if (me.job === 'student') me.age = '23'; me.matters = Object.keys(MATTERS).sort(() => Math.random() - 0.5).slice(0, 3); step = KEYS.length; create(); }

function begin(f) {
  future = f; i = 0; choices = {}; notes = {}; said = [`You are ${me.age} and live in Titan, by the lake.`]; document.body.dataset.tone = toneOf(f); app.hidden = true; app.innerHTML = ''; hud.hidden = sheet.hidden = false; $('#labels').hidden = false; open = true;
  if (!scene) { try { scene = makeScene($('#map'), $('#labels'), tell); scene.area(() => { const t = hud.getBoundingClientRect(), s = sheet.getBoundingClientRect(), phone = innerWidth < 768; return phone ? [0, t.bottom, innerWidth, s.top] : [s.right, t.bottom, innerWidth, innerHeight]; }); render(); scene.look(f); scene.sky(); scene.start(); } catch (e) { console.error(e); $('#nomap').hidden = false; render(); } } else { scene.look(f); scene.sky(); render(); }
  fit(); scene?.view(0);
}
function fit() { if (!scene || sheet.hidden) return; const s = sheet.getBoundingClientRect(); if (innerWidth < 768) scene.pad(0, Math.round((innerHeight - s.top - hud.getBoundingClientRect().bottom) / 2)); else scene.pad(-Math.round(s.right / 2), 0); }
const life = (included = true) => live(me, w(), choices, i, included);

function render() {
  const s = life(), base = live(me, w(), {}, i), m = meters(s, w(), i), m0 = meters(live(me, w(), {}, 0), w(), 0); s.who = me;
  hud.innerHTML = `<div class="row"><strong class="year">${year()}</strong><span class="where">${world[future].title}</span><button class="pill" data-do="menu">Start again</button></div><ul class="meters">${me.matters.map((k) => { const d = Math.round(m[k] - m0[k]); return `<li><span>${MATTERS[k].replace('A home of my own', 'Home').replace('Feeling safe', 'Safety')}</span><i role="img" aria-label="${Math.round(m[k])} out of 100, ${d === 0 ? 'the same as' : `${Math.abs(d)} ${d > 0 ? 'above' : 'below'}`} ${START}"><b style="width:${m[k]}%"></b><u style="left:${m0[k]}%"></u></i></li>`; }).join('')}</ul>`;
  const heads = w().news.filter((n) => n.y === year()); const want = { money: /wealth|jobs|energy/, work: /jobs|^ai$|technology/, health: /health|climate/, safety: /conflict|politics/, home: /housing/, friends: /social/, family: /natality|living/, time: /living/, learning: /education|^ai$/ };
  const things = thingsIn(future, year()); const head = things.find((t) => t.isNew)?.news ?? heads.find((n) => me.matters.some((k) => want[k].test(n.k))) ?? heads[0];
  const heat = heads.some((n) => /heat|38 °C|hottest/i.test(n.t)), blackout = heads.some((n) => /blackout/i.test(n.t));
  scene?.draw({ s, w: w(), i, ghost: base, things, blackout, heat, workLabel: { care: 'Work: the clinic', education: 'Work: a school', services: 'Work: a shop', transport: 'Work: the tram', student: 'Metro to university' }[s.job] ?? 'Metro to work' });
  if (year() === END) return end(s, base);
  const recs = choices[i] || notes[i] ? [] : recommend(me, world, future, choices, i);
  sheet.innerHTML = `<button class="fold" data-do="fold" aria-expanded="${open}"><span>${open ? 'Show the map' : 'Show my year'}</span></button><div class="body" ${open ? '' : 'hidden'}><h2 tabindex="-1">${said.map(esc).join(' ')}</h2>
  ${head ? `<button class="news" data-do="news"><span>In the city</span>${esc(head.t)}</button>` : ''}
  <h3>${recs.length ? 'What could you change this year?' : 'Nothing we can calculate would help much this year.'}</h3>
  <div class="recs">${recs.map((r) => rec(r, s)).join('')}</div></div>
  <div class="foot"><button class="go" data-do="skip">${recs.length ? 'Change nothing' : 'Next year'}</button><button class="ghosty" data-do="own">Write my own</button><button class="ghosty play" data-do="play" aria-pressed="${!!playing}">${playing ? 'Pause' : 'Play'}</button></div>`;
  sheet.head = head; sheet.thing = things.find((t) => t.news === head); fit();
}
function rec(r, s) {
  const a = ACTIONS[r.id], short = (k) => MATTERS[k].replace('A home of my own', 'own home').replace('Feeling safe', 'safety').toLowerCase().replace('my work', 'work'); const e = Object.entries(r.e);
  const up = e.filter(([, v]) => v > 0.6).sort((x, y) => me.matters.includes(y[0]) - me.matters.includes(x[0]) || y[1] - x[1]).slice(0, 3).map(([k]) => short(k)), down = e.filter(([, v]) => v < -0.6).sort((x, y) => x[1] - y[1]).slice(0, 2).map(([k]) => short(k));
  const where = r.helps.length === 3 ? (r.most && r.most !== future ? `Helps in all 3 futures, most in ${world[r.most].short}` : 'Helps in all 3 futures') : r.helps.length === 1 ? `A gamble: helps only in ${world[r.helps[0]].short}` : `Helps in ${r.helps.map((f) => world[f].short).join(' and ')}`;
  return `<button class="rec" data-act="${r.id}"><b>${r.id === 'child' && s.kids.length ? 'Have another child' : a.t}</b><span>${esc(a.why(s, w(), i))}</span><small>${up.length ? `<em class="up">Better for ${up.join(', ')}</em>` : ''}${down.length ? `<em class="down">Worse for ${down.join(', ')}</em>` : ''}<em>${where}</em></small></button>`;
}
function next(result) {
  const before = life(); i++; const s = live(me, w(), choices, i - 1); const lines = passSay(); said = [result, ...lines].filter(Boolean).slice(0, 3); const after = life(); scene?.dayPasses();
  const moved = before.place !== after.place || before.abroad !== after.abroad || (result && placeOf(i - 2) !== after.place); render(); if (scene) { if (after.abroad) scene.view(after.place, 2); else if (moved || prevAbroad) scene.view(after.place); } prevAbroad = after.abroad; if (!playing) sheet.querySelector('h2')?.focus({ preventScroll: true }); announce();
}
let prevAbroad = false; const placeOf = (y) => (y < 0 ? 0 : live(me, w(), choices, y).place);
const passSay = () => pass(live(me, w(), choices, i - 1), w(), i);
const announce = () => { $('#live').textContent = `${year()}. ${said.join(' ')}`; };
const choose = (id) => { choices[i] = id; next(ACTIONS[id].done); };
function stop() { clearInterval(playing); playing = null; }
function play() { if (playing) { stop(); return render(); } playing = setInterval(() => { if (year() >= END) return stop(); next(); if (year() >= END) stop(); }, 3200); next(); }

function own(text = '', reply = '') {
  stop(); const b = sheet.querySelector('.body'); b.hidden = false; open = true;
  b.innerHTML = `<h2 tabindex="-1">What would you do in ${year()}?</h2><form class="own"><label for="own">In your own words</label><input id="own" maxlength="90" autocomplete="off" value="${esc(text)}" placeholder="For example: open a small bakery">${reply || '<button class="go">Continue</button>'}</form>`;
  sheet.querySelector('.foot').innerHTML = '<button class="ghosty" data-do="cancel">Back to suggestions</button>'; b.querySelector(reply ? '.reply' : 'input').focus(); fit();
}
function understand(text) {
  const id = read(text), s = life(); own.text = text; const noteBtn = `<button type="button" class="ghosty" data-do="note">Only add it to my story</button>`;
  if (id && possible(s, w(), i, id)) own(text, `<div class="reply" tabindex="-1"><p>I read this as: <b>${ACTIONS[id].t}</b>.</p><button type="button" class="go" data-act="${id}">Yes, do this</button>${noteBtn}</div>`);
  else { const no = id && ACTIONS[id].no; const why = id ? (typeof no === 'function' ? no(s, w(), i) : ACTIONS[id].ok(s, w(), i) || !no ? 'You did this recently, so doing it again now would change little.' : no) : ''; own(text, `<div class="reply" tabindex="-1"><p>${id ? `I read this as: <b>${ACTIONS[id].t}</b>. ${why}` : 'I can’t calculate what this would change. It can still be part of your story, and your numbers stay the same.'}</p>${noteBtn}</div>`); }
}
function tell(t) { stop(); note.hidden = false; note.innerHTML = `<h3 tabindex="-1">${t.label ?? 'In the city'}</h3><p><b>${esc(t.news.t)}</b> (${t.news.y})</p><p>${esc(t.news.b)}</p><p class="small">${t.label ? 'Shown at an example spot. ' : ''}From the app’s ${world[future].title} data. Most Bucharest numbers after 2026 are marked Speculative there.</p><button class="ghosty" data-do="closenote">Close</button>${t.at ? '<button class="go" data-do="showit">Show on the map</button>' : ''}`; note.at = t.at; note.querySelector('h3').focus(); }

function end(s, base) {
  stop(); const a = meters(s, w(), 14), b = meters(base, w(), 14), any = Object.keys(choices).length; const left = income(s) - costs(s, w(), 14).total;
  const homeIs = s.abroad ? 'abroad' : { rent: 'in a rented flat', loan: 'in a flat you are buying', own: 'in your own flat', parents: 'with your parents' }[s.home]; const kids = s.kids.length;
  const story = Array.from({ length: 14 }, (_, y) => (choices[y] ? [START + y, ACTIONS[choices[y]].t] : notes[y] ? [START + y, `“${notes[y]}”`] : null)).filter(Boolean);
  const all = FUTURES.map((f) => meters(live(me, world[f], choices, 14), world[f], 14)); open = true;
  sheet.innerHTML = `<button class="fold" data-do="fold" aria-expanded="true"><span>Show the map</span></button><div class="body"><h2 tabindex="-1">It is 2040. You are ${s.age}, living ${homeIs}${s.partner ? ' with your partner' : ''}${kids ? `${s.partner ? ' and' : ' with'} ${kids === 1 ? 'one child' : `${kids} children`}${s.kids.some((k) => k >= 20) ? ', some of them grown up' : ''}`.replace('one child, some of them grown up', 'one grown-up child') : ''}.</h2>
  <p>${left >= 0 ? `You have about ${eur(left)} left each month.` : `Your bills are about ${eur(-left)} a month more than what comes in.`}</p>
  <h3>What matters to you</h3>${any ? '<p class="key"><i class="k1"></i>With your changes <i class="k2"></i>If you had changed nothing</p>' : ''}<ul class="ends">${me.matters.map((k) => `<li><span>${MATTERS[k]}</span><i role="img" aria-label="${Math.round(a[k])} out of 100${any ? `, ${Math.round(b[k])} without your changes` : ''}"><b style="width:${a[k]}%"></b>${any ? `<u style="left:${b[k]}%"></u>` : ''}</i></li>`).join('')}</ul>
  ${any ? `<h3>The same choices in each future</h3><table><thead><tr><th></th>${FUTURES.map((f) => `<th scope="col">${world[f].short}</th>`).join('')}</tr></thead><tbody>${me.matters.map((k) => `<tr><th scope="row">${MATTERS[k]}</th>${all.map((m) => `<td>${Math.round(m[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
  ${story.length ? `<h3>Your story</h3><ol class="story">${story.map(([y, t]) => `<li><b>${y}</b> ${esc(t)}</li>`).join('')}</ol>` : ''}</div>
  <div class="foot">${FUTURES.filter((f) => f !== future).map((f) => `<button class="band small" data-tone="${toneOf(f)}" data-future="${f}">Replay in ${world[f].short}</button>`).join('')}</div>`; fit();
}
document.addEventListener('submit', (e) => { e.preventDefault(); const t = e.target.querySelector('input').value.trim(); if (t) understand(t); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.pick) { me[KEYS[step]] = d.pick; step++; return create(); }
  if (d.matter) { const m = me.matters, at = m.indexOf(d.matter); if (at >= 0) m.splice(at, 1); else if (m.length < 5) m.push(d.matter); else return; b.setAttribute('aria-pressed', at < 0); app.querySelector('.go').disabled = !m.length; app.querySelectorAll('[data-matter]').forEach((o) => { o.disabled = m.length >= 5 && !m.includes(o.dataset.matter); }); return; }
  if (d.future) return begin(d.future); if (d.act) { stop(); return choose(d.act); }
  ({ create() { me = {}; step = 0; create(); }, random: randomMe, prev() { if (step) { step--; create(); } else home(); }, tomatters() { step = KEYS.length; create(); }, futures, chance() { const r = Math.random() * 100; begin(FUTURES[r < world['ai-boom'].pct ? 0 : r < world['ai-boom'].pct + world.fractured.pct ? 1 : 2]); }, skip() { stop(); next(); }, play, own: () => own(), cancel: render, note() { notes[i] = own.text; next(`You wrote: “${own.text}”.`); }, news: () => tell(sheet.thing ?? { news: sheet.head }), showit() { note.hidden = true; if (innerWidth < 768 && open) sheet.querySelector('.fold').click(); scene?.goto(note.at); }, closenote() { note.hidden = true; sheet.querySelector('.news, h2')?.focus(); }, menu: home, fold() { open = !open; const f = sheet.querySelector('.fold'); sheet.querySelector('.body').hidden = !open; f.setAttribute('aria-expanded', open); f.firstChild.textContent = open ? 'Show the map' : 'Show my year'; fit(); } })[d.do]?.();
});
addEventListener('resize', fit); home();
