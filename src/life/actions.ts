/* What the reader can choose in a year: whether it is possible, its name, what it costs and why it comes up now. */
import { FIRST_YEAR, type Year } from '../data/years';
import { chosenIn } from './choices';
import { KIND_WORDS, titleWords, type No } from './engine/act';
import { conceiveId, illnessId } from './engine/chances';
import { judge, leftBy, whyNotAfter } from './engine/chosen';
import { levelIn } from './engine/growth';
import { careHoursId, childCostId, planSaves } from './engine/money';
import { stateAt } from './engine/run';
import { FOUR_DAYS, PARENTS, toHelp } from './engine/state';
import { viewOf } from './engine/view';
import { ageGroup } from './factors';
import { homeSize, usualPrice, usualRent } from './homes';
import { quantile, shareBelow } from './luck';
import { describe } from './meters';
import { ACTION_IDS, PLACE_NAMES, isMove, placeOf, type ActionId, type LifeNumberId, type PlaceId } from './numbers';
import type { Choices, Life, LifeContext, LifeView, Person, Ref, SavePlan } from './types';
import { city, eur, isShort, numbers, percent, plain, theirParents } from './words';

export type ActionOption = { id: ActionId; possible: boolean; /** It is among the changes of this year already. */ chosen?: true; reason?: string; /** Why the money left each month has not become the savings that are missing. */ saving?: string; /** The numbers behind the reason. */ reasonRefs?: Ref[] };

const option = (id: ActionId, no: No | null): ActionOption =>
  no === null ? { id, possible: true } : { id, possible: false, reason: no.text, ...(no.saving ? { saving: no.saving } : {}), reasonRefs: [...no.refs, ...(no.savingRefs ?? [])] };

/**
 * Every action of the simulation (dropped ones left out), with a reason when it is not possible for this person this year. What `choices`
 * has for the year itself is chosen already: the others are judged as a further change beside it, with the money and the hours it leaves,
 * and each chosen one in its own place, so that one that no longer works once an earlier one is taken back says why.
 */
export function optionsIn(life: Life, ctx: LifeContext, choices: Choices, year: Year): ActionOption[] {
  const { run, state } = stateAt(life, ctx, choices, year);
  const { changes, after } = judge(run, state, chosenIn(choices, year));
  const before = after();
  return ACTION_IDS.filter((id) => !ctx.dropped.has(id)).map((id) => {
    const mine = changes.find((c) => c.id === id);
    return mine ? { ...option(id, mine.no), chosen: true } : option(id, whyNotAfter(run, state, before, id));
  });
}

/**
 * The year as the next change finds it: this person once the changes chosen for the year are paid for and have taken their hours. Give
 * this view to `actionCosts`, `shortCosts`, `actionWhy`, `cardNotes` and `actionTitle` for what they say of a further change. With nothing
 * chosen it is the year as it stands. `left`: the savings with what is left in a year, in euros, and the free hours a week.
 */
export function yearSoFar(life: Life, ctx: LifeContext, choices: Choices, year: Year): { view: LifeView; left: { money: number; hours: number } } {
  const { run, state } = stateAt(life, ctx, choices, year);
  const before = judge(run, state, chosenIn(choices, year)).after();
  return { view: viewOf(before.run, before.s), left: leftBy(before) };
}

/** The parent it would be for; nobody when none needs help, or not in this way. */
const parentFor = (view: LifeView, id: 'care' | 'payCare'): Person | undefined => {
  const of = (who: string) => view.people.find((p) => p.id === who);
  const who = toHelp(id, (w) => {
    const p = of(w);
    return p?.needsHelp && { given: p.needsHelp, billShown: p.helpCost !== undefined };
  });
  return who && of(who);
};
const needsHelp = (view: LifeView, id: 'care' | 'payCare'): string => parentFor(view, id)?.role ?? 'parent';
/** A month of paid help: their own bill once it has been shown, until then the one in the middle. */
export function helpBill(view: LifeView, ctx: LifeContext): { own?: number; low: number; mid: number; high: number } {
  const own = parentFor(view, 'payCare')?.helpCost;
  const { low, mid, high } = ctx.numbers['act.payCare.cost'];
  const now = levelIn(ctx, view.year - FIRST_YEAR);
  return { ...(own === undefined ? {} : { own }), low: low * now, mid: mid * now, high: high * now };
}

/** What a child costs a month in basic costs, in words, from their birth, from 6 and from 15. `same`: the amounts read alike. */
export function childBill(ctx: LifeContext): { small: string; school: string; older: string; same: boolean } {
  const [small, school, older] = [0, 6, 15].map((age) => eur((ctx.numbers['cost.adult'].mid * ctx.numbers[childCostId(age)].mid) / 100));
  return { small, school, older, same: small === school && school === older };
}

/**
 * What looking for a better-paid job can give this person, from the numbers. Of 100 people who look, `works` find one. Of 100 who find one,
 * half get at most `middle` euros a month more than their old job would pay, 10 get at least `high` more, and `lower` get less. Below zero: less
 * than that. Pay in the old job goes on moving in that year too, so this is no difference from the pay of today.
 * It follows what the change itself does (`changeEmployer`): five days a week again, no pay under the minimum wage, and abroad only a part
 * of a difference in pay shows.
 */
export function raiseOutlook(view: LifeView, ctx: LifeContext): { works: number; middle: number; high: number; lower: number } {
  const n = (x: LifeNumberId) => ctx.numbers[x].mid;
  const { pay, fourDay } = view.work;
  const change = ctx.numbers['act.raise.pay'];
  const week = pay / (fourDay ? FOUR_DAYS : 1);
  const passes = view.abroad ? n('act.abroad.payPass') / 100 : 1;
  // Someone who told us less than a full-time minimum keeps at least that. Abroad the view does not show where their pay here stands.
  const least = view.abroad ? 0 : Math.min(week, n('pay.minimum') * levelIn(ctx, view.year - FIRST_YEAR));
  const gain = (by: number) => Math.max(least, week * Math.max(0, 1 + by / 100) ** passes) - pay;
  // The change at which the new pay is the one of today.
  const even = passes > 0 ? 100 * ((pay / Math.max(1e-9, week)) ** (1 / passes) - 1) : 0;
  return { works: Math.round(n('act.raise.works')), middle: gain(change.mid), high: gain(change.high), lower: least >= pay ? 0 : Math.round(100 * shareBelow(change, even)) };
}

/** The same in two sentences. */
function raiseWords(view: LifeView, ctx: LifeContext): string {
  const { works, middle, high, lower } = raiseOutlook(view, ctx);
  const half = Math.abs(middle) < 5 ? 'half get about the same or less' : middle > 0 ? `half get at most ${eur(middle)} a month more` : `half get at least ${eur(middle)} a month less`;
  const best = high < 5 ? '' : `, 10 get at least ${eur(high)} more`;
  return `Of 100 people who look, about ${works} find one within a year. Of 100 who do, compared with what their old job would pay, ${half}${best}, and ${lower === 0 ? 'none get' : `about ${lower} get`} less.`;
}

/**
 * What a plan for saving comes to for this person, as a part of what is left each month after a debt, in %: for the one in ten who keep
 * least of a plan, the one in the middle, and the one in ten who keep most. What they usually save is their own once it has shown itself
 * (`saves.usual`). How much of a plan they keep is said from the numbers only, unless they live with this very plan and know it.
 * While neither has shown itself both differ between people, each on its own, so few are at the low end of both: the ends are read from
 * everyone together.
 */
export function planOutlook(view: LifeView, ctx: LifeContext, plan: SavePlan): { low: number; middle: number; high: number } {
  const { saves, plan: now } = view.money;
  if (plan === now && saves.known) return { low: saves.share, middle: saves.share, high: saves.share };
  const kept = ctx.numbers['plan.kept'];
  const share = ctx.numbers['cost.savedShare'];
  const at = (end: 'low' | 'mid' | 'high') => planSaves(plan, saves.usual ?? share[end], kept[end]);
  const middle = at('mid');
  if (saves.usual !== undefined || plan === 'usual' || plan === 0) return { low: at('low'), middle, high: at('high') };
  const all = EVENLY.flatMap((u) => EVENLY.map((v) => planSaves(plan, quantile(share, u), quantile(kept, v)))).sort((a, b) => a - b);
  const end = (part: number) => all[Math.floor(part * all.length)];
  return { low: Math.min(middle, end(0.1)), middle, high: Math.max(middle, end(0.9)) };
}
/** People spread evenly over a number that differs between them. */
const EVENLY = Array.from({ length: 80 }, (_, k) => (k + 0.5) / 80);

/** What a wedding that is decided changes, and how much larger the gap between married and unmarried couples is. */
export function marryWords({ numbers }: LifeContext): string {
  const [effect, gap] = [numbers['act.marry.effect']?.mid ?? 1, numbers['odds.separate.married.no']?.mid ?? 1];
  const all = `Couples who live together unmarried separate about ${plain(gap)} times as often as married ones of the same kind`;
  return effect < 1.05 ? `${all}; the game puts that down to who marries, so a wedding you decide changes no chance.` : `${all}; part of that is who marries, and for a wedding you decide the game counts about ${plain(effect)} times.`;
}

/** What the card says for good besides its cost: what a choice ends, how far the cost can lie from the middle, what it can give, what is not counted. */
export function cardNotes(id: ActionId, view: LifeView, ctx: LifeContext): string[] {
  const not = 'Not counted: what the help means to your parent and to you. The numbers hold only its';
  switch (id) {
    case 'abroad': {
      const until = PARENTS.filter((who) => view.people.some((p) => p.id === who && p.needsHelp === 'you'));
      return until.length > 0 ? [`The help you give your ${until.join(' and your ')} yourself ends when you move.`] : [];
    }
    case 'raise': return [raiseWords(view, ctx)];
    case 'marry': return [marryWords(ctx), 'Besides its cost, no more than this is counted.'];
    case 'separate': return ['Not counted: what it means to each of you. The numbers hold the money, the home, the children and the chances that follow.'];
    case 'care': return [`${not} hours, its cost and, for a few, the job.`];
    case 'payCare': {
      const { own, low, high } = helpBill(view, ctx);
      const pays = low < 2.5 ? 'pay nothing' : `pay ${eur(low)} or less`;
      return [...(own !== undefined ? [] : [`About one in ten families ${pays} and one in ten ${eur(high)} or more a month; your own bill shows once it begins.`]), `${not} cost and your time.`];
    }
    default: return [];
  }
}

export const actionTitle = (id: ActionId, view: LifeView): string =>
  titleWords(id, { out: view.work.status === 'out', abroad: view.abroad, place: view.home.place, parent: id === 'care' || id === 'payCare' ? needsHelp(view, id) : 'parent' });

/**
 * What the changes of one year are called, in their order: whoever has chosen to help one parent helps the other one next, and abroad
 * some have another name. One that was not possible (`no`) leaves the others as they are.
 */
export function actionTitles(changes: readonly { id: ActionId; no?: boolean }[], view: LifeView): string[] {
  let now = view;
  return changes.map(({ id, no }) => {
    const title = actionTitle(id, now);
    if (no) return title;
    if (id === 'abroad' || id === 'back') now = { ...now, abroad: id === 'abroad' };
    if (id === 'care' || id === 'payCare') {
      const parent = parentFor(now, id);
      now = { ...now, people: now.people.map((p) => (p === parent ? { ...p, needsHelp: id === 'care' ? 'you' : 'paid', helpCost: id === 'care' ? p.helpCost : (p.helpCost ?? 0) } : p)) };
    }
    return title;
  });
}

/** A partner whose work a move ends. */
export const partnerWorks = (view: LifeView): boolean => view.people.some((p) => p.role === 'partner' && p.does === 'working');
/** ", your job and your partner's here": the work that a move abroad or back leaves behind. */
function jobsLeft(view: LifeView, where: 'here' | 'there'): string {
  const mine = view.work.status === 'working';
  const theirs = partnerWorks(view);
  return mine && theirs ? `, your job and your partner's ${where}` : mine ? `, your job ${where}` : theirs ? `, your partner's job ${where}` : '';
}

type Said = { text: string; refs: Ref[] };

/** What it costs in money, time, risk or closeness. */
export function actionCosts(id: ActionId, view: LifeView, ctx: LifeContext): Said {
  const n = (x: LifeNumberId) => ctx.numbers[x]?.mid ?? 0;
  const said = (text: string, ...ids: LifeNumberId[]): Said => ({ text, refs: numbers(...ids) });
  const outOf = (x: LifeNumberId) => `${plain(n(x))} of 100 people`;
  const { place } = view.home;
  if (isMove(id)) return moveCosts(placeOf(id), view, ctx);
  switch (id) {
    case 'course':
      return said(`About ${eur(n('act.course.cost'))} and ${plain(n('act.course.hours'))} hours a week for a year; ${outOf('act.course.finish')} finish it.`, 'act.course.cost', 'act.course.hours', 'act.course.finish');
    case 'switch': {
      const pay = n('act.switch.pay');
      return said(
        `${outOf('act.switch.works')} manage it within a year; the middle change in pay is ${pay < 0 ? '-' : '+'}${percent(pay)}, and a new job is easier to lose in its first year.`,
        'act.switch.works', 'act.switch.pay', 'odds.loseJob.tenure.under1',
      );
    }
    case 'raise':
      return said(
        `In its first year a new job is lost ${plain(n('odds.loseJob.tenure.under1'))} times as often as one held for five years or more${view.work.fourDay || view.work.remote ? ', and the new job is five days a week on site' : ''}.`,
        'act.raise.works', 'act.raise.pay', 'odds.loseJob.tenure.under1', 'act.raise.hours',
      );
    case 'fourday':
      return said(`A fifth of your pay, about ${eur(view.work.pay / 5)} a month; ${outOf('act.fourday.works')} who ask get it.`, 'act.fourday.works');
    case 'remote':
      return said(`Less contact with people at work; ${outOf('act.remote.works')} who ask get it.`, 'act.remote.works', 'act.remote.friends', 'act.remote.days');
    case 'buy': {
      const price = flatPrice(view, ctx);
      return said(
        `A flat costs about ${eur(price)}, and ${eur((price * n('home.buyFees')) / 100)} in fees. Your savings go into it, at least ${eur((price * n('loan.deposit')) / 100)} and the fees, and a loan at ${percent(n('loan.rate'))} for up to ${plain(n('loan.years'))} years covers what they do not.`,
        `price.${place}`, 'loan.deposit', 'home.buyFees', 'loan.rate', 'loan.years', 'loan.maxShare',
      );
    }
    case 'sell':
      return said(`Selling costs about ${percent(n('home.sellFees'))} of the price, and you pay rent from then on.`, 'home.sellFees', `rent.${place}`);
    case 'smaller':
      return said(`About ${eur(n('act.smaller.cost'))} to move, and less space, which the results do not count.`, 'act.smaller.cost', 'act.smaller.rent');
    case 'moveOut':
      return {
        text: `About ${eur(n('act.smaller.cost'))} to move, then about ${eur(usualRentNow(view, ctx))} a month in rent, and energy and basic costs of your own.`,
        refs: [...numbers('act.smaller.cost', `rent.${place}`, ...(view.household.children.length > 0 ? (['rent.family'] as const) : []), 'cost.energy', 'cost.adult'), ...city('avgRentEur')],
      };
    case 'insulate':
      return said(`About ${eur(n('act.insulate.cost'))}, paid once.`, 'act.insulate.cost', 'act.insulate.energy');
    case 'child': {
      const { small, school, older, same } = childBill(ctx);
      return said(
        `About ${small} a month in basic costs${same ? '' : ` until the child is 6, ${school} until 15 and ${older} until 19`}, and hours of care: about ${plain(n('child.hoursWoman'))} a week for a mother and ${plain(n('child.hoursMan'))} for a father of a small child.`,
        'cost.adult', 'cost.child0to5', 'cost.child6to14', 'cost.child15to18', 'child.hoursWoman', 'child.hoursMan', 'child.payWoman', 'child.payMan',
      );
    }
    case 'marry':
      if (view.wedding === 'townHall') return said(`About ${eur(n('wedding.townHall'))} for a small wedding at the town hall. The usual one, about ${eur(n('wedding.cost'))} after what the guests give, is more than you can pay. What you cannot pay of it is owed.`, 'wedding.townHall', 'wedding.cost');
      return said(n('wedding.cost') < 2.5 ? 'In the middle, what the guests give covers the wedding.' : `About ${eur(n('wedding.cost'))} for the wedding, after what the guests give.`, 'wedding.cost');
    case 'separate':
    {
      const partner = view.people.find((p) => p.role === 'partner');
      const theirs = partner?.pay ?? 0;
      const owner = view.home.tenure === 'own' || view.home.tenure === 'loan';
      const withYou = view.people.some((p) => p.role === 'child' && p.lives === 'withYou');
      return said(
        [
          `What you two gained or came to owe together is halved${owner ? '; where your savings do not cover their half of the flat, it is sold and you rent' : ''}.`,
          theirs < 2.5 ? '' : ` Your partner's ${eur(theirs)} a month no longer comes in.`,
          withYou ? ` Children you have together live mostly with one of you: with their mother after ${plain(n('separation.childrenStayWoman'))} of 100 separations.` : '',
        ].join(''),
        'separation.under40', ...(owner ? ([`price.${place}`, 'home.sellFees'] as const) : []), ...(withYou ? (['separation.childrenStayWoman', 'separation.pays'] as const) : []),
      );
    }
    case 'together':
      return said(`About ${plain(n('act.together.hours'))} hours a week of your free time for as long as you do it; ${outOf('act.together.keepsUp')} still do after a year.`, 'act.together.hours', 'act.together.keepsUp', 'act.habit.keepsLater');
    case 'club':
      return said(`About ${plain(n('act.club.hours'))} hours a week of your free time for as long as you go; ${outOf('act.club.keepsUp')} still do after a year.`, 'act.club.hours', 'act.club.keepsUp', 'act.habit.keepsLater');
    case 'sport':
      return said(`About ${plain(n('act.sport.hours'))} hours a week of your free time for as long as you do it; ${outOf('act.sport.keepsUp')} still do after a year.`, 'act.sport.hours', 'act.sport.keepsUp', 'act.habit.keepsLater');
    case 'check':
      return said(`About ${eur(n('act.check.cost'))}.`, 'act.check.cost', 'act.check.illness');
    case 'save':
      return said(`Living on about ${percent(n('act.save.cut'))} less; ${outOf('act.save.keepsUp')} keep it going for a year.`, 'act.save.cut', 'act.save.keepsUp');
    case 'side':
      return said(
        `About ${eur(n('act.side.cost'))} to start and ${plain(n('act.side.hours'))} hours a week; ${plain(n('act.side.closes'))} of 100 such businesses close each year.`,
        'act.side.cost', 'act.side.hours', 'act.side.closes', 'act.side.income',
      );
    case 'abroad': {
      const { status, chance } = view.work;
      const works = status === 'student' || status === 'working' || (status === 'out' && chance !== 0) || partnerWorks(view);
      const owner = view.home.tenure === 'own' || view.home.tenure === 'loan';
      const letting = (usualRent(ctx, place, view.year) * n('act.abroad.letFlat')) / 100;
      return said(
        `About ${eur(n('act.abroad.cost'))} to move${jobsLeft(view, 'here')}, and distance from family and friends; ${works ? `${outOf('act.abroad.job')} have work there within the first months, ` : ''}basic costs there are about ${plain(n('act.abroad.living'))} times as high, and housing, often shared or smaller, costs about ${plain(n('act.abroad.rent'))} times the average rent here${owner ? `, while letting your flat here brings in about ${eur(letting)} a month on average and its costs go on` : ''}.`,
        'act.abroad.cost', ...(works ? (['act.abroad.job'] as const) : []), 'act.abroad.living', 'act.abroad.rent', ...(owner ? (['act.abroad.letFlat', `rent.${place}`] as const) : []), 'family.abroad', 'friends.abroad',
      );
    }
    case 'back':
      return said(`About ${eur(n('act.back.cost'))}${jobsLeft(view, 'there').replace(', ', ', and ')}.`, 'act.back.cost', 'act.back.pay', 'jobFind.year');
    case 'hobby':
      return said(`About ${eur(n('act.hobby.cost'))} and ${plain(n('act.hobby.hours'))} hours a week of your free time for a year; ${outOf('act.hobby.keepsUp')} keep it up.`, 'act.hobby.cost', 'act.hobby.hours', 'act.hobby.keepsUp');
    case 'care': {
      const works = view.work.status === 'working';
      const hours = careHoursId(works);
      const already = view.people.some((p) => p.needsHelp === 'you');
      const takes = already
        ? 'No more hours in this model: people were asked for all their hours of care together.'
        : `About ${plain(n(hours))} hours a week in the middle, for as long as your ${needsHelp(view, id)} lives and you live here; one in ten people give ${plain(ctx.numbers[hours].high)} or more. You have ${plain(view.free)} free hours a week now${view.free < n(hours) ? '; where it takes more than that, free time is counted as none' : ''}.`;
      return said(`${takes}${works ? ` ${outOf('act.care.stopsWork')} with a job stop working because of it, and look for no work while they help.` : ''}`, hours, ...(already ? [] : (['time.personal'] as const)), ...(works ? (['act.care.stopsWork'] as const) : []));
    }
    case 'payCare': {
      const { own, mid, high } = helpBill(view, ctx);
      return { text: `About ${own === undefined ? `${eur(mid)} a month in the middle and ${eur(high)} or more for one in ten` : `${eur(own)} a month`}, after your ${needsHelp(view, id)}'s own pension, for as long as they live and you can pay for it; it follows pay in the city.`, refs: [...numbers('act.payCare.cost'), ...city('gdpPerPerson')] };
    }
  }
}

/** Price of a flat for this household in the neighbourhood they live in, or in another one. */
export const flatPrice = (view: LifeView, ctx: LifeContext, place: PlaceId = view.home.place): number =>
  usualPrice(ctx, place, view.year, homeSize(ctx, view.household.children.length > 0));

/** Usual rent of a flat for this household in the neighbourhood they live in, or in another one. */
export const usualRentNow = (view: LifeView, ctx: LifeContext, place: PlaceId = view.home.place): number =>
  usualRent(ctx, place, view.year, view.household.children.length > 0);

/** The average trip to work each way from a neighbourhood, in minutes. */
export const tripFrom = (place: PlaceId, ctx: LifeContext, year: Year): number =>
  Math.max(0, ctx.world.commuteMinutes[Math.max(0, Math.min(ctx.world.commuteMinutes.length - 1, year - FIRST_YEAR))] + ctx.numbers[`commute.${place}`].mid);

export type MoveNumbers = {
  /** 'rent': a month; 'price': what the flat costs. */
  what: 'rent' | 'price';
  /** Of the home they have, and of the same kind of home there. */
  here: number;
  there: number;
  /** Minutes to work each way, on average. */
  tripHere: number;
  tripThere: number;
  /** Paid once: the move of a tenant, or the costs of selling and buying of an owner. */
  oneOff: number;
};

/** What a move to another neighbourhood changes for this person now, before rounding. Living abroad or with parents: usual rents. */
export function moveNumbers(to: PlaceId, view: LifeView, ctx: LifeContext): MoveNumbers {
  const n = (x: LifeNumberId) => ctx.numbers[x].mid;
  const { place, tenure, worth, cost } = view.home;
  const trips = { tripHere: tripFrom(place, ctx, view.year), tripThere: tripFrom(to, ctx, view.year) };
  if (worth !== undefined && !view.abroad) {
    const there = (worth * n(`price.${to}`)) / n(`price.${place}`);
    return { what: 'price', here: worth, there, ...trips, oneOff: (worth * n('home.sellFees') + there * n('home.buyFees')) / 100 };
  }
  const here = tenure === 'rent' && !view.abroad ? cost : usualRentNow(view, ctx);
  return { what: 'rent', here, there: (here * n(`rent.${to}`)) / n(`rent.${place}`), ...trips, oneOff: n('act.smaller.cost') };
}

const moveSources = (what: MoveNumbers['what'], from: PlaceId, to: PlaceId): LifeNumberId[] => (from === to ? [`${what}.${to}`] : [`${what}.${from}`, `${what}.${to}`]);

function moveCosts(to: PlaceId, view: LifeView, ctx: LifeContext): Said {
  const m = moveNumbers(to, view, ctx);
  const { place, owned } = view.home;
  const sources = moveSources(m.what, place, to);
  if (m.what === 'rent') return { text: `About ${eur(m.oneOff)} to move, then about ${eur(m.there)} a month in rent.`, refs: [...numbers('act.smaller.cost', ...sources), ...city('avgRentEur')] };
  const owed = m.here * (1 - owned / 100);
  return {
    text: `About ${eur(m.oneOff)} in costs to sell your flat and buy one there${owed >= 2.5 ? `, and what you owe on it, about ${eur(owed)}, is paid off first` : ''}; what the sale leaves and your savings go into it, and a loan at ${percent(ctx.numbers['loan.rate'].mid)} covers what they do not.`,
    refs: [...numbers('home.sellFees', 'home.buyFees', ...sources, 'home.priceFollowsRent', 'loan.rate', 'loan.deposit', 'loan.years', 'loan.maxShare', 'loan.maxAge'), ...city('avgRentEur')],
  };
}

/** The rent or price there and the trip to work, each compared with today's. */
function moveWhy(to: PlaceId, view: LifeView, ctx: LifeContext): Said {
  const m = moveNumbers(to, view, ctx);
  const { place, tenure } = view.home;
  const [here, there] = [eur(m.here), eur(m.there)];
  const home =
    m.what === 'price' ? (here === there ? `The usual flat as large as yours costs about ${there} there, as it does in ${PLACE_NAMES[place]}` : `The usual flat as large as yours costs about ${there} there, and yours about ${here}`)
    : tenure !== 'rent' || view.abroad ? `The usual rent there is about ${there} a month${here === there ? ', as' : `, and ${here}`} in ${PLACE_NAMES[place]}`
    : here === there ? `Your rent would stay at about ${there} a month`
    : `Your rent would be about ${there} a month, not ${here}`;
  // The trip means nothing to someone whose working life is over.
  const { status, chance } = view.work;
  const travels = status !== 'retired' && !(status === 'out' && chance === 0);
  const [tripHere, tripThere] = [plain(m.tripHere), plain(m.tripThere)];
  const trip = !travels ? '' : tripHere === tripThere ? `; the average trip to work takes ${tripThere} minutes each way, as from ${PLACE_NAMES[place]}` : `; the average trip to work takes ${tripThere} minutes each way, not ${tripHere}`;
  const commutes: LifeNumberId[] = place === to ? [`commute.${to}`] : [`commute.${place}`, `commute.${to}`];
  return {
    text: `${home}${trip}.`,
    refs: [...numbers(...moveSources(m.what, place, to), ...(travels ? commutes : [])), ...city('avgRentEur', ...(travels ? ['commuteMinutes'] : []))],
  };
}

/** Why it comes up now: one sentence with a number of this person or the city. */
export function actionWhy(id: ActionId, view: LifeView, ctx: LifeContext, year: Year): Said {
  const w = ctx.world;
  const i = Math.max(0, Math.min(w.rent.length - 1, year - FIRST_YEAR));
  const n = (x: LifeNumberId) => ctx.numbers[x]?.mid ?? 0;
  const said = (text: string, ...refs: Ref[][]): Said => ({ text, refs: refs.flat() });
  const { place } = view.home;
  if (isMove(id)) return moveWhy(placeOf(id), view, ctx);
  switch (id) {
    case 'course':
    case 'switch': {
      const kind = view.work.kind;
      const tasks = `Machines do ${percent(w.tasksAutomated[i])} of work tasks in the city`;
      return kind
        ? said(`${tasks}; in ${KIND_WORDS[kind]} they could take over about ${percent(n(`exposure.${kind}`))}.`, city('tasksAutomatedShare'), numbers(`exposure.${kind}`))
        : said(`${tasks}.`, city('tasksAutomatedShare'));
    }
    case 'raise':
      return said(`Your pay is ${eur(view.work.pay)} a month, and unemployment in the city is ${percent(w.unemployment[i])}.`, city('unemployment'));
    case 'fourday':
    case 'together':
      return said(`You have ${plain(view.free)} free hours a week.`, numbers('time.personal', 'time.work'));
    case 'remote':
      // The trip to work is Bucharest's; none is known for life abroad.
      if (view.abroad) return said(`People who work from home part of the week do so about ${plain(n('act.remote.days'))} days a week.`, numbers('act.remote.days'));
      return said(`The average trip to work from ${PLACE_NAMES[place]} takes ${plain(tripFrom(place, ctx, year))} minutes each way.`, numbers(`commute.${place}`), city('commuteMinutes'));
    case 'buy':
      return view.home.tenure === 'rent'
        ? said(`You pay about ${eur(view.home.cost)} a month in rent.`, numbers(`rent.${place}`), city('avgRentEur'))
        : said(`The average rent in the city is ${eur(w.rent[i])} a month.`, city('avgRentEur'));
    case 'sell':
    case 'smaller':
      return said(`${describe('home', view).detail}.`, numbers(`rent.${place}`, 'cost.energy'), city('avgRentEur'));
    case 'moveOut': {
      // Without the children's part: those costs go on after a move. A budget lowers both parts alike.
      const { living, maintenanceOut = 0, helpPaid = 0, childrenCost = 0, studyCost = 0 } = view.money;
      const cost = living - maintenanceOut - helpPaid - childrenCost - studyCost;
      if (view.home.wasParents) return said(`Living in the home that was your parents' costs you about ${eur(cost + view.money.home + view.money.energy)} a month.`, numbers('cost.ownHome', 'cost.energy', 'cost.adult'));
      return said(`Living with ${theirParents(view)} costs you about ${eur(cost)} a month.`, numbers('cost.withParents'));
    }
    case 'insulate':
      return said(`Your energy bill is about ${eur(view.money.energy)} a month.`, numbers('cost.energy'), city('energyPriceIndex'));
    case 'marry':
    case 'separate': {
      const years = view.people.find((p) => p.role === 'partner')?.memory?.years;
      return said(years === undefined ? 'You live with your partner.' : years < 1 ? 'You have lived together for less than a year.' : `You have lived together for ${years} ${years === 1 ? 'year' : 'years'}.`, numbers(...(id === 'marry' ? ([`share.married.no${ageGroup(view.age)}`, 'odds.separate.married.no'] as const) : (['separation.under40', 'separation.over40'] as const))));
    }
    case 'child': {
      const mother = view.household.motherAge ?? view.age;
      const conceive = conceiveId(mother);
      return said(`Of 100 couples ${mother === view.age ? 'your age' : `with a mother of ${plain(mother)}`} who try, about ${plain(n(conceive))} have a child within about a year.`, numbers(conceive));
    }
    case 'club':
      return said(`${percent(w.loneliness[i])} of people in the city often feel lonely.`, city('lonelinessShare'));
    case 'sport':
    case 'check': {
      if (view.health.ill) return said('You already have a long-lasting illness, and in this model it changes nothing about that.', numbers(`act.${id}.illness`));
      const illness = illnessId(view.age);
      return said(`Of 100 people your age, about ${plain(n(illness))} get a long-lasting illness in a year.`, numbers(illness));
    }
    case 'save':
    case 'side':
      return said(isShort(view.money.left) ? `You are about ${eur(view.money.left)} short each month.` : `You have about ${eur(view.money.left)} left each month.`, numbers('cost.adult'));
    case 'abroad': {
      const { status, chance, pay } = view.work;
      // Retired, or too ill to work: pay there is not for them, and a pension does not change with the move.
      if (status === 'retired' || (status === 'out' && chance === 0)) {
        const living = plain(n('act.abroad.living'));
        return said(pay < 2.5 ? `Basic costs in western Europe are about ${living} times as high as here.` : `Your ${eur(pay)} a month would stay the same in western Europe, where basic costs are about ${living} times as high.`, numbers('act.abroad.living'));
      }
      return said(`A Romanian who works full time in western Europe typically gets about ${eur(n('act.abroad.typicalPay') * (1 + n('act.abroad.payGrowth') / 100) ** i)} net a month, in euros of 2026.`, numbers('act.abroad.typicalPay', 'act.abroad.payGrowth'));
    }
    case 'back':
      return said(`Abroad you ${isShort(view.money.left) ? `are about ${eur(view.money.left)} short` : `have about ${eur(view.money.left)} left`} each month.`, numbers('act.abroad.living', 'act.abroad.rent'));
    case 'hobby':
      return said(`Of 100 people who start such a course, about ${plain(n('act.hobby.keepsUp'))} keep it up for a year.`, numbers('act.hobby.keepsUp'));
    case 'care':
    case 'payCare': {
      const p = parentFor(view, id);
      return said(p ? `Your ${p.role}, ${p.age}, needs help every day, and ${p.needsHelp === 'none' ? 'in this model nobody is counted as giving it' : p.needsHelp === 'you' ? 'you give it yourself now' : 'you pay for it now'}.` : 'It is for a parent who needs help every day.', numbers('help.given'));
    }
  }
}
