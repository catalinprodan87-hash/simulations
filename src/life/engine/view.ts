/* The start of a life, and what one year of it looks like from outside. */
import type { LifeView, Person, PersonMemory } from '../types';
import { helpShare, lossChance, studyChance, workNextYear } from './chances';
import { babyHere, billsOf, careCost, childCost, familySize, freeHours, gainedHours, learn, loanToday, moneyOf, ownedShare, owns, paidBack, priceIn, savedPart, usualShown, type Money } from './money';
import { luckyKind, payIn } from './growth';
import {
  CHILD_GROWN, NOTHING_KNOWN, OLDEST_PARENT, PARENTS, STAGES, beforehand, billShown, childrenAtHome, homeWasParents, isKind, motherAge, retireAge, usualPartnerAge, yearOf, type Grown, type Kid, type Parents, type Run, type State, type Which,
} from './state';
import { grownUp, weddingCost, workOrNot } from './people';
import { leavesOut } from './memory';

export function start(run: Run): State {
  const { c } = run;
  const told = c.start ?? {};
  const status = c.work === 'looking' ? 'out' : c.work === 'student' || c.work === 'retired' ? c.work : 'working';
  const kind = isKind(c.work) ? c.work : status === 'out' ? (c.lastWork ?? luckyKind(run, 'kind', 0)) : status === 'student' ? (c.lastWork ?? null) : null;
  const partnerAge = c.partner ? (c.partnerAge ?? usualPartnerAge(run, c.age)) : 0;
  // Numbered from the oldest to the youngest, as they came into the family; the list keeps the order of the answers.
  const order = c.children.map((_, k) => k).sort((a, b) => c.children[b] - c.children[a]);
  const children = c.children.map((age, k): Kid => ({ n: order.indexOf(k) + 1, born: 0, age, ours: c.partner, ex: 0, owed: false, there: false, two: c.partner, theirs: c.partner ? told.partnerEducation : undefined, ...NOTHING_KNOWN, school: told.school?.[k] ?? undefined }));
  const s: State = {
    i: 0,
    age: c.age,
    level: 1,
    levelAbroad: 1,
    alive: true,
    abroad: false,
    yearsAbroad: 0,
    yearsThere: 0,
    pensionThere: 0,
    status,
    stopped: false,
    kind,
    // Someone looking for work told us what they get now, not what their work pays: that is drawn from pay in their kind of work.
    pay: status === 'out' ? payIn(run, kind!, 0, run.once('payPlace'), c.gender) * (c.ill ? 1 - Math.abs(run.own('illness.payLoss')) / 100 : 1) : c.pay,
    least: status === 'working' ? leastOf(run, c.pay) : 1,
    // How long someone has been looking is not asked: the model starts counting today.
    monthsOut: 0,
    search: 'lost',
    benefit: status === 'out' ? c.pay : 0,
    leftForCare: false,
    education: told.education,
    contract: status === 'working' ? told.contract : undefined,
    jobYears: status === 'working' ? (told.tenure ?? null) : null,
    jobFrom: 'you',
    extraHours: 0,
    fourDay: false,
    remote: false,
    side: false,
    trained: false,
    lastCourse: -99,
    lastMove: -99,
    partner: c.partner,
    partnerN: c.partner ? 1 : 0,
    partnerFrom: 0,
    partnerAge,
    partnerIll: c.partner && told.partnerIll === true,
    partnerStopped: false,
    partnerPay: c.partner ? c.partnerPay : 0,
    partnerLeast: leastOf(run, c.partnerPay),
    partnerOut: false,
    partnerMonthsOut: 0,
    partnerSearch: 'lost',
    partnerBenefit: 0,
    partnerRetired: c.partner && partnerAge >= retireAge(run, 'other', 0),
    partnerEducation: c.partner ? told.partnerEducation : undefined,
    partnerContract: c.partner ? told.partnerContract : undefined,
    partnerJobYears: null,
    partnerHealthTold: c.partner && told.partnerIll !== undefined,
    coupleYears: c.partner ? (told.together ?? null) : null,
    married: c.partner ? told.married : undefined,
    closeness: c.partner ? told.closeness : undefined,
    mood: leavesOut(c, 'lowMood') ? undefined : told.mood,
    outside: undefined,
    partnerSees: undefined,
    ofUs: undefined,
    beliefs: undefined,
    owesWedding: false,
    weds: c.partner && told.married ? told.married === 'yes' : undefined,
    spare: undefined,
    answers: undefined,
    partedAt: null,
    asks: [],
    jobless: undefined,
    extras: null,
    partnerYearsThere: 0,
    partnerPensionThere: 0,
    kids: children.filter((k) => k.age < CHILD_GROWN),
    away: [],
    grown: children.filter((k) => k.age >= CHILD_GROWN).map((k): Grown => ({ ...grownUp(run, k, 0, 'withYou', studyChance(run, { own: told.education, other: k.theirs, two: k.two }, k.school)), assumed: true })),
    children: c.children.length,
    place: c.place,
    tenure: c.home,
    spot: 'start',
    cheaper: false,
    ownRent: c.home === 'rent' ? (c.homePay ?? null) : null,
    homeOurs: c.partner,
    ownMoney: 0,
    sold: false,
    size: 1,
    balance: 0,
    payment: 0,
    // What they owe is paid back with what they have saved first, as in every later year.
    savings: c.savings - (told.debts ?? 0),
    plan: 'usual',
    owing: c.savings - (told.debts ?? 0) < -5,
    debts: told.debts === undefined ? undefined : 'no',
    debtsFrom: 'you',
    givenTo: false,
    short: false,
    ill: c.ill === true,
    sport: false,
    checked: false,
    club: false,
    together: false,
    budget: false,
    insulated: false,
    gain: { together: 0, club: 0, hobby: 0, course: 0 },
    onceHours: 0,
    oneOff: 0,
    dealFees: 0,
    parents: parentsOf(run),
    startFree: 0,
    shown: 0,
    lostJob: false,
    separated: false,
    childBorn: false,
  };
  if (s.tenure === 'loan' || s.tenure === 'own') s.size = familySize(run, s);
  if (s.tenure === 'loan') Object.assign(s, loanToday(run, priceIn(run, s.place, s.size, 0), s.age, c.homePay));
  s.startFree = gainedHours(run, s, 0);
  learn(run, s);
  return s;
}

/** Whether a parent needs daily help today is not asked: it is drawn, as often as people of that age do. */
function parentsOf(run: Run): Parents {
  const { c, n, d } = run;
  const parents: Parents = {};
  for (const who of PARENTS) {
    const told = c.parents?.[who];
    if (told === undefined) continue;
    const age = told === 'unknown' ? Math.min(OLDEST_PARENT, Math.round(c.age + n(who === 'mother' ? 'parents.motherOlder' : 'parents.fatherOlder'))) : told;
    const needs = d(`${who}NeedsHelp`, 0) < helpShare(run, age);
    parents[who] = { age, needs, before: needs, given: 'none', decided: false, told: false };
  }
  return parents;
}

/** The share of the minimum wage that someone's pay today is, at most all of it: less than a full-time minimum stays less. */
const leastOf = (run: Run, pay: number) => Math.min(1, pay / Math.max(1, run.n('pay.minimum')));

/** Closeness to friends in 2026: in the middle of what is usual, or at its lower or upper end for someone who said whether they are often lonely. */
const friendsStart = (run: Run) => {
  const { low, mid, high } = run.ctx.numbers['friends.start'];
  const lonely = run.c.start?.lonely;
  return lonely === undefined ? mid : lonely === 'yes' ? low : high;
};

const level = (v: number) => Math.max(0, Math.min(100, v));

function levels(run: Run, s: State, costs: number): LifeView['levels'] {
  const { n, w } = run;
  const i = s.i;
  const awayFade = (1 - n('level.fade') / 100) ** Math.max(0, s.yearsAbroad - 1);
  return {
    family: level(
      n('family.start') + (s.partner ? n('family.partner') : 0) + Math.min(2, childrenAtHome(s)) * n('family.child') + (s.abroad ? n('family.abroad') : 0) + s.gain.together,
    ),
    // The loss of the first years abroad fades.
    friends: level(
      friendsStart(run) +
        n('friends.perFreeHour') * (gainedHours(run, s, i) - s.startFree) +
        n('friends.lonelinessPass') * (w.loneliness[i] - w.loneliness[0]) +
        (s.abroad ? n('friends.abroad') * awayFade : 0) +
        (s.remote ? n('act.remote.friends') : 0) +
        s.gain.club,
    ),
    learning: level(n('learning.start') + s.gain.hobby + s.gain.course),
    safety: level(
      n('safety.start') +
        (n('safety.conflictPass') * (w.conflictIndex[i] - w.conflictIndex[0])) / 10 +
        (s.savings > 0 && s.savings >= 3 * costs ? n('safety.savings') : 0),
    ),
  };
}

/*
 * These two are made for every year of every one of the 100 lives, thousands of times for one answer on the screen, so they are written
 * as plain loops: lists of entries made and thrown away took a tenth of the time.
 */
/** What is in the month besides pay, only where there is some. */
function parts(m: Money): Partial<LifeView['money']> {
  const some: Partial<LifeView['money']> = {};
  const add = (key: 'side' | 'maintenanceIn' | 'parentsHelp' | 'letting' | 'maintenanceOut' | 'helpPaid' | 'childrenCost' | 'studyCost', v: number) => void (Math.abs(v) > 1e-9 && (some[key] = v));
  add('side', m.side);
  add('maintenanceIn', m.maintenance);
  add('parentsHelp', m.support - m.maintenance);
  add('letting', m.letting);
  add('maintenanceOut', m.living - m.basics - m.help - m.study);
  add('helpPaid', m.help);
  add('childrenCost', m.children);
  add('studyCost', m.study);
  return some;
}

function known(of: PersonMemory): Pick<Person, 'memory'> {
  const memory: Record<string, unknown> = {};
  let any = false;
  for (const key in of) {
    const v = of[key as keyof PersonMemory];
    if (v === undefined) continue;
    memory[key] = v;
    any = true;
  }
  return any ? { memory: memory as PersonMemory } : {};
}
/** What is known of a child: of school only while they go there, of the high school also afterwards. */
function knownOf(s: State, k: Kid | Grown): Pick<Person, 'memory'> {
  const { near, company, skips, bullied, drugs, track, left, baby } = k;
  const grown = 'lives' in k;
  return known({
    ...(grown || left ? {} : { school: k.school, skips, bullied }), ...(grown ? {} : { near, company, drugs }), track, leftSchool: left ? true : undefined,
    baby: baby ? (babyHere(s, k) ? 'withYou' : 'elsewhere') : undefined,
  });
}

const stage = (age: number) => (age < STAGES[0].age ? 'small' : age < STAGES[1].age ? 'kindergarten' : 'school');

/** Everyone close to the reader who lives, in the order of `LifeView.people`. */
export function peopleOf(run: Run, s: State, m: Money): Person[] {
  const { c } = run;
  const people: Person[] = [];
  const entered = (i: number) => (i > 0 ? { since: yearOf(i) } : {});
  if (s.partner) {
    people.push({
      id: `partner${s.partnerN}`, role: 'partner', age: s.partnerAge, lives: 'withYou', pay: m.partner,
      does: s.partnerRetired ? 'retired' : s.partnerOut || s.partnerStopped ? 'out' : s.partnerPay > 0 ? 'working' : 'home',
      ...(s.partnerIll ? { ill: true as const } : {}),
      ...entered(s.partnerFrom),
      ...(s.partnerFrom === 0 && c.partnerAge === undefined ? { assumed: ['age' as const] } : {}),
      ...known({ closeness: s.closeness, outside: s.outside, married: s.married, years: s.coupleYears ?? undefined }),
    });
  }
  if (s.kids.length + s.away.length + s.grown.length > 0) {
    const child = (k: Kid, lives: Person['lives'], does: Person['does']): Person => ({ id: `child${k.n}`, role: 'child', age: k.age, lives, does, ...(run.ordinary ? {} : { cost: childCost(run, s, m, k) }), ...entered(k.born), ...knownOf(s, k) });
    /** Who has left school works or looks for work from then on. */
    const does = (k: Kid) => (k.left ? workOrNot(run, k) : stage(k.age));
    const children = [
      ...s.kids.map((k) => child(k, 'withYou', does(k))),
      ...s.away.map((k) => child(k, 'otherParent', does(k))),
      ...s.grown.map((g) => ({ ...child(g, g.lives === 'own' && g.there ? 'abroad' : g.lives, g.does), ...(g.assumed ? { assumed: ['does' as const] } : {}) })),
    ];
    // Of the same age: in the order of their numbers.
    people.push(...children.sort((a, b) => b.age - a.age || numberOf(a) - numberOf(b)));
  }
  for (const who of PARENTS) {
    const p = s.parents[who];
    if (p) people.push(parentOf(run, s, who, p));
  }
  return people;
}
const numberOf = (p: Person) => Number(p.id.slice('child'.length));

const assumed = (age: boolean, needsHelp: boolean): Pick<Person, 'assumed'> =>
  age || needsHelp ? { assumed: [...(age ? (['age'] as const) : []), ...(needsHelp ? (['needsHelp'] as const) : [])] } : {};

const parentOf = (run: Run, s: State, who: Which, p: NonNullable<Parents[Which]>): Person => ({
  id: who, role: who, age: p.age,
  lives: s.tenure === 'parents' && !s.abroad ? 'withYou' : 'own',
  ...(p.age >= retireAge(run, who === 'mother' ? 'woman' : 'man', s.i) ? { does: 'retired' as const } : {}),
  ...(p.needs ? { needsHelp: p.given, ...(billShown(run, who) ? { helpCost: careCost(run, s, who) } : {}) } : {}),
  ...assumed(run.c.parents?.[who] === 'unknown', p.before),
});

/** The largest housing share shown: someone with no income has no share to speak of. */
export const MAX_SHARE = 999;

export function viewOf(run: Run, s: State): LifeView {
  const m = moneyOf(run, s, s.i);
  const free = freeHours(run, s, s.i);
  const costs = m.home + m.energy + m.living;
  const housing = m.home + m.energy;
  const usual = usualShown(run);
  // Nobody reads what a month of one of the 100 lives is for, and thousands of them are lived for each year of suggestions.
  const bills = run.ordinary ? undefined : billsOf(run, s, s.i, m);
  return {
    year: yearOf(s.i),
    age: s.age,
    alive: s.alive,
    abroad: s.abroad,
    work: {
      status: s.status,
      kind: s.status === 'working' || s.status === 'out' ? s.kind : null,
      pay: m.own,
      lossRisk: s.status === 'working' ? 100 * lossChance(beforehand(run, s), s) : null,
      chance: workNextYear(beforehand(run, s), s),
      ...(s.status === 'retired' && s.pensionThere > 0 ? { pensionThere: s.pensionThere } : {}),
      fourDay: s.fourDay,
      remote: s.remote,
      side: s.side,
    },
    household: {
      partner: s.partner,
      partnerPay: m.partner,
      children: s.grown.length > 0 ? [...s.grown.filter((g) => g.lives === 'withYou'), ...s.kids].map((k) => k.age) : s.kids.map((k) => k.age),
      ...(s.partner ? { motherAge: motherAge(run, s) } : {}),
      ...(s.partnerRetired && s.partnerPensionThere > 0 ? { partnerPensionThere: s.partnerPensionThere } : {}),
    },
    home: {
      tenure: s.tenure,
      place: s.place,
      spot: s.spot,
      ...(homeWasParents(run, s) ? { wasParents: true as const } : {}),
      ...(s.cheaper && s.tenure === 'rent' ? { cheaper: true as const } : {}),
      ...(owns(s) ? { worth: priceIn(run, s.place, s.size, s.i), ...(s.balance > 0 ? { owed: s.balance } : {}) } : {}),
      owned: ownedShare(run, s, s.i),
      cost: m.home,
      share: housing <= 0 ? 0 : m.income <= 0 ? MAX_SHARE : Math.min(MAX_SHARE, (100 * housing) / m.income),
    },
    money: { income: m.income, home: m.home, energy: m.energy, living: m.living, left: m.left, savings: s.savings, oneOff: s.oneOff + s.dealFees, saves: { ...savedPart(run, s.plan), back: paidBack(run, s.savings, m.left, m.income), ...(usual === undefined ? {} : { usual }) }, plan: s.plan, ...(bills ? { bills } : {}), ...parts(m) },
    free,
    ...(s.status === 'out' ? { freeAsIfWorking: gainedHours(run, s, s.i) } : {}),
    health: { ill: s.ill, ...(s.mood ? { mood: s.mood } : {}) },
    levels: levels(run, s, costs),
    people: peopleOf(run, s, m),
    ...(!run.ordinary && s.partner && s.married !== 'yes' && weddingCost(run, s, m.left) === 'wedding.townHall' ? { wedding: 'townHall' as const } : {}),
  };
}
