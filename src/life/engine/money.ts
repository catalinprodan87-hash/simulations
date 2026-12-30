/*
 * What comes in, what goes out, the home and the loan: a month, in 2026 euros.
 *
 * Life abroad is one average for western Europe: a typical pay there, and basic costs, energy and rent as so many times those here in
 * 2026. The futures say nothing about life there. Pay grows by its own number (`act.abroad.payGrowth`), after inflation; costs, energy
 * and rent stay as they are in 2026, because no number says how they move. Losing and finding work there follow the city, for the
 * same reason.
 */
import { FIRST_YEAR } from '../../data/years';
import { cityRent, homeSize, usualPrice, usualRent } from '../homes';
import { quantile } from '../luck';
import type { PlaceId } from '../numbers';
import { FOUR_DAYS, LAST, PARENTS, byGender, childrenAtHome, helped, homeWasParents, ownAbroad, studiesAway, yearOf, type Kid, type Run, type State, type Which } from './state';

export type Money = {
  own: number;
  partner: number;
  side: number;
  support: number;
  /** The part of `support` that other parents pay for children here; the rest is what parents give a student. */
  maintenance: number;
  /** What the flat here brings in while they live abroad. */
  letting: number;
  income: number;
  home: number;
  energy: number;
  living: number;
  /** Basic living costs, below zero when grown children pay in more than all of them: `living` without what is paid for children living elsewhere, by maintenance or while they study, and for a parent's daily help. */
  basics: number;
  /** The part of `basics` that the children at home add; below zero when what grown ones pay in is more. */
  children: number;
  /** What is paid for children who study and have a home of their own. */
  study: number;
  /** What is paid for a parent's daily help. */
  help: number;
  left: number;
};

const share = (run: Run, id: Parameters<Run['n']>[0]) => run.n(id) / 100;

/** Share of net pay a parent living apart pays for n children. */
const supportShare = (run: Run, n: number) =>
  n <= 0 ? 0 : share(run, n === 1 ? 'separation.oneChild' : n === 2 ? 'separation.twoChildren' : 'separation.threeChildren');

/** Pay of a full-time job in Bucharest, never below the minimum wage, which grows with average pay. */
export const fullPay = (run: Run, s: State) => Math.max(s.pay, run.n('pay.minimum') * s.level * s.least);
const partnerFullPay = (run: Run, s: State) => (s.partnerPay > 0 ? Math.max(s.partnerPay, run.n('pay.minimum') * s.level * s.partnerLeast) : 0);

/**
 * Pay abroad: the typical one, moved by part of how far `pay` is from the median in Romania, and by this person's own difference (%).
 * The typical pay is that of Romanians from the whole country, so own pay is compared with the whole country too. The median grows
 * from 2026 as average pay does here (`level`), or everyone would look better paid each year.
 */
const payThere = (run: Run, s: State, pay: number, own: number) =>
  run.n('act.abroad.typicalPay') * s.levelAbroad * (pay / (run.n('pay.countryAverage') * s.level)) ** share(run, 'act.abroad.payPass') * Math.max(0, 1 + own / 100);

/** Net pay of the job: a four-day week and life abroad included. */
export const jobPay = (run: Run, s: State) =>
  (s.abroad ? payThere(run, s, fullPay(run, s), run.own('act.abroad.paySpread')) : fullPay(run, s)) * (s.fourDay ? FOUR_DAYS : 1);

/** Unemployment benefit a month, never more than the pay before. Abroad it is higher in the same proportion as pay. */
export const benefitFor = (run: Run, s: State, before: number) =>
  Math.min(before, run.n('pay.benefit') * (s.abroad ? run.n('act.abroad.typicalPay') / run.n('pay.countryAverage') : 1));

/**
 * The pension from Romania after work: the usual share of the last pay here, less the years of the career that were worked abroad.
 * Nobody is asked about the years before 2026: they are taken as worked here, so that everyone comes to the years behind the average
 * pension (`pay.pensionYears`). Whoever never works abroad keeps all of it; years without work take nothing away, here or there.
 */
export const pensionFor = (run: Run, s: State) => fullPay(run, s) * (s.fourDay ? FOUR_DAYS : 1) * share(run, 'pay.pensionShare') * careerHere(run, s.yearsThere);
export const partnerPensionFor = (run: Run, s: State) => partnerFullPay(run, s) * share(run, 'pay.pensionShare') * careerHere(run, s.partnerYearsThere);
const careerHere = (run: Run, there: number) => Math.max(0, 1 - there / Math.max(1, run.n('pay.pensionYears')));

/**
 * `part` of a year worked for `pay` a month. Abroad it earns a pension from that country, however short the time, paid from retirement
 * age on wherever they live then. It keeps up with prices, so it stays the same in 2026 euros, also in years when Romanian
 * pensions are not raised.
 */
export function worked(run: Run, s: State, partner: boolean, pay: number, part: number) {
  if (!s.abroad) return;
  const pension = pay * part * share(run, 'pay.pensionYearAbroad');
  if (partner) {
    s.partnerYearsThere += part;
    s.partnerPensionThere += pension;
  } else {
    s.yearsThere += part;
    s.pensionThere += pension;
  }
}

/** What the reader gets a month from work, benefit, studies or pension. */
export function ownIncome(run: Run, s: State): number {
  if (s.status === 'working') return jobPay(run, s);
  if (s.status === 'out' && !s.stopped) return s.monthsOut < run.n('pay.benefitMonths') ? s.benefit : 0;
  // The part from abroad starts at retirement age, also for someone whom an illness stopped earlier.
  return s.status === 'retired' ? s.pay + s.pensionThere : s.pay;
}

export function partnerIncome(run: Run, s: State): number {
  if (!s.partner) return 0;
  if (s.partnerRetired) return s.partnerPay + s.partnerPensionThere;
  if (s.partnerStopped) return s.partnerPay;
  if (s.partnerOut) return s.partnerMonthsOut < run.n('pay.benefitMonths') ? s.partnerBenefit : 0;
  const pay = partnerFullPay(run, s);
  return s.abroad && pay > 0 ? payThere(run, s, pay, quantile(run.ctx.numbers['act.abroad.paySpread'], run.once(`partner${s.partnerN}AbroadPay`))) : pay;
}

/** What the other parents pay towards children who live here. */
function supportIn(run: Run, s: State): number {
  let sum = 0;
  const paid: readonly Kid[] = s.grown.length > 0 ? [...s.kids, ...s.grown.filter((g) => !ownAbroad(g))] : s.kids;
  for (const kid of paid) {
    if (kid.ex <= 0) continue;
    const together = paid.filter((k) => k.ex === kid.ex).length;
    sum += (supportShare(run, together) * kid.ex) / together;
  }
  return sum;
}

/** Their rent here: the one they told us, which moves with the city's rents, or the usual one. */
export const rentIn = (run: Run, s: State, i: number) =>
  (s.ownRent === null ? usualRent(run.ctx, s.place, yearOf(i), childrenAtHome(s) > 0) : (s.ownRent * run.w.rent[i]) / run.w.rent[0]) * (s.cheaper ? 1 + share(run, 'act.smaller.rent') : 1);

/** Price of a home of this size in a neighbourhood in year i. */
export const priceIn = (run: Run, place: PlaceId, size: number, i: number) => usualPrice(run.ctx, place, yearOf(i), size);

export const familySize = (run: Run, s: State) => homeSize(run.ctx, childrenAtHome(s) > 0);

export const owns = (s: State) => s.tenure === 'own' || s.tenure === 'loan';

/** Share of the home that is theirs, 0 to 100. */
export const ownedShare = (run: Run, s: State, i: number) =>
  s.tenure === 'own' ? 100 : s.tenure === 'loan' ? Math.max(0, Math.min(100, 100 * (1 - s.balance / Math.max(1, priceIn(run, s.place, s.size, i))))) : 0;

/**
 * What grown children who live with the reader cost, as a share of the first adult's costs: without work and studies, that of a second
 * adult. `paidIn`: what those who work pay in beyond what they cost.
 */
function grownShare(run: Run, s: State): { costs: number; paidIn: number } {
  let [costs, paidIn] = [0, 0];
  for (const g of s.grown) {
    if (g.lives !== 'withYou') continue;
    const by = g.does === 'working' ? g.adds : share(run, g.does === 'student' ? 'grown.studyCost' : 'cost.secondAdult');
    if (by >= 0) costs += by;
    else paidIn -= by;
  }
  return { costs, paidIn };
}

/** What children who study in a home of their own cost. */
const studyAway = (run: Run, s: State) => s.grown.reduce((sum, g) => sum + (studiesAway(g) ? run.n('cost.adult') * share(run, 'grown.studyCostAway') : 0), 0);

export const careHoursId = (works: boolean) => (works ? 'act.care.hoursJob' : 'act.care.hoursNoJob');
/**
 * Hours a week that helping their parents takes from this person, the only place where they are drawn. The survey asked people for their
 * hours of care for everyone together, so one parent or two take the same. Their place among other people stays the same when a job
 * begins or ends.
 */
export const careHours = (run: Run, works: boolean) => quantile(run.ctx.numbers[careHoursId(works)], run.once('careHours'));

/** What daily help for this parent costs a month: mostly wages, so it follows average pay in the city, for whoever pays from abroad too. */
export const careCost = (run: Run, s: State, who: Which) => quantile(run.ctx.numbers['act.payCare.cost'], run.once(`${who}HelpCost`)) * s.level;
const helpPaid = (run: Run, s: State) => PARENTS.reduce((sum, who) => sum + (s.parents[who]?.needs && s.parents[who].given === 'paid' ? careCost(run, s, who) : 0), 0);

export function moneyOf(run: Run, s: State, i: number): Money {
  const abroad = s.abroad;
  const own = ownIncome(run, s);
  const partner = partnerIncome(run, s);
  const side = s.side ? run.own('act.side.income') : 0;

  // Abroad they rent; a flat they own in Bucharest stays theirs, still costs what it costs, and brings in part of a usual rent.
  // The home that was their parents' costs what a home of one's own costs to run.
  const wasParents = homeWasParents(run, s);
  const flat = owns(s) ? s.payment + run.n('cost.ownHome') : wasParents ? run.n('cost.ownHome') : 0;
  const home = flat + (abroad ? cityRent(run.ctx, FIRST_YEAR, childrenAtHome(s) > 0) * run.n('act.abroad.rent', 1) : s.tenure === 'rent' ? rentIn(run, s, i) : 0);
  const letting = abroad && owns(s) ? usualRent(run.ctx, s.place, yearOf(i), s.size > 1) * share(run, 'act.abroad.letFlat') : 0;

  const prices = abroad ? run.n('act.abroad.living', 1) : 1;
  // With their parents, one amount for each adult covers the home, the energy and all basic costs.
  const withParents = s.tenure === 'parents' && !wasParents;
  const energy = withParents
    ? 0
    : run.n('cost.energy') * (abroad ? 1 : run.w.energyIndex[i] / run.w.energyIndex[0]) * (s.insulated && !abroad ? Math.max(0, 1 + run.own('act.insulate.energy') / 100) : 1) * prices;
  const adults = withParents ? run.n('cost.withParents') * (s.partner ? 2 : 1) : run.n('cost.adult') * (1 + (s.partner ? share(run, 'cost.secondAdult') : 0));
  const grown = s.grown.length > 0 ? grownShare(run, s) : { costs: 0, paidIn: 0 };
  const children = run.n('cost.adult') * (s.kids.length * share(run, 'cost.child') + grown.costs);
  const saved = (s.budget ? Math.max(0, 1 - Math.abs(run.own('act.save.cut')) / 100) : 1) * prices;
  // Living on less, or abroad, changes what children cost, not the money that those who work pay in.
  const paidIn = run.n('cost.adult') * grown.paidIn;
  const basics = (adults + children) * saved - paidIn;
  const help = helpPaid(run, s);
  const study = s.grown.length > 0 ? studyAway(run, s) : 0;
  const owed = s.away.length + s.grown.length > 0 ? s.away.filter((k) => k.owed).length + s.grown.filter((g) => g.owed && !ownAbroad(g)).length : 0;
  const living = basics + supportShare(run, owed) * own + study + help;
  // Parents must support a child who studies (Civil Code, article 499): what a student who lives with them is short of, they pay. The bill
  // for a parent's daily help is no cost of the student's own living, so it stays with whoever chose to pay it, and neither are the costs
  // of a partner who lives there too.
  const student = s.status === 'student' && withParents;
  const partners = s.partner ? run.n('cost.withParents') * saved : 0;
  const maintenance = supportIn(run, s);
  const support = Math.max(maintenance, student ? home + energy + living - help - partners - own - side : 0);
  const income = Math.max(0, own + partner + side + support + letting);
  return { own, partner, side, support, maintenance, letting, income, home, energy, living, basics, children: children * saved - paidIn, study, help, left: income - home - energy - living };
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
 * `income`: below zero when a side business costs money and nothing else comes in. Nobody lends on that, and it is no saving either.
 * `short`: how much less than basic costs they lived on this year.
 */
export function savingsAfter(run: Run, savings: number, surplus: number, oneOff: number, cut: number, yearIncome: number): { savings: number; short: number } {
  const income = Math.max(0, yearIncome);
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

/** The part of what is left that is saved, in %: this life's own once a year has shown it, and the one in the middle until then. */
export const savedPart = (run: Run): { share: number; known: boolean } => {
  const known = run.seen.has('cost.savedShare');
  return { share: Math.min(100, known ? run.own('cost.savedShare') : run.n('cost.savedShare')), known };
};

/** What a month like this one pays back of a debt, before anything is saved (as in `savingsAfter`). */
export const paidBack = (run: Run, savings: number, left: number, income: number): number =>
  Math.min(Math.max(0, -savings / 12), Math.max(0, left), Math.max(0, income) * share(run, 'loan.maxShare'));

/** Monthly payment that pays back `amount` in `years`. */
export function paymentFor(run: Run, amount: number, years: number): number {
  const r = run.n('loan.rate') / 1200;
  const months = years * 12;
  return r > 0 ? (amount * r) / (1 - (1 + r) ** -months) : amount / months;
}

/**
 * The loan of someone who has one today. What is left is what the payment pays off in the years left (`loan.yearsLeft`, fewer close to
 * `loan.maxAge`), and never more than a bank lends on such a home. Without a payment from the reader it is the one that pays off
 * `loan.leftToday` of the price in `loan.yearsLeft` years.
 */
export function loanToday(run: Run, price: number, age: number, told?: number): { balance: number; payment: number } {
  const years = run.n('loan.yearsLeft');
  const payment = told ? told : paymentFor(run, price * share(run, 'loan.leftToday'), years);
  const left = Math.min(years, Math.max(1, run.n('loan.maxAge') - age));
  return { balance: Math.min(price * (1 - share(run, 'loan.deposit')), payment / paymentFor(run, 1, left)), payment };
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

/** Weekly habits that go on for as long as they are kept up. */
export const HABITS = ['club', 'sport', 'together'] as const;
/** Free hours a week already used by habits. */
export const usedFree = (run: Run, s: State) => (s.together ? run.n('act.together.hours') : 0) + (s.club ? run.n('act.club.hours') : 0) + (s.sport ? run.n('act.sport.hours') : 0);

/**
 * The trip to work each way in minutes: the city's average that year and how the neighbourhood differs from it. No number is known for
 * life abroad, so the city's average stands in there.
 */
const tripIn = (run: Run, s: State, i: number) => Math.max(0, run.w.commuteMinutes[i] + (s.abroad ? 0 : run.n(`commute.${s.place}`)));

/**
 * Free hours a week: what is left after sleep, work or studies, travel, housework, children, a parent's daily help, a course and a side business.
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
    busy += (travelDays * 2 * tripIn(run, s, i)) / 60;
  }
  if (s.side) busy += n('act.side.hours');
  if (helped(s, 'you') > 0) busy += careHours(run, s.status === 'working' || asIfWorking);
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
 * Free hours that count as a gain, for free time and for closeness to friends (the studies behind that number are about retirement and
 * shorter work). Hours that come from being out of work, or from an illness that ended work, are left out: until retirement age a
 * full-time week is counted instead.
 */
export const gainedHours = (run: Run, s: State, i: number) => freeHours(run, s, i, s.status === 'out');

export const next = (i: number) => Math.min(LAST, i + 1);
