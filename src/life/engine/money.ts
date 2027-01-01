/*
 * What comes in, what goes out, the home and the loan: a month, in 2026 euros.
 *
 * Life abroad is one average for western Europe: a typical pay there, and basic costs, energy and rent as so many times those here in
 * 2026. The futures say nothing about life there. Pay grows by its own number (`act.abroad.payGrowth`), after inflation; costs, energy
 * and rent stay as they are in 2026, because no number says how they move. Losing and finding work there follow the city, for the
 * same reason.
 */
import type { LevelOf } from '../factors';
import { FIRST_YEAR } from '../../data/years';
import { cityRent, homeSize, usualPrice, usualRent } from '../homes';
import { quantile } from '../luck';
import type { LifeNumberId, PlaceId } from '../numbers';
import type { Bills, Flow, SavePlan } from '../types';
import { FOUR_DAYS, LAST, PARENTS, byGender, childrenAtHome, helped, homeWasParents, ownAbroad, studiesAway, yearOf, type Grown, type Kid, type Run, type State, type Which } from './state';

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

/** Which number says what a child under 19 costs at this age. */
export const childCostId = (age: number) => (age < 6 ? 'cost.child0to5' : age < 15 ? 'cost.child6to14' : 'cost.child15to18') satisfies LifeNumberId;

/** What living on a budget, or abroad, makes of the usual basic costs. */
const lessBy = (run: Run, s: State) => (s.budget ? Math.max(0, 1 - Math.abs(run.own('act.save.cut')) / 100) : 1) * (s.abroad ? run.n('act.abroad.living', 1) : 1);

/** What a child under 19 who lives with the reader costs a month at this age. */
export const kidCost = (run: Run, s: State, age: number) => run.n('cost.adult') * share(run, childCostId(age)) * lessBy(run, s);

/**
 * What a grown child who lives with the reader adds, as a share of the first adult's costs: without work and studies, that of a second
 * adult. Below zero for one who works and pays in more than they cost.
 */
const grownShare = (run: Run, g: Grown) => (g.does === 'working' ? g.adds : share(run, g.does === 'student' ? 'grown.studyCost' : 'cost.secondAdult'));
/** The same a month. Living on less, or abroad, changes what children cost, not the money that those who work pay in. */
function grownCost(run: Run, s: State, g: Grown): number {
  const by = grownShare(run, g);
  return run.n('cost.adult') * by * (by >= 0 ? lessBy(run, s) : 1);
}

/** What a baby of their child adds while the two live with the reader: as much as a child of their own at that age. */
const babyCost = (run: Run, s: State, k: Kid | Grown) => (babyHere(s, k) ? kidCost(run, s, s.i - k.baby!.born) : 0);
/** They have a baby, and both live with the reader. */
export const babyHere = (s: State, k: Kid | Grown): boolean => k.baby?.home === true && ('lives' in k ? k.lives === 'withYou' : s.kids.includes(k));
const smallBaby = (s: State) => (k: Kid | Grown) => babyHere(s, k) && s.i - k.baby!.born < 7;

/** What a child who studies in a home of their own costs. */
const studyAway = (run: Run) => run.n('cost.adult') * share(run, 'grown.studyCostAway');

/** Children for whom the reader pays maintenance now. */
const owedNow = (s: State) => (s.away.length + s.grown.length > 0 ? s.away.filter((k) => k.owed).length + s.grown.filter((g) => g.owed && !ownAbroad(g)).length : 0);

/** What the household pays for this child in the month `m`: their part of `m.children`, `m.study` and the maintenance paid, which is the same for each. */
export function childCost(run: Run, s: State, m: Money, child: Kid | Grown): number {
  const grown = 'lives' in child ? child : undefined;
  const home = grown ? (grown.lives === 'withYou' ? grownCost(run, s, grown) : 0) : s.kids.includes(child) ? kidCost(run, s, child.age) : 0;
  const owed = child.owed && !(grown && ownAbroad(grown)) ? (m.living - m.basics - m.study - m.help) / owedNow(s) : 0;
  return home + babyCost(run, s, child) + owed + (grown && studiesAway(grown) ? studyAway(run) : 0);
}

export const careHoursId = (works: boolean) => (works ? 'act.care.hoursJob' : 'act.care.hoursNoJob');
/**
 * Hours a week that helping their parents takes from this person, the only place where they are drawn. The survey asked people for their
 * hours of care for everyone together, so one parent or two take the same. Their place among other people stays the same when a job
 * begins or ends.
 */
export const careHours = (run: Run, works: boolean) => quantile(run.ctx.numbers[careHoursId(works)], run.once('careHours'));

/** What daily help for this parent costs a month: mostly wages, so it follows average pay in the city, for whoever pays from abroad too. */
export const careCost = (run: Run, s: State, who: Which) => quantile(run.ctx.numbers['act.payCare.cost'], run.once(`${who}HelpCost`)) * s.level;
/** The energy bill before the flat was insulated. */
const energyBefore = (run: Run, s: State, i: number) => run.n('cost.energy') * (s.abroad ? run.n('act.abroad.living', 1) : run.w.energyIndex[i] / run.w.energyIndex[0]);
/** What insulating the flat left of it, as a share. */
const insulated = (run: Run, s: State) => (s.insulated && !s.abroad ? Math.max(0, 1 + run.own('act.insulate.energy') / 100) : 1);

/** With their parents, one amount for each adult covers the home, the energy and all basic costs. */
const livesWithParents = (run: Run, s: State) => s.tenure === 'parents' && !homeWasParents(run, s);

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

  const withParents = livesWithParents(run, s);
  const energy = withParents ? 0 : energyBefore(run, s, i) * insulated(run, s);
  const adults = withParents ? run.n('cost.withParents') * (s.partner ? 2 : 1) : run.n('cost.adult') * (1 + (s.partner ? share(run, 'cost.secondAdult') : 0));
  const less = lessBy(run, s);
  let [children, study] = [0, 0];
  for (const k of s.kids) children += kidCost(run, s, k.age) + babyCost(run, s, k);
  for (const g of s.grown) {
    if (g.lives === 'withYou') children += grownCost(run, s, g) + babyCost(run, s, g);
    else if (studiesAway(g)) study += studyAway(run);
  }
  const basics = adults * less + children;
  const help = helpPaid(run, s);
  const living = basics + supportShare(run, owedNow(s)) * own + study + help;
  // Parents must support a child who studies (Civil Code, article 499): what a student who lives with them is short of, they pay. The bill
  // for a parent's daily help is no cost of the student's own living, so it stays with whoever chose to pay it, and neither are the costs
  // of a partner who lives there too.
  const student = s.status === 'student' && withParents;
  const partners = s.partner ? run.n('cost.withParents') * less : 0;
  const maintenance = supportIn(run, s);
  const support = Math.max(maintenance, student ? home + energy + living - help - partners - own - side : 0);
  const income = Math.max(0, own + partner + side + support + letting);
  return { own, partner, side, support, maintenance, letting, income, home, energy, living, basics, children, study, help, left: income - home - energy - living };
}

const BASIC_BILLS = ['food', 'home', 'services', 'clothes', 'health', 'culture', 'building'] as const;

/**
 * What the adults' own basic costs and the energy of the month `m` are for. The shares are those of Bucharest; none was found for life
 * abroad, so they stand in there. Insulation takes from the heating; where it saves more than the heating takes, the rest comes off
 * electricity and gas alike. With their parents one amount covers everything, and nothing says what it is for.
 */
export function billsOf(run: Run, s: State, i: number, m: Money): Bills | undefined {
  if (livesWithParents(run, s)) return undefined;
  const own = m.basics - m.children;
  const before = energyBefore(run, s, i);
  const heating = before * share(run, 'bill.heating') - (before - m.energy);
  const others = share(run, 'bill.electricity') + share(run, 'bill.gas');
  const rest = heating >= 0 ? before : others > 0 ? m.energy / others : 0;
  const bills = { heating: Math.max(0, heating), electricity: rest * share(run, 'bill.electricity'), gas: rest * share(run, 'bill.gas') } as Bills;
  for (const id of BASIC_BILLS) bills[id] = own * share(run, `bill.${id}`);
  return bills;
}

/** Real yearly return or interest from a nominal yearly rate in %. */
const real = (run: Run, rate: number) => (1 + rate / 100) / (1 + share(run, 'cost.inflation')) - 1;

/**
 * Savings after a year in which `surplus` was left (or missing) after basic costs, and `oneOff` was paid.
 * - One-off costs come out of what is left that year, then out of savings.
 * - Debt is paid back first, with up to `loan.maxShare` of the year's income.
 * - Only a part of the rest is really saved (`savedPart`); people spend the remainder.
 * - A shortfall comes out of savings in full. When they are gone, people live on less, down to `cost.leastShare` of basic costs
 *   (`cut` is the most this saves in a year); only what is still missing is borrowed, up to `loan.debtLimit` months
 *   of income. Past it, they go without.
 * - Whoever said that family or friends could help gets what savings do not cover from them first, up to `support.given` a year, their own
 *   draw for life. Who said no, or did not say, gets nothing.
 * `income`: below zero when a side business costs money and nothing else comes in. Nobody lends on that, and it is no saving either.
 * `short`: how much less than basic costs they lived on this year.
 * The other parts say where the money came from and went: surplus + fromSavings + fromFamily + borrowed + short = oneOff + paidBack +
 * interest + saved + extras. What savings earn and what a debt costs in interest is in none of them, because it is not money of the month,
 * but for one case: at the limit nobody lends the interest any more, so it is paid, and the debt stands still (`interest`).
 */
export function savingsAfter(run: Run, savings: number, surplus: number, oneOff: number, cut: number, yearIncome: number, plan: SavePlan = 'usual'): YearMoney {
  const income = Math.max(0, yearIncome);
  const start = savings * (1 + (savings >= 0 ? share(run, 'savings.realReturn') : real(run, run.n('loan.debtRate'))));
  const net = surplus - oneOff;
  const floor = Math.min(savings, 0 - (income / 12) * run.n('loan.debtLimit'));
  const none = { short: 0, paidBack: 0, interest: 0, saved: 0, extras: 0, fromSavings: 0, fromFamily: 0, borrowed: 0 };
  if (net >= 0) {
    const back = Math.min(Math.max(0, -start), net, income * share(run, 'loan.maxShare'));
    const saved = (net - back) * reallySaved(run, plan);
    const after = start + back + saved;
    // Past the limit even with what they paid: all of it went into interest, and none of the debt is paid back.
    const stands = start < 0 && after < floor;
    return { ...none, savings: stands ? floor : after, paidBack: stands ? 0 : back, interest: stands ? back : 0, saved, extras: net - back - saved };
  }
  const gap = Math.max(0, -net - Math.max(0, start));
  const fromFamily = gap > 0 && run.c.start?.help ? familyGives(run, gap) : 0;
  const missing = gap - fromFamily;
  const spared = Math.min(missing, cut);
  const borrowed = missing - spared;
  const after = gap > 0 ? Math.min(0, start) - borrowed : start + net;
  const over = Math.max(0, floor - after);
  // Interest that nobody lends them any more is paid out of what they live on.
  const lent = borrowed - over;
  return { ...none, savings: over > 0 ? floor : after, short: spared + over, interest: Math.max(0, -lent), fromSavings: Math.max(0, -net - gap), fromFamily, borrowed: Math.max(0, lent) };
}
export type YearMoney = Required<Pick<Flow, 'paidBack' | 'interest' | 'saved' | 'extras' | 'fromSavings' | 'fromFamily' | 'borrowed'>> & { savings: number; short: number };

/** What family and friends give in a year for a gap. The most they give has shown itself only once the gap was at least as large. */
function familyGives(run: Run, gap: number): number {
  const most = Math.max(0, run.hidden('support.given'));
  return gap < most ? gap : run.own('support.given');
}

/**
 * The part really saved of what is left, in %. `usual`: what this person saves without a plan. `kept`: how much of a plan they keep. Both
 * in %. Planning to save no more than usual is always kept. Of a larger plan only a part is, and nobody saves less than usual because
 * they planned more: our assumption, as saving rose in all the studies behind `plan.kept`.
 */
export function planSaves(plan: SavePlan, usual: number, kept: number): number {
  const u = Math.max(0, Math.min(100, usual));
  if (plan === 'usual') return u;
  return plan <= u ? plan : Math.max(u, (plan * Math.max(0, Math.min(100, kept))) / 100);
}

/** The numbers behind the part that is saved. A plan to save nothing needs none. */
export const savedIds = (plan: SavePlan) => (plan === 'usual' ? (['cost.savedShare'] as const) : plan > 0 ? (['cost.savedShare', 'plan.kept'] as const) : []);
/** Under this name `Run.seen` holds what a plan came to in this life, in %, once a year has shown it. */
const shownAs = (plan: SavePlan) => `savedUnder${plan}`;

/** Of what is left after a debt, the part this life really saves, 0 to 1. */
function reallySaved(run: Run, plan: SavePlan): number {
  if (plan === 'usual') return planSaves(plan, run.own('cost.savedShare'), 0) / 100;
  if (plan === 0) return 0;
  let saved = run.seen.get(shownAs(plan));
  if (saved === undefined) {
    const usual = run.hidden('cost.savedShare');
    saved = planSaves(plan, usual, run.hidden('plan.kept'));
    run.seen.set(shownAs(plan), saved);
    // Only the one of the two that decided has shown itself. A plan kept in full shows neither: it says no more than that they can save this much.
    if (saved > usual) run.own('plan.kept');
    else if (plan > usual) run.own('cost.savedShare');
  }
  return saved / 100;
}

/** What this person saves without a plan, in %: only once a year has shown it. */
export const usualShown = (run: Run): number | undefined => (run.seen.has('cost.savedShare') ? planSaves('usual', run.own('cost.savedShare'), 0) : undefined);

/**
 * The part of what is left that is saved, in %: this life's own once a year has shown it, and with the numbers in the middle until then.
 * How much they keep of a plan is never told from another plan: whoever changes plans would else know beforehand what the new one brings.
 */
export function savedPart(run: Run, plan: SavePlan): { share: number; known: boolean } {
  const usual = usualShown(run);
  const lived = plan === 'usual' ? usual : run.seen.get(shownAs(plan));
  if (lived !== undefined) return { share: lived, known: true };
  return { share: planSaves(plan, usual ?? run.n('cost.savedShare'), run.n('plan.kept')), known: plan !== 'usual' && (plan === 0 || plan <= (usual ?? -1)) };
}

/** What a month like this one pays back of a debt, before anything is saved (as in `savingsAfter`). */
export const paidBack = (run: Run, savings: number, left: number, income: number): number =>
  Math.min(Math.max(0, -savings / 12), Math.max(0, left), Math.max(0, income) * share(run, 'loan.maxShare'));

/** Monthly payment that pays back `amount` in `years`. */
export function paymentFor(run: Run, amount: number, years: number, rate: 'loan.rate' | 'loan.debtRate' = 'loan.rate'): number {
  const r = run.n(rate) / 1200;
  const months = years * 12;
  return r > 0 ? (amount * r) / (1 - (1 + r) ** -months) : amount / months;
}

/** Rule: a debt besides a home loan counts as one that can be paid back when it is gone within five years, as long as consumer loans usually run at most. */
export const DEBT_YEARS = 5;
/** They owe more than the money left each month would pay back in that time, interest included: debts they struggle with. */
const struggles = (run: Run, s: State) => Math.max(0, moneyOf(run, s, s.i).left) < paymentFor(run, -s.savings, DEBT_YEARS, 'loan.debtRate');

/**
 * What the life itself shows of them, for the chances of the coming year: whether they have debts they struggle with, and whether one of
 * the couple is out of work, which says nothing of two people who both stopped working for good. After the
 * first year owing nothing is known as well: debts that only counted where they are would lift the average of everybody. Someone who left work to help a parent,
 * or whom an illness stopped, is not looking for any.
 */
export function learn(run: Run, s: State): void {
  const debts = s.savings < -5 ? (struggles(run, s) ? 'yes' : 'no') : s.debts || s.i > 0 ? 'no' : undefined;
  if (debts !== s.debts) Object.assign(s, { debts, debtsFrom: s.i === 0 ? 'you' : 'life' });
  const looks = s.status === 'out' && !s.stopped && !s.leftForCare;
  const works = s.status === 'working' || (!s.partnerRetired && !s.partnerStopped && s.partnerPay > 0);
  s.jobless = !s.partner ? undefined : s.partnerOut || looks || (works ? false : undefined);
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
  const care = byGender(g, n('child.hoursWoman'), n('child.hoursMan'));
  if (s.kids.some((k) => k.age < 7)) busy += care;
  // Our assumption: the care of a grandchild is shared, half and half, with its young parent.
  else if (s.kids.some(smallBaby(s)) || s.grown.some(smallBaby(s))) busy += care / 2;
  else if (s.kids.length > 0) {
    if (s.kids.some((k) => k.age < 18)) busy += care * share(run, 'child.olderShare');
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

/**
 * Whether little was left for more than the basics in the year that has just been paid: for each adult of the couple and month under
 * `spare.line`. It is the money that the year calls extras, after what was paid back and saved, so little is left of a small income and
 * of a large plan for saving alike. Not known before the first year is paid.
 */
export const spareOf = (run: Run, s: State): LevelOf<'spare'> | undefined =>
  s.extras === null ? undefined : s.extras / 12 / (s.partner ? 2 : 1) < run.n('spare.line') ? 'little' : 'enough';
