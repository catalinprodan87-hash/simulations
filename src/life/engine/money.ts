/*
 * What comes in, what goes out, the home and the loan: a month, in 2026 euros.
 *
 * Life abroad is Bucharest times one average for western Europe (pay, basic costs, rent). The gaps stay as they are today, so
 * what changes in the city changes there in the same proportion; only the conflict near Romania does not count there.
 */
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
  /** Basic living costs: `living` without what is paid for children living elsewhere. */
  basics: number;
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
  // With their parents, someone is not the first adult of the household but shares its costs, as a second adult does.
  const first = s.tenure === 'parents' && !abroad ? share(run, 'cost.secondAdult') : 1;
  const people = first + (s.partner ? share(run, 'cost.secondAdult') : 0) + s.kids.length * share(run, 'cost.child');
  const basics = run.n('cost.adult') * people * (s.budget ? Math.max(0, 1 - Math.abs(run.own('act.save.cut')) / 100) : 1) * prices;
  const living = basics + supportShare(run, s.away.length) * own;
  // Parents must support a child who studies (Civil Code, article 499): what a student who lives with them is short of, they pay.
  const student = s.status === 'student' && s.tenure === 'parents' && !s.partner;
  const support = Math.max(supportIn(run, s), student ? home + energy + living - own - side : 0);
  const income = Math.max(0, own + partner + side + support);
  return { own, partner, side, support, income, home, energy, living, basics, left: income - home - energy - living };
}

/** Real yearly return or interest from a nominal yearly rate in %. */
const real = (run: Run, rate: number) => (1 + rate / 100) / (1 + share(run, 'cost.inflation')) - 1;

/**
 * Savings after a year in which `surplus` was left (or missing) after basic costs, and `oneOff` was paid.
 * - One-off costs come out of what is left that year, then out of savings.
 * - Debt is paid back first, with up to `loan.maxShare` of the year's income.
 * - Only `cost.savedShare` of the rest is really saved; people spend the remainder.
 * - A shortfall comes out of savings in full. When they are gone, people live on less, down to `cost.leastShare` of basic costs
 *   (`cut` is the most this saves in a year); only what is still missing is borrowed, up to `loan.debtLimit` months
 *   of income. Past it, they go without.
 * `short`: how much less than basic costs they lived on this year.
 */
export function savingsAfter(run: Run, savings: number, surplus: number, oneOff: number, cut: number, income: number): { savings: number; short: number } {
  const start = savings * (1 + (savings >= 0 ? share(run, 'savings.realReturn') : real(run, run.n('loan.debtRate'))));
  const net = surplus - oneOff;
  const floor = Math.min(savings, 0 - (income / 12) * run.n('loan.debtLimit'));
  if (net >= 0) {
    const back = Math.min(Math.max(0, -start), net, income * share(run, 'loan.maxShare'));
    return { savings: Math.max(start < 0 ? floor : 0, start + back + (net - back) * Math.min(1, run.own('cost.savedShare') / 100)), short: 0 };
  }
  const missing = Math.max(0, -net - Math.max(0, start));
  const spared = Math.min(missing, cut);
  const borrowed = missing - spared;
  const after = missing > 0 ? Math.min(0, start) - borrowed : start + net;
  return after < floor ? { savings: floor, short: spared + floor - after } : { savings: after, short: spared };
}

/** Monthly payment that pays back `amount` in `years`. */
export function paymentFor(run: Run, amount: number, years: number): number {
  const r = run.n('loan.rate') / 1200;
  const months = years * 12;
  return r > 0 ? (amount * r) / (1 - (1 + r) ** -months) : amount / months;
}

/**
 * The loan of someone who has one today: a usual loan (price less the deposit, full term) taken as long ago as it takes to owe no
 * more than `loan.leftToday` of the price, and to be paid back by `loan.maxAge` (at least one year is left). It has been paid the
 * way every loan is paid here, so inflation has made the payment smaller than that of a new one.
 */
export function loanToday(run: Run, price: number, age: number): { balance: number; payment: number } {
  const years = Math.round(run.n('loan.years'));
  const amount = price * (1 - share(run, 'loan.deposit'));
  const loan = { balance: amount, payment: paymentFor(run, amount, years) };
  const target = price * share(run, 'loan.leftToday');
  for (let left = years; left > 1 && (loan.balance > target || left > run.n('loan.maxAge') - age); left--) Object.assign(loan, loanAfterYear(run, loan));
  return loan;
}

/** A loan after one year of payments. The payment is fixed in lei, so inflation makes both it and the debt smaller in 2026 euros. */
function loanAfterYear(run: Run, { balance, payment }: { balance: number; payment: number }) {
  const r = run.n('loan.rate') / 1200;
  const inflation = 1 + share(run, 'cost.inflation');
  const grown = (1 + r) ** 12;
  const paid = r > 0 ? (payment * (grown - 1)) / r : payment * 12;
  return { balance: (balance * grown - paid) / inflation, payment: payment / inflation };
}

export function payLoan(run: Run, s: State): void {
  Object.assign(s, loanAfterYear(run, s));
  if (s.balance < s.payment / 2) {
    s.balance = 0;
    s.payment = 0;
    s.tenure = 'own';
  }
}

/** Free hours a week already used by a club or sport they keep up. */
export const usedFree = (run: Run, s: State) => (s.club ? run.n('act.club.hours') : 0) + (s.sport ? run.n('act.sport.hours') : 0);

/**
 * Free hours a week: what is left after sleep, work or studies, travel, housework, children, a course and a side business.
 * A club, sport, a hobby and evenings with family are a use of free time, as in time-use surveys: they do not make it less.
 */
export function freeHours(run: Run, s: State, i: number, asIfWorking = false): number {
  const { n } = run;
  const g = run.c.gender;
  let busy = n('time.personal') + byGender(g, n('time.houseworkWoman'), n('time.houseworkMan')) + s.onceHours;
  // Full-time studies are counted as a full-time week.
  if (s.status === 'working' || s.status === 'student' || asIfWorking) {
    const days = 5 * (s.fourDay ? FOUR_DAYS : 1);
    const travelDays = Math.max(0, days - (s.remote ? n('act.remote.days') : 0));
    busy += n('time.work') * (s.fourDay ? FOUR_DAYS : 1) + (s.status === 'working' ? s.extraHours : 0);
    busy += (travelDays * 2 * run.w.commuteMinutes[i]) / 60;
  }
  if (s.side) busy += n('act.side.hours');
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

/**
 * Free hours that count for closeness to friends. The studies behind that number are about retirement and shorter work, so the
 * hours that come from being out of work, or from an illness that ended work, are left out: a full-time week is counted instead.
 */
export const socialHours = (run: Run, s: State, i: number) => freeHours(run, s, i, s.status === 'out' || s.stopped);

export const next = (i: number) => Math.min(LAST, i + 1);
