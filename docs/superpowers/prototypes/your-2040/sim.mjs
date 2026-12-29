// The life model. City numbers come from the app's data; every personal number and effect size here is a placeholder.
export const FUTURES = ['ai-boom', 'fractured', 'managed'];
export const START = 2026, END = 2040;
export const MATTERS = {
  money: 'Money', family: 'Family', work: 'My work', health: 'Health', time: 'Free time',
  home: 'A home of my own', friends: 'Friends', learning: 'Learning', safety: 'Feeling safe',
};
export const Q = {
  gender: { q: 'Who are you?', o: { woman: 'Woman', man: 'Man', other: 'Another gender' } },
  age: { q: 'How old are you today?', o: { 23: '18 to 29', 37: '30 to 44', 52: '45 to 59', 66: '60 or over' } },
  job: { q: 'What do you do?', o: { office: 'Office', tech: 'Tech', trades: 'Trades', transport: 'Transport', care: 'Health and care', education: 'Education', services: 'Shops and services', public: 'Public sector', student: 'Student', retired: 'Retired' } },
  family: { q: 'Who do you live with?', o: { alone: 'On my own', couple: 'With a partner', kids: 'Partner and children', single: 'Children, no partner' } },
  home: { q: 'What is your home?', o: { rent: 'I rent', loan: 'I own it, with a loan', own: 'I own it, no loan', parents: 'I live with my parents' } },
  income: { q: 'What comes in each month?', hint: 'After tax, for everyone at home', o: { 600: 'Under €700', 950: '€700 to €1,200', 1600: '€1,200 to €2,000', 2700: '€2,000 to €3,500', 4500: 'Over €3,500' } },
  saved: { q: 'How much have you saved?', o: { 0: 'Almost nothing', 3000: 'Up to €5,000', 14000: '€5,000 to €25,000', 45000: 'Over €25,000' } },
};
const EXPOSED = { office: 0.9, tech: 0.6, services: 0.55, transport: 0.55, public: 0.5, student: 0.4, education: 0.3, trades: 0.2, care: 0.15, retired: 0 };
const cl = (x, a = 0, b = 100) => Math.min(b, Math.max(a, x));
const eur = (n) => '€' + Math.round(n).toLocaleString('en-GB');
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

export function start(c) {
  const kids = c.family === 'kids' || c.family === 'single' ? (+c.age < 30 ? [2] : +c.age < 45 ? [5, 9] : +c.age < 60 ? [15] : []) : [];
  return {
    seed: JSON.stringify([c.age, c.job, c.family, c.home, c.income, c.saved]), age: +c.age, job: c.job, exposed: EXPOSED[c.job], skill: 0, pay: +c.income, partner: c.family === 'couple' || c.family === 'kids',
    kids, home: c.home, loan: c.home === 'loan' ? 380 : 0, loanLeft: c.home === 'loan' ? 45000 : 0, size: 1, place: 0, savings: +c.saved, health: +c.age < 40 ? 80 : +c.age < 60 ? 68 : 56,
    friends: 50, bond: 55, learning: 35, hours: c.job === 'retired' ? 0 : 1, remote: false, ready: 0, thrift: 1, warm: 1, abroad: false, out: 0, bond2: 0, did: {}, news: [],
  };
}
const price = (w, i) => w.v.avgRentEur[i] * 160;
export function costs(s, w, i) {
  const v = w.v; const people = 1 + (s.partner ? 0.6 : 0) + s.kids.filter((k) => k < 20).length * 0.4;
  const energy = 85 * (v.energyPriceIndex[i] / 100) * s.warm * (s.size > 0.9 ? 1 : 0.8);
  const roof = s.home === 'rent' ? v.avgRentEur[i] * 0.72 * s.size * (1 + s.kids.filter((k) => k < 20).length * 0.12) : s.home === 'loan' ? s.loan + 50 : s.home === 'own' ? 60 : 40;
  return { roof, energy, living: 330 * people * s.thrift, total: (330 * people * s.thrift + energy + roof) * (s.abroad ? 1.55 : 1) };
}
export const income = (s) => s.pay * (s.out ? 0.5 : 1);
export function meters(s, w, i) {
  const c = costs(s, w, i).total, left = income(s) - c; const tension = w.tension[i];
  const young = s.kids.filter((k) => k < 18).length;
  const time = cl(82 - s.hours * 42 - (s.remote || !s.hours || s.out ? 0 : w.v.commuteMinutes[i] * 0.42) - young * 7);
  return {
    money: cl(34 + 48 * Math.tanh(left / 1700) + Math.sqrt(Math.max(0, s.savings)) * 0.055 + Math.min(0, s.savings) * 0.004),
    family: cl(s.bond * 0.55 + (s.partner ? 18 : 0) + Math.min(2, s.kids.length) * 9 + time * 0.18 - (s.abroad ? 14 : 0)),
    work: s.job === 'retired' ? cl(50 + s.learning * 0.2) : cl(62 + s.skill * 9 - s.exposed * w.v.tasksAutomatedShare[i] * 0.75 - (s.out ? 34 : 0) + (s.pay - s.pay0 || 0) * 0.006),
    health: cl(s.health - Math.max(0, w.v.airQualityPm25[i] - 5) * 0.4 + (time - 40) * 0.08),
    time, home: cl({ rent: 34, loan: 72, own: 92, parents: 26 }[s.home] + (s.size > 0.9 ? 0 : -6) - (s.home === 'rent' ? (w.v.avgRentEur[i] - 593) * 0.05 : 0) - (left < 0 ? 8 : 0)),
    friends: cl(s.friends + (time - 40) * 0.15 - (w.v.lonelinessShare[i] - 15) * 1.5 - (s.abroad ? 16 : 0)),
    learning: cl(s.learning + s.skill * 8),
    safety: cl(s.abroad ? 78 : 88 - Math.max(0, tension - 85) * 0.32 + s.ready * 14 - (s.savings < 500 ? 8 : 0)),
  };
}

/** One year passes, in place. Returns what happened to this person. */
export function pass(s, w, i) {
  const v = w.v, say = [], u = (k) => hash(s.seed + k + i);
  s.pay0 ??= s.pay;
  const c = costs(s, w, i - 1); s.savings += (income(s) - c.total) * 12 * 0.55; if (s.savings < -9000) s.savings = -9000;
  if (s.home === 'loan') { s.loanLeft -= s.loan * 12 * 0.62; if (s.loanLeft <= 0) { s.home = 'own'; s.loan = 0; say.push('You pay the last of your home loan. The flat is yours.'); } }
  s.age++; s.kids = s.kids.map((k) => k + 1);
  if (s.kids.includes(7)) say.push('Your child starts school.');
  if (s.kids.includes(20)) say.push('Your eldest is grown up and pays their own way.');
  s.bond = cl(s.bond - 1.2 + (s.hours < 1 ? 1 : 0)); s.friends = cl(s.friends - 1); s.learning = cl(s.learning - 1);
  s.health = cl(s.health - (s.age > 60 ? 1.3 : s.age > 45 ? 0.9 : 0.5));
  if (s.job === 'student' && s.age >= 25) { s.job = 'office'; s.exposed = 0.7; s.pay = Math.max(s.pay, 1000); say.push('You finish your studies and start your first full-time job.'); }
  if (s.job !== 'retired' && s.age >= 65) { s.job = 'retired'; s.hours = 0; s.pay *= 0.55; s.out = 0; s.exposed = 0; s.remote = false; say.push('You retire. Less money comes in, and your days are your own.'); }
  else if (s.job !== 'retired') {
    const grow = (v.gdpPerPerson[i] / v.gdpPerPerson[i - 1] - 1) * 0.6 - s.exposed * (v.tasksAutomatedShare[i] - v.tasksAutomatedShare[i - 1]) * 0.009 + s.skill * 0.006;
    s.pay *= 1 + grow;
    if (s.out) { s.out = u('back') < 0.72 + s.skill * 0.1 ? 0 : s.out + 1; if (!s.out) { s.pay *= 0.93; say.push('You find work again, for a little less money.'); } else say.push('You are still looking for work.'); }
    else if (!s.abroad && u('lose') < (v.unemployment[i] / 100) * (0.35 + 1.9 * s.exposed) * [1, 0.5, 0.3, 0.2][s.skill]) { s.out = 1; say.push(`You lose your job. Machines now do ${v.tasksAutomatedShare[i]}% of work tasks in Bucharest.`); }
  }
  if (u('ill') < 0.035 + Math.max(0, 60 - s.health) * 0.002 && !s.ill) { s.ill = true; s.health = cl(s.health - 12); say.push('A health problem slows you down this year.'); }
  if (s.wantPartner && u('meet') < 0.55) { s.partner = true; s.wantPartner = false; s.pay *= 1.45; s.bond = cl(s.bond + 12); say.push('You meet someone, and you move in together.'); }
  if (s.expecting) { s.expecting = false; s.kids.push(0); s.bond = cl(s.bond + 10); say.push('Your child is born.'); }
  if (!say.length) {
    const left = income(s) - costs(s, w, i).total, dr = v.avgRentEur[i] - v.avgRentEur[i - 1];
    if (s.abroad) say.push('Another year abroad. You call home every week.');
    else if (left < 0) say.push(`Your bills are ${eur(-left)} a month more than what comes in.`);
    else if (s.home === 'rent' && dr > 12) say.push(`Average rent in the city goes up by €${dr}. You have ${eur(left)} left each month.`);
    else if (v.energyPriceIndex[i] - v.energyPriceIndex[i - 1] > 6) say.push(`Energy costs more this year. You have ${eur(left)} left each month.`);
    else say.push(`A quiet year. You have ${eur(left)} left each month.`);
  }
  return say;
}

const working = (s) => s.job !== 'retired' && s.job !== 'student' && !s.out;
/** Each action: when it is possible, what it does, why now (from the data), and the words that find it. */
export const ACTIONS = {
  course: { t: 'Take an evening course in AI tools', g: 'work', k: /course|train|skill|\bai\b|study|certif|degree|university|learn (to )?(code|program)/i, again: 3, max: 3, no: 'You are retired, or have already done all the courses.',
    ok: (s) => s.job !== 'retired', do: (s) => { s.skill = Math.min(3, s.skill + 1); s.savings -= 600; s.learning = cl(s.learning + 10); s.bond -= 1; }, why: (s, w, i) => `Machines do ${w.v.tasksAutomatedShare[i]}% of work tasks in the city this year.`, done: 'You finish the course and use it at work.' },
  switch: { t: 'Change to work that is harder to automate', g: 'work', k: /change (my )?(job|career|work)|new (job|career)|switch|quit|find (a )?(new |better )?(job|work)|another job/i, again: 6, max: 1, no: 'Your work is already hard to automate.',
    ok: (s) => s.job !== 'retired' && s.exposed > 0.35, do: (s) => { s.exposed = 0.2; s.pay *= 0.93; s.out = 0; s.job = 'trades'; s.learning = cl(s.learning + 8); }, why: (s, w, i) => `Your kind of work is among the easier ones to automate, and ${w.v.unemployment[i]}% are out of work.`, done: 'You start again in hands-on work. The pay is a bit lower, and the job is safer.' },
  raise: { t: 'Go for a better-paid job', g: 'work', k: /raise|promot|better.paid|more money|earn more|salary/i, again: 4, max: 3, no: 'You need a job first.',
    ok: working, do: (s) => { s.pay *= 1.11; s.hours = Math.min(1.3, s.hours + 0.1); s.bond -= 3; }, why: (s, w, i) => `Unemployment is ${w.v.unemployment[i]}%${w.v.unemployment[i] < 3.5 ? ', so employers compete for people' : ', so this is harder than it was'}.`, done: 'You get the better-paid job. The days are longer.' },
  fourday: { t: 'Work four days a week', g: 'time', k: /part.?time|four.day|4.day|less work|work less|fewer hours|sabbatical/i, again: 99, max: 1, no: 'You need a full-time job first.',
    ok: (s) => working(s) && s.hours >= 1, do: (s) => { s.pay *= 0.86; s.hours -= 0.3; s.health = cl(s.health + 4); s.bond = cl(s.bond + 6); }, why: () => 'You would trade some pay for one free day every week.', done: 'Fridays are yours now.' },
  remote: { t: 'Ask to work from home', g: 'time', k: /remote|work from home|home office/i, again: 99, max: 1, no: 'Your job cannot be done from home.',
    ok: (s) => working(s) && !s.remote && !s.abroad && ['office', 'tech', 'public', 'education'].includes(s.job), do: (s) => { s.remote = true; s.friends -= 3; }, why: (s, w, i) => `The average commute is ${w.v.commuteMinutes[i]} minutes each way, and ${w.v.remoteWorkShare[i]}% already work from home.`, done: 'You work from home and get your travel time back.' },
  buy: { t: 'Buy a flat with a loan', g: 'home', k: /buy|mortgage|loan|own (a )?(flat|home|house|apartment)/i, again: 99, max: 1,
    no: (s, w, i) => s.home === 'own' || s.home === 'loan' ? 'You already own your home.' : `You would need about ${eur(price(w, i) * 0.15)} saved, and enough pay for the loan.`,
    ok: (s, w, i) => !s.abroad && (s.home === 'rent' || s.home === 'parents') && s.age < 58 && s.savings >= price(w, i) * 0.15 && income(s) > price(w, i) * 0.85 * 0.0058 * 2.1,
    do: (s, w, i) => { s.savings -= price(w, i) * 0.15; s.loanLeft = price(w, i) * 0.85; s.loan = s.loanLeft * 0.0058; s.home = 'loan'; s.size = 1; s.place = 2; }, why: (s, w, i) => `Average rent is €${w.v.avgRentEur[i]} and ${w.v.avgRentEur[14] > w.v.avgRentEur[i] * 1.08 ? 'keeps rising in this future' : 'barely moves in this future'}.`, done: 'You get the keys to your own flat.' },
  sell: { t: 'Sell your flat and rent', g: 'home', k: /sell/i, again: 99, max: 1, no: 'You need to own a flat first.',
    ok: (s) => (s.home === 'own' || s.home === 'loan') && !s.abroad, do: (s, w, i) => { s.savings += Math.max(0, price(w, i) * 0.95 - s.loanLeft); s.home = 'rent'; s.loan = 0; s.loanLeft = 0; s.place = 1; }, why: (s, w, i) => `A two-room flat would sell for around ${eur(price(w, i))}.`, done: 'You sell the flat and move into a rented one nearby.' },
  smaller: { t: 'Move to a cheaper flat nearby', g: 'home', k: /cheaper|smaller|downsize|move (house|flat|home)/i, again: 99, max: 1, no: 'This only helps while you rent.',
    ok: (s) => s.home === 'rent' && !s.abroad && s.size > 0.9, do: (s) => { s.size = 0.74; s.place = 1; s.savings -= 500; }, why: (s, w, i) => `Average rent is €${w.v.avgRentEur[i]} a month.`, done: 'You move to a smaller flat a few streets away.' },
  insulate: { t: 'Insulate your home', g: 'home', k: /insulat|solar|heating|window|energy bill/i, again: 99, max: 1, no: 'This needs a home you own, and about €3,000.',
    ok: (s) => (s.home === 'own' || s.home === 'loan') && !s.abroad && s.savings > 3500, do: (s) => { s.warm = 0.55; s.savings -= 3000; s.health = cl(s.health + 2); }, why: (s, w, i) => { const e = Math.round(w.v.energyPriceIndex[i] - 100); return e > 0 ? `Energy costs ${e}% more than in 2026.` : `Energy costs ${e ? -e + '% less than' : 'the same as'} in 2026.`; }, done: 'The flat holds its heat now, and the bills drop.' },
  child: { t: 'Have a child', g: 'family', k: /child|baby|\bkids?\b|pregnan|adopt(?!.*\b(cat|dog|pet|puppy|kitten))/i, again: 3, max: 2, no: 'In this model, this needs a partner and an age under 45.',
    ok: (s) => s.partner && s.age < 45 && s.kids.length < 3, do: (s) => { s.expecting = true; }, why: (s, w, i) => `Your costs go up by about €130 a month, and free time shrinks.`, done: '' },
  meet: { t: 'Make time to meet someone', g: 'family', k: /partner|date|dating|marry|love|relationship|meet (someone|people)/i, again: 3, max: 4, no: 'You already have a partner.',
    ok: (s) => !s.partner, do: (s) => { s.wantPartner = true; s.friends = cl(s.friends + 5); }, why: (s, w, i) => `${w.v.lonelinessShare[i]}% of people in the city often feel lonely.`, done: 'You go out more this year.' },
  together: { t: 'Keep one evening a week for family', g: 'family', k: /famil|parents|mother|father|wife|husband|together/i, again: 3, max: 4, no: '', ok: () => true, do: (s) => { s.bond = cl(s.bond + 11); s.friends -= 1; }, why: () => 'It costs nothing, and closeness fades slowly without it.', done: 'You keep the evening free, most weeks.' },
  club: { t: 'Join a neighbourhood club', g: 'friends', k: /friend|club|communit|volunteer|neighbo/i, again: 3, max: 4, no: 'You live abroad now.', ok: (s) => !s.abroad, do: (s) => { s.friends = cl(s.friends + 13); s.learning = cl(s.learning + 3); }, why: (s, w, i) => `${w.v.lonelinessShare[i]}% of people in the city often feel lonely.`, done: 'You know more faces on your street now.' },
  sport: { t: 'Run in the park twice a week', g: 'health', k: /sport|run|gym|exercis|fit|walk|bike|cycl|diet|smok|health/i, again: 4, max: 3, no: '', ok: () => true, do: (s) => { s.health = cl(s.health + 9); }, why: () => 'The lake and the park are a few minutes from your door.', done: 'You run by the lake twice a week.' },
  check: { t: 'Get a full health check', g: 'health', k: /doctor|check.?up|health check|medical|hospital/i, again: 5, max: 3, no: 'Most useful from the age of 40.', ok: (s) => s.age >= 40, do: (s) => { s.health = cl(s.health + 6); s.ill = false; s.savings -= 250; }, why: (s) => `You are ${s.age}. Problems found early are easier to treat.`, done: 'The doctors catch a small problem early.' },
  save: { t: 'Spend less and save every month', g: 'money', k: /sav(e|ing)|budget|spend less|invest|debt/i, again: 99, max: 1, no: 'You already do this.', ok: (s) => s.thrift === 1, do: (s) => { s.thrift = 0.88; s.friends -= 3; }, why: (s, w, i) => { const l = income(s) - costs(s, w, i).total; return l > 0 ? `You have about ${eur(l)} left each month now.` : `Your bills are about ${eur(-l)} a month more than what comes in.`; }, done: 'You cut back a little and the savings grow.' },
  side: { t: 'Start a small business on the side', g: 'money', k: /business|start.?up|freelanc|side|shop|compan/i, again: 99, max: 1, no: 'This needs about €2,000 saved.', ok: (s) => s.savings > 2000 && s.age < 65, do: (s, w, i) => { s.savings -= 2000; s.hours = Math.min(1.5, s.hours + 0.2); s.pay *= 1 + (w.v.gdpPerPerson[14] / w.v.gdpPerPerson[i] - 1) * 0.3 + 0.04; s.learning = cl(s.learning + 6); s.bond -= 4; }, why: (s, w, i) => `The economy ${w.v.gdpPerPerson[14] / w.v.gdpPerPerson[i] > 1.2 ? 'grows strongly' : 'grows slowly'} from here in this future.`, done: 'Your small business finds its first customers.' },
  ready: { t: 'Prepare for blackouts and emergencies', g: 'safety', k: /emergenc|prepare|blackout|war\b|safe|shelter|stock/i, again: 99, max: 1, no: 'You are already prepared.', ok: (s) => !s.ready && !s.abroad, do: (s) => { s.ready = 1; s.savings -= 300; }, why: (s, w, i) => w.tension[i] > 115 ? 'Tension near the border is well above 2026.' : 'Tension near the border is close to its 2026 level.', done: 'Water, torches and a plan. You hope you never need them.' },
  abroad: { t: 'Move to another country', g: 'safety', k: /abroad|leave (the )?(country|romania)|another country|emigrat|germany|spain|italy|austria|france|uk\b|london|canada/i, again: 6, max: 2, no: 'You are retired, or already abroad.', ok: (s) => !s.abroad && s.job !== 'retired', do: (s) => { s.abroad = true; s.pay *= 1.5; s.out = 0; s.savings -= 2500; s.friends -= 18; s.bond -= 16; if (s.home === 'parents') s.home = 'rent'; }, why: (s, w, i) => (w.tension[i] > 115 ? 'Tension near the border is well above 2026.' : 'Pay is higher in western Europe, and so are the bills.'), done: 'You pack up and leave Romania.' },
  back: { t: 'Move back to Bucharest', g: 'family', k: /return|back|home again/i, again: 6, max: 2, no: 'You already live in Bucharest.', ok: (s) => s.abroad, do: (s) => { s.abroad = false; s.pay /= 1.45; s.friends += 10; s.bond += 10; s.savings -= 1500; }, why: () => 'You would earn less, and be close to your people again.', done: 'You come home to Titan.' },
  hobby: { t: 'Learn something just for yourself', g: 'learning', k: /learn|language|guitar|piano|music|paint|read|hobby|danc|cook|write/i, again: 3, max: 4, no: '', ok: () => true, do: (s) => { s.learning = cl(s.learning + 14); s.friends = cl(s.friends + 3); }, why: () => 'An hour or two a week, for no other reason than that you like it.', done: 'You are not good at it yet, and you enjoy it.' },
};
export const possible = (s, w, i, id) => { const a = ACTIONS[id], d = s.did[id] ?? []; return a.ok(s, w, i) && d.length < a.max && !(d.length && i - d.at(-1) < a.again); };
const FADES = ['bond', 'friends', 'learning', 'health'];
export function act(s, w, i, id) { const was = FADES.map((k) => s[k]), again = 0.55 ** (s.did[id]?.length ?? 0); ACTIONS[id].do(s, w, i); FADES.forEach((k, j) => { s[k] = cl(was[j] + (s[k] - was[j]) * (s[k] > was[j] ? again : 1)); }); s.did[id] = [...(s.did[id] ?? []), i]; }

const copy = (s) => structuredClone(s);
/** The life under `future`, with the choices made so far, up to year i (choices of year i included when `upTo`). */
export function live(c, w, choices, i, included = true) {
  const s = start(c); s.pay0 = s.pay;
  for (let y = 0; y <= i; y++) { if (y) pass(s, w, y); if (choices[y] && (y < i || included) && ACTIONS[choices[y]].ok(s, w, y)) act(s, w, y, choices[y]); }
  return s;
}
function ahead(s0, w, i) { const s = copy(s0), out = []; for (let y = i + 1; y <= 14; y++) { pass(s, w, y); out.push(meters(s, w, y)); } return out; }
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/** What an action changes on average until 2040, per thing that matters, by running the life with and without it. */
export function effect(s0, w, i, id) {
  const a = ahead(s0, w, i), t = copy(s0); act(t, w, i, id); const b = ahead(t, w, i);
  return Object.fromEntries(Object.keys(MATTERS).map((k) => [k, mean(b.map((m, y) => m[k] - a[y][k]))]));
}
const gain = (e, matters) => mean(matters.map((k) => e[k]));
export function recommend(c, world, future, choices, i, n = 3) {
  const now = Object.fromEntries(FUTURES.map((f) => [f, live(c, world[f], choices, i, false)])); const w = world[future];
  const all = Object.keys(ACTIONS).filter((id) => possible(now[future], w, i, id)).map((id) => {
    const e = effect(now[future], w, i, id);
    const helps = FUTURES.filter((f) => ACTIONS[id].ok(now[f], world[f], i) && gain(effect(now[f], world[f], i, id), c.matters) > 0.25);
    const by = FUTURES.map((f) => ACTIONS[id].ok(now[f], world[f], i) ? gain(effect(now[f], world[f], i, id), c.matters) : 0); const top = Math.max(...by); const most = top > 1.35 * Math.min(...by) ? FUTURES[by.indexOf(top)] : null;
    return { id, e, g: gain(e, c.matters), helps, most };
  }).filter((r) => r.g > 0.25).sort((a, b) => b.g - a.g);
  const out = []; for (const r of all) if (out.length < n && out.filter((o) => ACTIONS[o.id].g === ACTIONS[r.id].g).length < 1) out.push(r);
  for (const r of all) if (out.length < n && !out.includes(r)) out.push(r);
  return out;
}
/** What a free-text wish means here: an action, or nothing we can calculate. */
export function read(text) { const order = ['abroad', 'back', 'sell', 'buy', 'insulate', 'course', 'fourday', 'remote', 'raise', 'switch', 'side', 'child', 'meet', 'check', 'sport', 'club', 'ready', 'save', 'smaller', 'together', 'hobby']; return order.find((id) => ACTIONS[id].k.test(text)); }
