/* What someone can choose: when it is possible, what it costs and what comes of it. */
import { quantile } from '../luck';
import { PLACE_NAMES, isMove, placeOf, type ActionId, type LifeNumberId, type MoveId, type PlaceId } from '../numbers';
import { WORK_KINDS, type Ref, type WorkKind } from '../types';
import { about, city, eur, isShort, monthly, numbers, plain, savedWords } from '../words';
import { LAST_BIRTH } from './chances';
import { luckyKind, payLevel } from './growth';
import { careCost, careHours, careHoursId, familySize, freeHours, moneyOf, next, owns, paymentFor, priceIn, rentIn, savedIds, savedPart, usedFree } from './money';
import { canPayFor, giveCare, payForCare, stopCaring, weddingCost, whomToHelp, type WeddingCost } from './people';
import { AGAIN_AFTER, PARENTS, REMOTE_KINDS, billShown, childrenAtHome, helped, homeWasParents, motherAge, type Events, type Run, type State } from './state';

export const KIND_WORDS: Record<WorkKind, string> = {
  office: 'office work',
  tech: 'IT and engineering',
  trades: 'construction and repair',
  transport: 'transport',
  care: 'health and care',
  education: 'education',
  services: 'shops and services',
  public: 'public administration',
};

/** Money an action costs, paid once. A wedding costs what `weddingCost` says. What a move to another neighbourhood costs is worked out by `whyNotMove` and `movePlan`. */
const COSTS: Partial<Record<ActionId, LifeNumberId>> = {
  course: 'act.course.cost', insulate: 'act.insulate.cost', check: 'act.check.cost', side: 'act.side.cost',
  hobby: 'act.hobby.cost', abroad: 'act.abroad.cost', smaller: 'act.smaller.cost', moveOut: 'act.smaller.cost', back: 'act.back.cost',
};
/** Hours a week an action takes. A course and a side business make free time less; the others are a use of it. Helping a parent is not here: see `whyNot`. */
const HOURS: Partial<Record<ActionId, LifeNumberId>> = {
  course: 'act.course.hours', together: 'act.together.hours', club: 'act.club.hours', sport: 'act.sport.hours',
  side: 'act.side.hours', hobby: 'act.hobby.hours',
};
/** Only for the year in which they begin: helping a parent counts from its start (see `freeHours`). */
const lessFree = (id: ActionId) => id === 'course' || id === 'side';
/** What it costs once and the hours a week it takes, for the further changes of a year (chosen.ts); 0 where it takes none. */
export const costOf = (run: Run, id: ActionId): number => (COSTS[id] ? run.n(COSTS[id]) : 0);
export const hoursOf = (run: Run, id: ActionId): number => (HOURS[id] ? run.n(HOURS[id]) : 0);

/** What a title depends on: out of work, living abroad, the neighbourhood of the home, and whom help for a parent is for. */
export type TitleAbout = { out: boolean; abroad: boolean; place: PlaceId; parent: string };
export function titleWords(id: ActionId, { out, abroad, place, parent }: TitleAbout): string {
  if (isMove(id)) return `Move to ${PLACE_NAMES[placeOf(id)]}`;
  switch (id) {
    case 'course': return 'Take an evening course in digital skills';
    case 'switch': return out ? 'Look for work that machines can do less of' : 'Move to work that machines can do less of';
    case 'raise': return 'Look for a better-paid job';
    case 'fourday': return 'Ask for a four-day week';
    case 'remote': return 'Ask to work from home';
    case 'buy': return 'Buy a flat';
    case 'sell': return 'Sell your flat and rent';
    case 'smaller': return `Move to a cheaper flat in ${PLACE_NAMES[place]}`;
    case 'moveOut': return 'Move out to a rented flat';
    case 'insulate': return 'Insulate your flat';
    case 'child': return 'Try for a child';
    case 'marry': return 'Marry your partner';
    case 'separate': return 'Separate from your partner';
    case 'together': return abroad ? 'Call family one evening a week' : 'Keep one evening a week for family';
    case 'club': return 'Join a neighbourhood club';
    case 'sport': return 'Run or exercise twice a week';
    case 'check': return 'Get a full health check';
    case 'save': return 'Keep a budget';
    case 'side': return 'Start a small business on the side';
    case 'abroad': return 'Move to western Europe';
    case 'back': return 'Move back to Bucharest';
    case 'hobby': return 'Take a hobby course';
    case 'care': return `Help your ${parent} yourself`;
    case 'payCare': return `Pay for daily help for your ${parent}`;
  }
}
export const titleOf = (id: ActionId, run: Run, s: State): string =>
  titleWords(id, { out: s.status === 'out', abroad: s.abroad, place: s.place, parent: (id === 'care' || id === 'payCare' ? whomToHelp(run, s, id) : undefined) ?? 'parent' });

export type BuyPlan = { price: number; deposit: number; fees: number; loan: number; payment: number };

/**
 * Paying for a home: in cash when `have` covers the price, else with a loan (never the deposit, a payment of at most `loan.maxShare`
 * of the household's pay, paid back by `loan.maxAge`), and the rest from `have`. A string says why not; `lack` ends it with what is
 * missing. The loan is `wanted`, as far as the bank gives it.
 */
function payFor(run: Run, s: State, price: number, have: number, lack: (needed: number) => string, wanted: number): BuyPlan | string {
  const fees = (price * run.n('home.buyFees')) / 100;
  if (have >= price + fees) return { price, deposit: price, fees, loan: 0, payment: 0 };
  const own = (price * run.n('loan.deposit')) / 100 + fees;
  if (have < own) return `You need about ${eur(own)} of your own for the deposit and fees${lack(own)}.`;
  const years = Math.min(run.n('loan.years'), Math.floor(run.n('loan.maxAge') - s.age));
  if (years < 1) return `A home loan must be paid back by age ${plain(run.n('loan.maxAge'))}, so you need the full ${eur(price + fees)}${lack(price + fees)}.`;
  const m = moneyOf(run, s, s.i);
  const affordable = ((run.n('loan.maxShare') / 100) * (m.own + m.partner)) / paymentFor(run, 1, years);
  const most = Math.min(price - (own - fees), affordable);
  if (have < price - most + fees) {
    return `On your income a bank lends ${about(most)}, so you need ${eur(price - most + fees)} of your own${lack(price - most + fees)}.`;
  }
  const loan = Math.min(most, wanted);
  return { price, deposit: price - loan, fees, loan, payment: paymentFor(run, loan, years) };
}

/** What is missing, not what they have: both amounts could round to the same one. */
const more = (missing: number) => (missing < 2.5 ? 'a little' : eur(missing));

/**
 * Buying where they live: the savings go into it, and a loan covers only what is missing. New loans average 63% of the value of the home;
 * this rule comes out nearer to that than the largest loan the bank gives (a-life-buyers). A string says why not.
 */
export function buyPlan(run: Run, s: State): BuyPlan | string {
  const price = priceIn(run, s.place, familySize(run, s), s.i);
  const lack = (needed: number) => (s.savings <= 5 ? ', and have no savings' : `, ${more(needed - s.savings)} more than you have saved`);
  return payFor(run, s, price, s.savings, lack, price * (1 + run.n('home.buyFees') / 100) - s.savings);
}

export type MovePlan = { sale: ReturnType<typeof saleOf>; buy: BuyPlan };

/**
 * An owner's move: the flat is sold, what is owed on it is paid off, and one of the same size is bought there. As in `buyPlan`, what the
 * sale leaves and the savings go into the new flat, and a loan covers only what they do not. A string says why not.
 */
export function movePlan(run: Run, s: State, to: PlaceId): MovePlan | string {
  const sale = saleOf(run, s);
  const have = s.savings + sale.net;
  const and = s.savings > 5 ? ' and savings' : '';
  const owing = s.savings < -5 ? ' after your debts' : '';
  if (have < 0) return `What your flat sells for${and} would not cover what you owe and the costs of selling: about ${more(-have)} is missing.`;
  const price = priceIn(run, to, s.size, s.i);
  const lack = (needed: number) => `, ${more(needed - have)} more than your flat${and} would bring${owing}`;
  const plan = payFor(run, s, price, have, lack, price * (1 + run.n('home.buyFees') / 100) - have);
  return typeof plan === 'string' ? plan : { sale, buy: plan };
}

/** What is sold and what is bought when someone moves, sells or buys. */
export type Deal = { sale?: ReturnType<typeof saleOf>; buy?: BuyPlan; /** How they marry, by what they can pay. */ wedding?: WeddingCost };

/** The home deal an action stands for, or the wedding, for someone who can do it; nothing for every other action. */
export function dealFor(run: Run, s: State, id: ActionId): Deal {
  if (id === 'sell') return { sale: saleOf(run, s) };
  if (id === 'buy') {
    const buy = buyPlan(run, s);
    return typeof buy === 'string' ? {} : { buy };
  }
  if (id === 'marry') return { wedding: weddingCost(run, s) };
  const plan = isMove(id) && owns(s) ? movePlan(run, s, placeOf(id)) : {};
  return typeof plan === 'string' ? {} : plan;
}

/** The money of a deal: the fees are part of it, paid at once in full, whatever else the year brings. */
function settleDeal(s: State, { sale, buy }: Deal) {
  // A home from before the partner stays theirs, and so does the money it brings; what a dearer one needs comes from their own first.
  if (sale && s.partner && !s.homeOurs) {
    const left = sale.net - (buy ? buy.deposit + buy.fees : 0);
    s.ownMoney = left >= 0 ? s.ownMoney + left : Math.min(s.ownMoney, Math.max(0, s.ownMoney + left));
  }
  if (sale) s.savings += sale.net;
  if (buy) s.savings -= buy.deposit + buy.fees;
  // A loan covers what is missing to the cent: nothing is left over but the error of adding up.
  if (Math.abs(s.savings) < 0.005) s.savings = 0;
  s.dealFees += (sale?.fees ?? 0) + (buy?.fees ?? 0);
}

/** The rent a tenant would pay in year i in another neighbourhood: the same kind of flat, so it changes as the usual rents do. */
const rentThere = (run: Run, s: State, to: PlaceId, i: number) => (rentIn(run, s, i) * run.n(`rent.${to}`)) / run.n(`rent.${s.place}`);

const moveRefs = (s: State, to: PlaceId): Ref[] =>
  owns(s)
    ? [...numbers(`price.${s.place}`, `price.${to}`, ...only(s.size > 1, 'home.family'), 'home.priceFollowsRent', 'home.sellFees', 'home.buyFees', 'loan.deposit', 'loan.maxShare', 'loan.maxAge', 'loan.rate', 'loan.years'), ...city('avgRentEur')]
    : [...numbers('act.smaller.cost', `rent.${s.place}`, `rent.${to}`), ...city('avgRentEur')];

/** Said where savings are too small for something although money is left each month. */
const whySaved = (run: Run, s: State): Pick<No, 'saving' | 'savingRefs'> => (moneyOf(run, s, s.i).left < 2.5 ? {} : { saving: savedWords(savedPart(run, s.plan), s.plan), savingRefs: numbers(...savedIds(s.plan)) });

/** Why they cannot move to this neighbourhood now, or null. */
function whyNotMove(run: Run, s: State, id: MoveId): No | string | null {
  const to = placeOf(id);
  if (s.abroad) return 'You live abroad now.';
  if (to === s.place) return `You already live in ${PLACE_NAMES[to]}.`;
  if (s.tenure === 'parents') return `You live in ${homeWasParents(run, s) ? "the home that was your parents'" : "your parents' home"}: move out first, then choose a neighbourhood.`;
  if (owns(s)) {
    const plan = movePlan(run, s, to);
    return typeof plan === 'string' ? { text: plan, ...whySaved(run, s), refs: moveRefs(s, to) } : null;
  }
  // As with a first flat: nobody takes on a higher rent they cannot pay. A lower one always helps.
  const dearer = rentThere(run, s, to, s.i) - rentIn(run, s, s.i);
  const left = moneyOf(run, s, s.i).left - dearer;
  if (dearer > 0 && isShort(left)) return { text: `You would be about ${eur(left)} short each month with the rent there.`, refs: moveRefs(s, to) };
  // The move is paid in the year that already has the new rent.
  const cost = run.n('act.smaller.cost');
  const missing = cost - s.savings - Math.max(0, 12 * left);
  if (missing <= 0) return null;
  return { text: `Moving costs about ${eur(cost)}, ${more(missing)} more than your savings and what you would have left in a year with the rent there.`, ...whySaved(run, s), refs: [...moveRefs(s, to), ...numbers('cost.adult')] };
}

/** Moving to another neighbourhood. The flat stays the same kind: as large, and as much dearer or cheaper than usual, as the one before. */
function moveTo(run: Run, s: State, to: PlaceId, { sale, buy: plan }: Deal, ev: Events) {
  const from = s.place;
  const refs = moveRefs(s, to);
  let text: string;
  if (sale && plan) {
    settleDeal(s, { sale, buy: plan });
    Object.assign(s, { place: to, spot: 'bought', tenure: plan.loan > 0 ? 'loan' : 'own', balance: plan.loan, payment: plan.payment, insulated: false });
    const paid = plan.loan > 0 ? `with a new loan of ${about(plan.loan)}${plan.payment >= 2.5 ? ` that costs ${eur(plan.payment)} a month` : ''}` : 'without a loan';
    text = `You sell your flat in ${PLACE_NAMES[from]} for about ${eur(sale.price)} and buy one in ${PLACE_NAMES[to]} for about ${eur(plan.price)}, ${paid}.`;
  } else {
    s.oneOff += run.n('act.smaller.cost');
    if (s.ownRent !== null) s.ownRent *= run.n(`rent.${to}`) / run.n(`rent.${from}`);
    Object.assign(s, { place: to, spot: 'cheaper' });
    text = `You move to ${PLACE_NAMES[to]} and rent a flat there for ${about(rentIn(run, s, next(s.i)))} a month.`;
  }
  ev?.push({ kind: 'action', text, turning: false, refs });
}

/** Kinds of work with fewer tasks for machines than this one. */
export const saferKinds = (run: Run, s: State): WorkKind[] =>
  WORK_KINDS.filter((k) => s.kind && run.n(`exposure.${k}`) < run.n(`exposure.${s.kind}`));

/** Doing something again renews its gain instead of adding to it. */
const renew = (now: number, gain: number) => (Math.abs(gain) > Math.abs(now) ? gain : now);

const NEEDS_JOB = 'You need a job first.';
const wait = (since: number, s: State) => s.i - since < AGAIN_AFTER;

const only = (yes: boolean, id: LifeNumberId): LifeNumberId[] => (yes ? [id] : []);

export type No = { text: string; /** Why the money left each month has not become savings; not part of the news of a year. */ saving?: string; /** The numbers behind that. */ savingRefs?: Ref[]; refs: Ref[] };

/** Why they cannot pay for what `cost` says, once or in each month of a year: their savings and what a year leaves are less. Null when they can. */
export function whyNotPaid(run: Run, s: State, cost: LifeNumberId, left = moneyOf(run, s, s.i).left, paid: 'once' | 'monthly' = 'once'): No | null {
  const once = paid === 'once';
  if (canPayFor(s, left, run.n(cost) / (once ? 12 : 1))) return null;
  return { text: `It costs about ${eur(run.n(cost))}${once ? '' : ' a month'}, more than your savings and what you have left in a year.`, ...whySaved(run, s), refs: numbers(cost) };
}

/** Why this action is not possible for this person now, in one sentence with the numbers behind it, or null when it is. */
export function whyNot(run: Run, s: State, id: ActionId): No | null {
  if (run.ctx.dropped.has(id)) return { text: 'There is no usable data for this choice, so it is not calculated.', refs: [] };
  const own = whyNotOwn(run, s, id);
  if (own) return typeof own === 'string' ? { text: own, refs: [] } : own;
  // Helping a parent is never refused for lack of hours: the share of people who do it (`help.given`) is of everyone, busy or not.
  const hours = HOURS[id];
  if (hours) {
    const free = Math.max(0, freeHours(run, s, s.i) - usedFree(run, s));
    if (free < run.n(hours)) {
      return {
        text: `It takes about ${plain(run.n(hours))} hours a week, and you have ${plain(free)} free${usedFree(run, s) > 0 ? ' besides what you already do' : ''}.`,
        refs: numbers(hours, 'time.personal', ...only(s.status === 'working' || s.status === 'student', 'time.work')),
      };
    }
  }
  if (id === 'payCare') {
    // The bill in the middle, until their own has been shown.
    const who = whomToHelp(run, s, id)!;
    const cost = billShown(run, who) ? careCost(run, s, who) : run.n('act.payCare.cost') * s.level;
    if (!canPayFor(s, moneyOf(run, s, s.i).left, cost)) return { text: `It costs about ${eur(cost)} a month, more than your savings and what you have left in a year.`, ...whySaved(run, s), refs: [...numbers('act.payCare.cost'), ...city('gdpPerPerson')] };
  }
  const cost = COSTS[id];
  // Going back needs no savings: what is missing becomes debt. Moving out was judged above, with the rent paid.
  if (cost && id !== 'back' && id !== 'moveOut') {
    // A cheaper flat is paid in the year that already has the lower rent.
    return whyNotPaid(run, s, cost, moneyOf(run, id === 'smaller' ? { ...s, cheaper: true } : s, s.i).left);
  }
  return null;
}

function whyNotOwn(run: Run, s: State, id: ActionId): No | string | null {
  if (isMove(id)) return whyNotMove(run, s, id);
  switch (id) {
    case 'course':
      if (s.status === 'student') return 'You are already studying.';
      if (s.status === 'retired' || s.stopped) return 'It is training for paid work, and your working life is over.';
      return wait(s.lastCourse, s) ? 'You finished a course less than three years ago.' : null;
    case 'switch':
      if (s.status === 'student' || s.status === 'retired' || s.stopped) return 'It needs a working life to change.';
      if (wait(s.lastMove, s)) return 'You changed jobs less than three years ago.';
      return saferKinds(run, s).length === 0 ? 'Your kind of work already has the fewest tasks that machines can do.' : null;
    case 'raise':
      if (s.status !== 'working') return NEEDS_JOB;
      return wait(s.lastMove, s) ? 'You changed jobs less than three years ago.' : null;
    case 'fourday':
      if (s.status !== 'working') return NEEDS_JOB;
      return s.fourDay ? 'You already work four days a week.' : null;
    case 'remote':
      if (s.status !== 'working') return NEEDS_JOB;
      if (s.remote) return 'You already work from home part of the week.';
      return s.kind && REMOTE_KINDS.includes(s.kind) ? null : 'Your kind of work cannot be done from home.';
    case 'buy': {
      if (s.abroad) return 'You live abroad now.';
      if (owns(s)) return 'You already own your home.';
      const plan = buyPlan(run, s);
      if (typeof plan !== 'string') return null;
      return { text: plan, ...whySaved(run, s), refs: [...numbers(`price.${s.place}`, ...only(childrenAtHome(s) > 0, 'home.family'), 'home.priceFollowsRent', 'home.buyFees', 'loan.deposit', 'loan.maxShare', 'loan.maxAge', 'loan.rate', 'loan.years'), ...city('avgRentEur')] };
    }
    case 'sell':
      if (s.abroad) return 'You live abroad now.';
      if (!owns(s)) return 'You need to own your home first.';
      return s.savings + saleOf(run, s).net < 0 ? 'The sale would not cover what you still owe on the loan.' : null;
    case 'smaller':
      if (s.abroad) return 'You live abroad now.';
      if (s.tenure !== 'rent') return 'This is for people who rent.';
      return s.cheaper ? 'You already live in a cheaper flat.' : null;
    case 'moveOut':
      return whyNotMoveOut(run, s);
    case 'insulate':
      if (s.abroad) return 'You live abroad now.';
      if (!owns(s)) return 'You need to own your home first.';
      return s.insulated ? 'Your flat is already insulated.' : null;
    case 'child': {
      if (!s.partner) return 'In this model it needs a partner.';
      if (motherAge(run, s) < LAST_BIRTH) return null;
      const counted = s.partnerFrom > 0 || run.c.partnerAge !== undefined ? 'is' : 'is counted as';
      const { gender } = run.c;
      if (gender === 'woman') return 'In this model it needs an age under 45.';
      return `In this model a child needs a mother under 45, and ${gender === 'man' ? `your partner ${counted} ${s.partnerAge}` : 'for the two of you the average of your ages counts'}.`;
    }
    case 'marry':
      if (!s.partner) return 'This is for two people who live together.';
      return s.married === 'yes' ? 'You two are married.' : null;
    case 'separate':
      return s.partner ? null : 'You live with no partner.';
    case 'club':
      return s.club ? 'You already take part in one.' : null;
    case 'sport':
      return s.sport ? 'You already do this.' : run.c.start?.sport === 'often' ? 'You already exercise every week.' : null;
    case 'check':
      return s.checked ? 'You have already had one, and a second one does not change the numbers.' : null;
    case 'save':
      return s.budget ? 'You already keep a budget.' : null;
    case 'side':
      if (s.side) return 'You already run one.';
      // Hours, income and closures come from surveys and statistics that say nothing about retired people.
      return s.status === 'retired' ? 'No figures were found for people who start one after they retire.' : null;
    case 'abroad':
      return s.abroad ? 'You already live abroad.' : null;
    case 'back':
      return s.abroad ? null : 'You already live in Bucharest.';
    case 'together':
      return s.together ? 'You already do this.' : null;
    case 'hobby':
      return null;
    case 'care':
    case 'payCare': {
      if (whomToHelp(run, s, id)) return id === 'care' && s.abroad ? 'You live abroad now.' : null;
      const already = PARENTS.filter((who) => s.parents[who]?.needs).map((who) => `your ${who}`).join(' and ');
      if (already) return `You already ${id === 'care' ? 'help' : 'pay for help for'} ${already}.`;
      return 'This is for people with a living parent who needs help every day.';
    }
  }
}

/** Why they cannot leave their parents' home for a rented flat now, or null: asked when they choose it, and when chance brings a partner. */
export function whyNotMoveOut(run: Run, s: State): No | string | null {
  if (s.abroad) return 'You live abroad now.';
  if (s.tenure !== 'parents') return 'This is for people who live with their parents.';
  const out = { ...s };
  toRent(out);
  const { left } = moneyOf(run, out, s.i);
  const rent = [...numbers(`rent.${s.place}`, ...only(childrenAtHome(s) > 0, 'rent.family'), 'cost.energy', 'cost.adult'), ...city('avgRentEur', 'energyPriceIndex')];
  if (isShort(left)) return { text: `You would be about ${eur(left)} short each month after rent, energy and basic costs.`, refs: rent };
  // The move is paid in the year that already has the rent.
  const cost = run.n('act.smaller.cost');
  const missing = cost - s.savings - Math.max(0, 12 * left);
  if (missing <= 0) return null;
  return { text: `Moving out costs about ${eur(cost)}, ${more(missing)} more than your savings and what you would have left in a year after rent.`, ...whySaved(run, s), refs: [...numbers('act.smaller.cost'), ...rent] };
}

/** Selling: the price, less the loan and the costs of selling. */
export function saleOf(run: Run, s: State) {
  const price = priceIn(run, s.place, s.size, s.i);
  const fees = (price * run.n('home.sellFees')) / 100;
  return { price, fees, net: price - fees - s.balance };
}

/** The home is gone: from now on they rent another flat in the same neighbourhood at the usual rent. */
export function toRent(s: State) {
  Object.assign(s, { tenure: 'rent', spot: 'cheaper', cheaper: false, ownRent: null, balance: 0, payment: 0, size: 1, insulated: false, homeOurs: false });
}

/** A new full-time job, on site: the years in it begin at none, and nobody knows its contract. */
export function newJob(s: State, kind: WorkKind | null, pay: number, extraHours = 0, jobFrom: State['jobFrom'] = 'life') {
  Object.assign(s, { status: 'working', kind, pay, extraHours, fourDay: false, remote: false, contract: undefined, jobYears: 0, jobFrom, leftForCare: false, monthsOut: 0, search: 'lost', benefit: 0 });
}

export function changeEmployer(run: Run, s: State) {
  const pay = s.pay * Math.max(0, 1 + quantile(run.ctx.numbers['act.raise.pay'], run.d('raisePay', s.i)) / 100);
  newJob(s, s.kind, pay, quantile(run.ctx.numbers['act.raise.hours'], run.d('raiseHours', s.i)), 'choice');
  s.lastMove = s.i;
}

/** Pay after moving to another kind of work: the usual change, kept between what 10 and 90 of 100 people there earn. */
export function changeKind(run: Run, s: State) {
  const kind = luckyKind(run, 'switchTo', s.i, saferKinds(run, s));
  const pay = s.pay * Math.max(0, 1 + quantile(run.ctx.numbers['act.switch.pay'], run.d('switchPay', s.i)) / 100);
  const level = payLevel(run, kind, next(s.i), run.c.gender);
  const { low, high } = run.ctx.numbers[`pay.${kind}`];
  newJob(s, kind, Math.min(high * level, Math.max(low * level, pay)), 0, 'choice');
  s.trained = false;
  s.least = 1;
  s.lastMove = s.i;
}

export function finishCourse(run: Run, s: State) {
  // A second course teaches something, but its effect on pay and risk is counted once for each kind of work.
  if (!s.trained) s.pay *= 1 + run.own('act.course.pay') / 100;
  s.trained = true;
  s.lastCourse = s.i;
  s.gain.course = renew(s.gain.course, run.n('act.course.learning'));
}

export function buy(run: Run, s: State, plan: BuyPlan): void {
  settleDeal(s, { buy: plan });
  s.size = familySize(run, s);
  Object.assign(s, { tenure: plan.loan > 0 ? 'loan' : 'own', spot: 'bought', cheaper: false, balance: plan.loan, payment: plan.payment, homeOurs: s.partner, sold: false });
}

/**
 * The whole household moves. Work, the side business and the club stay behind. Each adult who works or looks for work has a job there
 * with the chance `act.abroad.job`, paid from arrival; the others look for one like people who lost theirs.
 */
export function goAbroad(run: Run, s: State) {
  arriveAbroad(run, s);
  const found = (key: string) => run.d(key, s.i) < run.n('act.abroad.job') / 100;
  if (s.status === 'out' && !s.stopped && found('abroadJob')) newJob(s, s.kind, s.pay, 0, 'choice');
  if (s.partnerOut && found('partnerAbroadJob')) partnerStarts(s);
}

/** The part of it that is certain: the move, and the work left behind. */
export function arriveAbroad(run: Run, s: State) {
  s.oneOff += run.n('act.abroad.cost');
  s.abroad = true;
  s.yearsAbroad = 0;
  stopCaring(s);
  if (!owns(s)) Object.assign(s, { tenure: 'rent', cheaper: false, ownRent: null });
  lookAgain(run, s);
}

/** The partner has a new job. */
export const partnerStarts = (s: State) => void Object.assign(s, { partnerOut: false, partnerMonthsOut: 0, partnerJobYears: 0, partnerContract: undefined });

export function comeBack(run: Run, s: State) {
  s.oneOff += run.n('act.back.cost');
  s.abroad = false;
  s.yearsAbroad = 0;
  if (!owns(s)) toRent(s);
  if (s.status === 'working' || s.status === 'out') s.pay *= Math.max(0, 1 + quantile(run.ctx.numbers['act.back.pay'], run.d('backPay', s.i)) / 100);
  lookAgain(run, s);
}

/** A partner who works or looks for work: not one who has retired, stopped because of an illness, or never had an income of their own. */
const partnerInWork = (s: State) => s.partner && !s.partnerRetired && !s.partnerStopped && s.partnerPay > 0;

function lookAgain(run: Run, s: State) {
  Object.assign(s, { fourDay: false, remote: false, side: false, club: false, extraHours: 0, leftForCare: false });
  if (s.status === 'student') startWorkingLife(run, s);
  // No benefit is paid after a move, and the search starts anew.
  if (s.status === 'working' || (s.status === 'out' && !s.stopped)) Object.assign(s, { status: 'out', monthsOut: 0, search: 'new', benefit: 0 });
  if (partnerInWork(s)) Object.assign(s, { partnerOut: true, partnerMonthsOut: 0, partnerSearch: 'new', partnerBenefit: 0 });
}

/** Studies end: a kind of work (the one they named, or any with equal chances) and starting pay at their own place in it. */
export function startWorkingLife(run: Run, s: State) {
  s.kind ??= luckyKind(run, 'kind', 0);
  const level = payLevel(run, s.kind, s.i, run.c.gender) * Math.max(0, 1 + run.n('pay.starter') / 100);
  s.pay = quantile(run.ctx.numbers[`pay.${s.kind}`], run.once('payPlace')) * level * (s.ill ? 1 - Math.abs(run.own('illness.payLoss')) / 100 : 1);
  Object.assign(s, { status: 'out', least: 1, monthsOut: 0, search: 'first', benefit: 0 });
}

export type Outcome = 'worked' | 'failed';

/** Hours for a sentence: whole ones, since they are drawn from a wide spread, and never none. */
const wholeHours = (hours: number) => (hours < 1.5 ? '1 hour' : `${Math.round(hours)} hours`);

/** They marry. `decided`: the reader chose or answered it; else it happens as often as couples marry. */
export function marry(run: Run, s: State, ev: Events, wedding: WeddingCost, decided: boolean): void {
  const cost = run.n(wedding);
  s.choseWedding = decided ? (s.married ?? 'unknown') : undefined;
  s.married = 'yes';
  s.oneOff += cost;
  const price = cost < 2.5 ? '' : `, for about ${eur(cost)}${wedding === 'wedding.cost' ? ' after what the guests give' : ''}`;
  ev?.push({ kind: 'action', text: `You and your partner marry${wedding === 'wedding.cost' ? '' : ' at the town hall'}${price}.`, turning: false, refs: numbers(...(wedding === 'wedding.cost' ? [] : (['wedding.cost'] as const)), wedding), who: [`partner${s.partnerN}`] });
}

/** Do it; a home is sold and bought as `deal` says. 'child' and looking for another kind of work while out of work are drawn with the year's luck in step.ts. */
export function act(run: Run, s: State, id: ActionId, ev: Events, deal: Deal = dealFor(run, s, id)): Outcome {
  const { n } = run;
  const { i } = s;
  /** The amounts told are those the reader sees next year. */
  const now = () => moneyOf(run, s, next(i));
  const lucky = (key: string, chance: LifeNumberId) => run.d(key, i) < n(chance) / 100;
  const say = (text: string, ...refs: LifeNumberId[]) => ev?.push({ kind: 'action', text, turning: false, refs: numbers(...refs) });
  const aboutPartner = (text: string, ...refs: LifeNumberId[]) => ev?.push({ kind: 'action', text, turning: false, refs: numbers(...refs), who: [`partner${s.partnerN}`] });
  const cost = COSTS[id];
  if (cost && id !== 'abroad' && id !== 'back') s.oneOff += n(cost);
  if (lessFree(id)) s.onceHours += n(HOURS[id]!);
  if (isMove(id)) {
    moveTo(run, s, placeOf(id), deal, ev);
    return 'worked';
  }

  switch (id) {
    case 'course': {
      if (!lucky('courseFinish', 'act.course.finish')) {
        say(`You start an evening course for about ${eur(n('act.course.cost'))} and stop before the end.`, 'act.course.finish', 'act.course.cost');
        return 'failed';
      }
      const before = s.pay;
      finishCourse(run, s);
      const change = s.pay - before;
      say(
        Math.abs(change) < 3 || s.status !== 'working'
          ? 'You finish an evening course in digital skills.'
          : `You finish an evening course in digital skills, and your pay goes ${change > 0 ? 'up' : 'down'} by about ${eur(change)} a month.`,
        'act.course.finish', 'act.course.pay', 'act.course.jobLoss',
      );
      return 'worked';
    }
    case 'switch': {
      if (!lucky('switchWorks', 'act.switch.works')) {
        say('You look for another kind of work and do not find a place this year.', 'act.switch.works');
        return 'failed';
      }
      changeKind(run, s);
      say(`You move to work in ${KIND_WORDS[s.kind!]}, ${payWords(s.shown, now().own)}.`, 'act.switch.works', 'act.switch.pay', `pay.${s.kind!}`, `exposure.${s.kind!}`);
      return 'worked';
    }
    case 'raise': {
      if (!lucky('jobChange', 'act.raise.works')) {
        // Told in step.ts, once it is known whether the old job goes on.
        return 'failed';
      }
      const old = now().own;
      changeEmployer(run, s);
      const pay = now().own;
      const by = pay - old;
      const beside = Math.abs(by) < 5 ? 'about what your old job would pay now' : `${eur(by)} ${by > 0 ? 'more' : 'less'} than your old job would pay now`;
      say(`You move to a new employer, ${pay < 2.5 ? 'at about the pay of your old job' : `for ${about(pay)} a month, ${beside}`}.`, 'act.raise.works', 'act.raise.pay', 'act.raise.hours', 'odds.loseJob.tenure.under1');
      return 'worked';
    }
    case 'fourday':
      if (!lucky('fourday', 'act.fourday.works')) {
        say('You ask for a four-day week and your employer says no.', 'act.fourday.works');
        return 'failed';
      }
      s.fourDay = true;
      say(`You work four days a week for four fifths of the pay${monthly(',', now().own)}.`, 'act.fourday.works', 'time.work');
      return 'worked';
    case 'remote':
      if (!lucky('remote', 'act.remote.works')) {
        say('You ask to work from home and your employer says no.', 'act.remote.works');
        return 'failed';
      }
      s.remote = true;
      say(`You work from home about ${plain(n('act.remote.days'))} days a week.`, 'act.remote.works', 'act.remote.days');
      return 'worked';
    case 'buy': {
      const plan = deal.buy!;
      buy(run, s, plan);
      say(
        plan.loan > 0
          ? `You buy a flat for about ${eur(plan.price)}, with ${eur(plan.deposit)} of your own and a loan ${plan.payment >= 2.5 ? `that costs ${eur(plan.payment)} a month` : `of ${about(plan.loan)}`}.`
          : `You buy a flat for about ${eur(plan.price)} from your savings.`,
        `price.${s.place}`, 'loan.deposit', 'loan.rate', 'loan.years', 'home.buyFees',
      );
      return 'worked';
    }
    case 'sell': {
      const owed = s.balance > 0;
      const sale = deal.sale!;
      settleDeal(s, { sale });
      toRent(s);
      s.sold = true;
      say(`You sell your flat, keep ${about(Math.max(0, sale.net))} after ${owed ? 'the loan and costs' : 'the costs of selling'}, and rent another one nearby.`, `price.${s.place}`, 'home.sellFees', `rent.${s.place}`);
      return 'worked';
    }
    case 'smaller':
      s.cheaper = true;
      s.spot = 'cheaper';
      say(`You move to a cheaper flat nearby, at about ${eur(now().home)} a month.`, 'act.smaller.rent', 'act.smaller.cost', `rent.${s.place}`);
      return 'worked';
    case 'moveOut': {
      const from = homeWasParents(run, s) ? "the home that was your parents'" : "your parents' home";
      toRent(s);
      ev?.push({
        kind: 'action', turning: false, text: `You move out of ${from} and rent a flat for ${about(now().home)} a month.`,
        refs: [...numbers('act.smaller.cost', `rent.${s.place}`, ...(childrenAtHome(s) > 0 ? (['rent.family'] as const) : []), 'cost.adult', 'cost.energy'), ...city('avgRentEur')],
      });
      return 'worked';
    }
    case 'insulate':
      s.insulated = true;
      say(`You insulate your flat for about ${eur(n('act.insulate.cost'))}, and the energy bill is now about ${eur(now().energy)} a month.`, 'act.insulate.cost', 'act.insulate.energy');
      return 'worked';
    case 'together':
    case 'club':
    case 'sport': {
      const what = { together: s.abroad ? 'You start to call family one evening a week' : 'You start to keep one evening a week for family', club: 'You join a neighbourhood club', sport: 'You start to run or exercise twice a week' }[id];
      if (!lucky(id, `act.${id}.keepsUp`)) {
        say(`${what} and stop within the year.`, `act.${id}.keepsUp`);
        return 'failed';
      }
      s[id] = true;
      if (id === 'club') s.gain.club = renew(s.gain.club, run.own('act.club.friends'));
      if (id === 'together') s.gain.together = renew(s.gain.together, run.own('act.together.family'));
      say(`${what} and still do it a year later.`, `act.${id}.keepsUp`, id === 'club' ? 'act.club.friends' : id === 'together' ? 'act.together.family' : 'act.sport.illness');
      return 'worked';
    }
    case 'marry':
      marry(run, s, ev, deal.wedding!, true);
      return 'worked';
    case 'check':
      s.checked = true;
      say(`You have a full health check for about ${eur(n('act.check.cost'))}.`, 'act.check.cost', 'act.check.illness');
      return 'worked';
    case 'save':
      if (!lucky('budget', 'act.save.keepsUp')) {
        say('You start a budget and stop within the year.', 'act.save.keepsUp');
        return 'failed';
      }
      s.budget = true;
      say(`You keep a budget, and basic costs are about ${plain(Math.abs(run.own('act.save.cut')))}% lower.`, 'act.save.keepsUp', 'act.save.cut');
      return 'worked';
    case 'side':
      if (lucky('sideCloses', 'act.side.closes')) {
        say(`You put about ${eur(n('act.side.cost'))} into a small business, and it closes within the year.`, 'act.side.cost', 'act.side.closes');
        return 'failed';
      }
      // From now on the hours count every year, so they are not counted once more here.
      s.onceHours -= n('act.side.hours');
      s.side = true;
      say(
        `You start a small business on the side, and it ${run.own('act.side.income') < -2.5 ? 'costs' : 'brings in'} ${about(run.own('act.side.income'))} a month.`,
        'act.side.cost', 'act.side.income', 'act.side.closes',
      );
      return 'worked';
    case 'hobby':
      if (!lucky('hobby', 'act.hobby.keepsUp')) {
        say('You start a hobby course and stop within the year.', 'act.hobby.keepsUp', 'act.hobby.cost');
        return 'failed';
      }
      s.gain.hobby = renew(s.gain.hobby, run.own('act.hobby.learning'));
      say('You take a hobby course for a year.', 'act.hobby.keepsUp', 'act.hobby.learning', 'act.hobby.cost');
      return 'worked';
    case 'abroad': {
      const helpedUntilNow = PARENTS.filter((who) => s.parents[who]?.given === 'you');
      const [partnerSought, partnerWorked] = [partnerInWork(s), !s.partnerOut];
      goAbroad(run, s);
      say(
        `You move to western Europe, for about ${eur(n('act.abroad.cost'))}${s.status === 'working' ? `, and start work there${monthly(' for', now().own)}` : s.status === 'out' && !s.stopped ? ', and look for work there' : ''}.`,
        'act.abroad.cost', 'act.abroad.job', 'act.abroad.typicalPay', 'pay.countryAverage', 'act.abroad.payPass', 'act.abroad.paySpread', 'act.abroad.living', 'act.abroad.rent', ...(owns(s) ? (['act.abroad.letFlat'] as const) : []),
      );
      // Someone who looked for work here and has none there yet goes on looking: the year says so.
      if (partnerSought && (partnerWorked || !s.partnerOut)) {
        const starts = s.partnerOut ? '' : `starts work there${monthly(', for', now().partner)}`;
        aboutPartner(`Your partner ${partnerWorked ? `leaves their job here and ${starts || 'looks for work there'}` : starts}.`, 'act.abroad.job', ...(starts ? (['act.abroad.typicalPay', 'pay.countryAverage', 'act.abroad.payPass', 'act.abroad.paySpread'] as const) : []));
      }
      if (helpedUntilNow.length > 0) {
        ev?.push({ kind: 'parentNeedsHelp', turning: false, text: `You no longer help ${helpedUntilNow.map((who) => `your ${who}`).join(' and ')}, because you live abroad.`, refs: [], who: helpedUntilNow });
      }
      return 'worked';
    }
    case 'back': {
      const partnerWorked = partnerInWork(s) && !s.partnerOut;
      comeBack(run, s);
      say(`You move back to Bucharest, for about ${eur(n('act.back.cost'))}.`, 'act.back.cost', 'act.back.pay');
      if (partnerWorked) aboutPartner('Your partner leaves their job there and looks for work here.', 'jobFind.year');
      return 'worked';
    }
    case 'separate':
    case 'child':
      return 'failed';
    case 'care':
    case 'payCare': {
      const who = whomToHelp(run, s, id)!;
      const cost = id === 'payCare' ? careCost(run, s, who) : 0;
      // What it costs this family shows only now. More than they could pay for a year: nothing is paid and nothing changes.
      if (id === 'payCare' && !canPayFor(s, now().left, cost)) {
        const text = `Daily help for your ${who} would cost about ${eur(cost)} a month, more than your savings and what you have left in a year, so it does not begin.`;
        ev?.push({ kind: 'action', turning: false, text, refs: numbers('act.payCare.cost'), who: [who] });
        return 'failed';
      }
      const until = s.parents[who]!.given;
      const works = s.status === 'working';
      const stops = id === 'care' && giveCare(run, s, who);
      if (id === 'payCare') payForCare(s, who);
      const hours = `about ${wholeHours(careHours(run, works && !stops))}`;
      const text =
        id === 'care' ? helped(s, 'you') > 1 ? `You help both your mother and your father every week, ${hours} in all${until === 'paid' ? ', and no longer pay for it' : ''}.` : `You help your ${who} every week, ${hours}${until === 'paid' ? ', and no longer pay for it' : ''}.`
        : cost < 2.5 ? `You arrange daily help for your ${who}, and it costs you nothing${until === 'you' ? '; you no longer give it yourself' : ''}.`
        : `You pay for daily help for your ${who}, about ${eur(cost)} a month${until === 'you' ? ', and no longer give it yourself' : ''}.`;
      ev?.push({ kind: 'action', turning: false, text, refs: numbers(id === 'care' ? careHoursId(works && !stops) : 'act.payCare.cost'), who: [who] });
      if (stops) ev?.push({ kind: 'stoppedWork', turning: true, text: `You stop working because of the care for your ${who}, and look for no work while you give it.`, refs: numbers('act.care.stopsWork'), who: [who] });
      return 'worked';
    }
  }
}

const payWords = (before: number, after: number) =>
  Math.abs(after - before) < 5
    ? 'at about the same pay'
    : `for ${about(after)} a month, ${eur(after - before)} ${after > before ? 'more' : 'less'} than before`;
