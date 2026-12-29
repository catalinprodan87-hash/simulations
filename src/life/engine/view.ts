/* The start of a life, and what one year of it looks like from outside. */
import type { LifeView } from '../types';
import { lossChance, workNextYear } from './chances';
import { familySize, freeHours, gainedHours, loanToday, moneyOf, ownedShare, owns, priceIn, type Money } from './money';
import { luckyKind, payIn } from './growth';
import { OLDEST_PARENT, isKind, retireAge, yearOf, type Run, type State } from './state';

export function start(run: Run): State {
  const { c, n } = run;
  const status = c.work === 'looking' ? 'out' : c.work === 'student' || c.work === 'retired' ? c.work : 'working';
  const kind = isKind(c.work) ? c.work : status === 'out' ? (c.lastWork ?? luckyKind(run, 'kind', 0)) : status === 'student' ? (c.lastWork ?? null) : null;
  const mother = c.age + n('parents.motherOlder');
  const father = c.age + n('parents.fatherOlder');
  const living = c.parentsAlive ?? 0;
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
    newJob: false,
    extraHours: 0,
    fourDay: false,
    remote: false,
    side: false,
    trained: false,
    lastCourse: -99,
    lastMove: -99,
    partner: c.partner,
    partnerPay: c.partner ? c.partnerPay : 0,
    partnerLeast: leastOf(run, c.partnerPay),
    partnerOut: false,
    partnerMonthsOut: 0,
    partnerSearch: 'lost',
    partnerBenefit: 0,
    partnerRetired: c.partner && c.age >= retireAge(run, 'other', 0),
    partnerYearsThere: 0,
    partnerPensionThere: 0,
    kids: c.children.map((age) => ({ age, ours: c.partner, ex: 0 })),
    away: [],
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
    savings: c.savings,
    owing: c.savings < 0,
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
    parents: {
      mother: living === 2 && mother <= OLDEST_PARENT,
      father: living === 2 && father <= OLDEST_PARENT,
      one: living === 1 && mother <= OLDEST_PARENT,
    },
    startFree: 0,
    shown: 0,
    lostJob: false,
    separated: false,
    childBorn: false,
  };
  if (s.tenure === 'loan' || s.tenure === 'own') s.size = familySize(run, s);
  if (s.tenure === 'loan') Object.assign(s, loanToday(run, priceIn(run, s.place, s.size, 0), s.age, c.homePay));
  s.startFree = gainedHours(run, s, 0);
  return s;
}

/** The share of the minimum wage that someone's pay today is, at most all of it: less than a full-time minimum stays less. */
const leastOf = (run: Run, pay: number) => Math.min(1, pay / Math.max(1, run.n('pay.minimum')));

const level = (v: number) => Math.max(0, Math.min(100, v));

function levels(run: Run, s: State, costs: number): LifeView['levels'] {
  const { n, w } = run;
  const i = s.i;
  const awayFade = (1 - n('level.fade') / 100) ** Math.max(0, s.yearsAbroad - 1);
  return {
    family: level(
      n('family.start') + (s.partner ? n('family.partner') : 0) + Math.min(2, s.kids.length) * n('family.child') + (s.abroad ? n('family.abroad') : 0) + s.gain.together,
    ),
    // The loss of the first years abroad fades.
    friends: level(
      n('friends.start') +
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

/** What is in the month besides pay, only where there is some. */
const parts = (m: Money): Partial<LifeView['money']> =>
  Object.fromEntries(
    Object.entries({
      side: m.side,
      maintenanceIn: m.maintenance,
      parentsHelp: m.support - m.maintenance,
      letting: m.letting,
      maintenanceOut: m.living - m.basics,
    }).filter(([, v]) => Math.abs(v) > 1e-9),
  );

/** The largest housing share shown: someone with no income has no share to speak of. */
export const MAX_SHARE = 999;

export function viewOf(run: Run, s: State): LifeView {
  const m = moneyOf(run, s, s.i);
  const free = freeHours(run, s, s.i);
  const costs = m.home + m.energy + m.living;
  const housing = m.home + m.energy;
  return {
    year: yearOf(s.i),
    age: s.age,
    alive: s.alive,
    abroad: s.abroad,
    work: {
      status: s.status,
      kind: s.status === 'working' || s.status === 'out' ? s.kind : null,
      pay: m.own,
      lossRisk: s.status === 'working' ? 100 * lossChance(run, s) : null,
      chance: workNextYear(run, s),
      ...(s.status === 'retired' && s.pensionThere > 0 ? { pensionThere: s.pensionThere } : {}),
      fourDay: s.fourDay,
      remote: s.remote,
      side: s.side,
    },
    household: {
      partner: s.partner,
      partnerPay: m.partner,
      children: s.kids.map((k) => k.age),
      ...(s.partnerRetired && s.partnerPensionThere > 0 ? { partnerPensionThere: s.partnerPensionThere } : {}),
    },
    home: {
      tenure: s.tenure,
      place: s.place,
      spot: s.spot,
      ...(s.cheaper && s.tenure === 'rent' ? { cheaper: true as const } : {}),
      ...(owns(s) ? { worth: priceIn(run, s.place, s.size, s.i), ...(s.balance > 0 ? { owed: s.balance } : {}) } : {}),
      owned: ownedShare(run, s, s.i),
      cost: m.home,
      share: housing <= 0 ? 0 : m.income <= 0 ? MAX_SHARE : Math.min(MAX_SHARE, (100 * housing) / m.income),
    },
    money: { income: m.income, home: m.home, energy: m.energy, living: m.living, left: m.left, savings: s.savings, oneOff: s.oneOff + s.dealFees, ...parts(m) },
    free,
    ...(s.status === 'out' ? { freeAsIfWorking: gainedHours(run, s, s.i) } : {}),
    health: { ill: s.ill },
    levels: levels(run, s, costs),
  };
}
