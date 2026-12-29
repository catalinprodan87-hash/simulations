/* What comes in, what goes out, the home and the loan: a month, in 2026 euros. */
import { FOUR_DAYS, LAST, byGender, type Run, type State } from './state';

export type Money = {
  own: number;
  partner: number;
  side: number;
  support: number;
  income: number;
  home: number;
  energy: number;
  living: number;
  left: number;
};

const share = (run: Run, id: Parameters<Run['n']>[0]) => run.n(id) / 100;

/** Share of net pay a parent living apart pays for n children. */
const supportShare = (run: Run, n: number) =>
  n <= 0 ? 0 : share(run, n === 1 ? 'separation.oneChild' : n === 2 ? 'separation.twoChildren' : 'separation.threeChildren');

/** Net pay of the job: a four-day week and life abroad included. */
export const jobPay = (run: Run, s: State) => s.pay * (s.fourDay ? FOUR_DAYS : 1) * (s.abroad ? run.own('act.abroad.pay') : 1);

/** What the reader gets a month from work, benefit, studies or pension. */
export function ownIncome(run: Run, s: State): number {
  if (s.status === 'working') return jobPay(run, s);
  if (s.status === 'out' && !s.stopped) return s.monthsOut < run.n('pay.benefitMonths') ? s.benefit : 0;
  return s.pay;
}

export function partnerIncome(run: Run, s: State): number {
  if (!s.partner) return 0;
  const ratio = s.abroad ? run.own('act.abroad.pay') : 1;
  if (s.partnerRetired) return s.partnerPay;
  if (s.partnerOut) return s.partnerMonthsOut < run.n('pay.benefitMonths') ? Math.min(run.n('pay.benefit') * ratio, s.partnerPay * ratio) : 0;
  return s.partnerPay * ratio;
}

/** What the other parents pay towards children who live here. */
function supportIn(run: Run, s: State): number {
  let sum = 0;
  for (const kid of s.kids) {
    if (kid.ex <= 0) continue;
    const together = s.kids.filter((k) => k.ex === kid.ex).length;
    sum += (supportShare(run, together) * kid.ex) / together;
  }
  return sum;
}

/** Rent of a flat in the neighbourhood in year i. */
export const rentIn = (run: Run, s: State, i: number) =>
  run.w.rent[i] * share(run, 'rent.titan') * (s.kids.length > 0 ? 1 + share(run, 'rent.family') : 1) * (s.cheaper ? 1 + share(run, 'act.smaller.rent') : 1);

/** Price of a home of this size in year i. */
export const priceIn = (run: Run, size: number, i: number) =>
  run.n('home.price') * size * Math.max(0, 1 + share(run, 'home.priceFollowsRent') * (run.w.rent[i] / run.w.rent[0] - 1));

export const familySize = (run: Run, s: State) => (s.kids.length > 0 ? 1 + share(run, 'home.family') : 1);

export const owns = (s: State) => s.tenure === 'own' || s.tenure === 'loan';

/** Share of the home that is theirs, 0 to 100. */
export const ownedShare = (run: Run, s: State, i: number) =>
  s.tenure === 'own' ? 100 : s.tenure === 'loan' ? Math.max(0, Math.min(100, 100 * (1 - s.balance / Math.max(1, priceIn(run, s.size, i))))) : 0;

export function moneyOf(run: Run, s: State, i: number): Money {
  const abroad = s.abroad;
  const own = ownIncome(run, s);
  const partner = partnerIncome(run, s);
  const side = s.side ? run.own('act.side.income') : 0;
  const support = supportIn(run, s);
  const income = Math.max(0, own + partner + side + support);

  // Abroad they rent; a flat they own in Bucharest stays theirs, is not let, and still costs what it costs.
  const flat = owns(s) ? s.payment + run.n('cost.ownHome') : 0;
  const rent = abroad
    ? rentIn(run, s, i) * run.n('act.abroad.rent', 1)
    : s.tenure === 'rent'
      ? rentIn(run, s, i)
      : s.tenure === 'parents'
        ? run.n('cost.withParents') * (s.partner ? 2 : 1)
        : 0;
  const home = flat + rent;

  const prices = abroad ? run.n('act.abroad.living', 1) : 1;
  // With their parents, the energy bill is part of what they pay towards the home.
  const energy = s.tenure === 'parents' && !abroad
    ? 0
    : run.n('cost.energy') * (run.w.energyIndex[i] / run.w.energyIndex[0]) * (s.insulated && !abroad ? Math.max(0, 1 + run.own('act.insulate.energy') / 100) : 1) * prices;
  const people = 1 + (s.partner ? share(run, 'cost.secondAdult') : 0) + s.kids.length * share(run, 'cost.child');
  const basics = run.n('cost.adult') * people * (s.budget ? Math.max(0, 1 - Math.abs(run.own('act.save.cut')) / 100) : 1) * prices;
  const living = basics + supportShare(run, s.away.length) * own;
  return { own, partner, side, support, income, home, energy, living, left: income - home - energy - living };
}

/** Real yearly return or interest from a nominal yearly rate in %. */
const real = (run: Run, rate: number) => (1 + rate / 100) / (1 + share(run, 'cost.inflation')) - 1;

/** The most people can owe besides a home loan: what `loan.maxShare` of their income pays back within `loan.debtYears`. */
export const debtLimit = (run: Run, income: number) => share(run, 'loan.maxShare') * income * 12 * run.n('loan.debtYears');

/**
 * Savings after a year in which `surplus` was left (or missing) after basic costs, and `oneOff` was paid.
 * - One-off costs come out of what is left that year, then out of savings.
 * - Only `cost.savedShare` of the rest is really saved or used to pay back debt; people spend the remainder.
 * - A shortfall comes out of savings in full, then is borrowed up to the debt limit; past it, they go without.
 */
export function savingsAfter(run: Run, savings: number, surplus: number, oneOff: number, limit: number): { savings: number; short: boolean } {
  const start = savings * (1 + (savings >= 0 ? share(run, 'savings.realReturn') : real(run, run.n('loan.debtRate'))));
  const net = surplus - oneOff;
  const after = start + (net > 0 ? (net * run.own('cost.savedShare')) / 100 : net);
  const floor = Math.min(savings, 0 - limit);
  return after < 0 && after < floor ? { savings: floor, short: net < 0 } : { savings: after, short: false };
}

/** Monthly payment that pays back `amount` in `years`. */
export function paymentFor(run: Run, amount: number, years: number): number {
  const r = run.n('loan.rate') / 1200;
  const months = years * 12;
  return r > 0 ? (amount * r) / (1 - (1 + r) ** -months) : amount / months;
}

/** What is still owed when `years` of payments are left. */
function owedWith(run: Run, payment: number, years: number): number {
  const r = run.n('loan.rate') / 1200;
  return r > 0 ? (payment * (1 - (1 + r) ** (-years * 12))) / r : payment * years * 12;
}

/**
 * The loan of someone who has one today: the payment of a usual loan (price less the deposit, full term), and as many years left
 * as it takes to owe `loan.leftToday` of the price, but never past `loan.maxAge` (at least one year is left).
 */
export function loanToday(run: Run, price: number, age: number): { balance: number; payment: number } {
  const amount = price * (1 - share(run, 'loan.deposit'));
  const payment = paymentFor(run, amount, run.n('loan.years'));
  const owed = Math.min(amount, price * share(run, 'loan.leftToday'));
  let years = 1;
  while (years < run.n('loan.years') && owedWith(run, payment, years) < owed) years++;
  years = Math.max(1, Math.min(years, Math.round(run.n('loan.maxAge') - age)));
  return { balance: owedWith(run, payment, years), payment };
}

/** One year of payments. The payment is fixed in lei, so inflation makes both it and the debt smaller in 2026 euros. */
export function payLoan(run: Run, s: State): void {
  const r = run.n('loan.rate') / 1200;
  const inflation = 1 + share(run, 'cost.inflation');
  const grown = (1 + r) ** 12;
  const paid = r > 0 ? (s.payment * (grown - 1)) / r : s.payment * 12;
  s.balance = (s.balance * grown - paid) / inflation;
  s.payment /= inflation;
  if (s.balance < s.payment / 2) {
    s.balance = 0;
    s.payment = 0;
    s.tenure = 'own';
  }
}

/** Free hours a week: what is left after sleep, work or studies, travel, housework, children and what they chose to do. */
export function freeHours(run: Run, s: State, i: number): number {
  const { n } = run;
  const g = run.c.gender;
  let busy = n('time.personal') + byGender(g, n('time.houseworkWoman'), n('time.houseworkMan')) + s.onceHours;
  // Full-time studies are counted as a full-time week.
  if (s.status === 'working' || s.status === 'student') {
    const days = 5 * (s.fourDay ? FOUR_DAYS : 1);
    const travelDays = Math.max(0, days - (s.remote ? n('act.remote.days') : 0));
    busy += n('time.work') * (s.fourDay ? FOUR_DAYS : 1) + (s.status === 'working' ? s.extraHours : 0);
    busy += (travelDays * 2 * run.w.commuteMinutes[s.abroad ? 0 : i]) / 60;
  }
  if (s.side) busy += n('act.side.hours');
  if (s.club) busy += n('act.club.hours');
  if (s.sport) busy += n('act.sport.hours');
  if (s.kids.length > 0) {
    const care = byGender(g, n('child.hoursWoman'), n('child.hoursMan'));
    if (s.kids.some((k) => k.age < 7)) busy += care;
    else if (s.kids.some((k) => k.age < 18)) busy += care * share(run, 'child.olderShare');
  }
  return Math.max(0, 168 - busy);
}

/** Ratio of year i to 2026, to the power that makes a 10% rise change something by `pass` %. */
export const passOn = (series: number[], i: number, pass: number) =>
  (series[i] / series[0]) ** (Math.log(Math.max(0.01, 1 + pass / 100)) / Math.log(1.1));

export const next = (i: number) => Math.min(LAST, i + 1);
