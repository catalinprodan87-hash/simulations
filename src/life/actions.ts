/* What the reader can choose in a year: whether it is possible, its name, what it costs and why it comes up now. */
import { FIRST_YEAR, type Year } from '../data/years';
import { KIND_WORDS, whyNot } from './engine/act';
import { conceiveId, illnessId } from './engine/chances';
import { stateAt } from './engine/run';
import { describe } from './meters';
import { ACTION_IDS, type ActionId, type LifeNumberId } from './numbers';
import type { Choices, Life, LifeContext, LifeView, Ref } from './types';
import { city, eur, isShort, numbers, percent, plain } from './words';

export type ActionOption = { id: ActionId; possible: boolean; reason?: string; /** The numbers behind the reason. */ reasonRefs?: Ref[] };

/** Every action of the simulation (dropped ones left out), with a reason when it is not possible for this person this year. */
export function optionsIn(life: Life, ctx: LifeContext, choices: Choices, year: Year): ActionOption[] {
  const { run, state } = stateAt(life, ctx, choices, year);
  return ACTION_IDS.filter((id) => !ctx.dropped.has(id)).map((id) => {
    const no = whyNot(run, state, id);
    return no === null ? { id, possible: true } : { id, possible: false, reason: no.text, reasonRefs: no.refs };
  });
}

export function actionTitle(id: ActionId, view: LifeView): string {
  switch (id) {
    case 'course': return 'Take an evening course in digital skills';
    case 'switch': return view.work.status === 'out' ? 'Look for work that machines can do less of' : 'Move to work that machines can do less of';
    case 'raise': return 'Look for a better-paid job';
    case 'fourday': return 'Ask for a four-day week';
    case 'remote': return 'Ask to work from home';
    case 'buy': return 'Buy a flat';
    case 'sell': return 'Sell your flat and rent';
    case 'smaller': return 'Move to a cheaper flat nearby';
    case 'moveOut': return 'Move out to a rented flat';
    case 'insulate': return 'Insulate your flat';
    case 'child': return 'Try for a child';
    case 'together': return view.abroad ? 'Call family one evening a week' : 'Keep one evening a week for family';
    case 'club': return 'Join a neighbourhood club';
    case 'sport': return 'Run or exercise twice a week';
    case 'check': return 'Get a full health check';
    case 'save': return 'Keep a budget';
    case 'side': return 'Start a small business on the side';
    case 'abroad': return 'Move to western Europe';
    case 'back': return 'Move back to Bucharest';
    case 'hobby': return 'Take a hobby course';
  }
}

type Said = { text: string; refs: Ref[] };

/** What it costs in money, time, risk or closeness. */
export function actionCosts(id: ActionId, view: LifeView, ctx: LifeContext): Said {
  const n = (x: LifeNumberId) => ctx.numbers[x]?.mid ?? 0;
  const said = (text: string, ...ids: LifeNumberId[]): Said => ({ text, refs: numbers(...ids) });
  const outOf = (x: LifeNumberId) => `${plain(n(x))} of 100 people`;
  switch (id) {
    case 'course':
      return said(`About ${eur(n('act.course.cost'))} and ${plain(n('act.course.hours'))} hours a week for a year; ${outOf('act.course.finish')} finish it.`, 'act.course.cost', 'act.course.hours', 'act.course.finish');
    case 'switch': {
      const pay = n('act.switch.pay');
      return said(
        `${outOf('act.switch.works')} manage it within a year; the middle change in pay is ${pay < 0 ? '-' : '+'}${percent(pay)}, and a new job is easier to lose in its first year.`,
        'act.switch.works', 'act.switch.pay', 'act.raise.newJobRisk',
      );
    }
    case 'raise':
      return said(
        `${outOf('act.raise.works')} get one within a year; the risk of losing the job is ${plain(n('act.raise.newJobRisk'))} times as high in the first year${view.work.fourDay || view.work.remote ? ', and the new job is five days a week on site' : ''}.`,
        'act.raise.works', 'act.raise.newJobRisk', 'act.raise.hours',
      );
    case 'fourday':
      return said(`A fifth of your pay, about ${eur(view.work.pay / 5)} a month; ${outOf('act.fourday.works')} who ask get it.`, 'act.fourday.works');
    case 'remote':
      return said(`Less contact with people at work; ${outOf('act.remote.works')} who ask get it.`, 'act.remote.works', 'act.remote.friends', 'act.remote.days');
    case 'buy': {
      const price = flatPrice(view, ctx);
      return said(
        `A flat costs about ${eur(price)}: at least ${eur((price * n('loan.deposit')) / 100)} of your own, ${eur((price * n('home.buyFees')) / 100)} in fees, and a loan at ${percent(n('loan.rate'))} for up to ${plain(n('loan.years'))} years.`,
        'home.price', 'loan.deposit', 'home.buyFees', 'loan.rate', 'loan.years', 'loan.maxShare',
      );
    }
    case 'sell':
      return said(`Selling costs about ${percent(n('home.sellFees'))} of the price, and you pay rent from then on.`, 'home.sellFees', 'rent.titan');
    case 'smaller':
      return said(`About ${eur(n('act.smaller.cost'))} to move, and less space, which the results do not count.`, 'act.smaller.cost', 'act.smaller.rent');
    case 'moveOut':
      return {
        text: `About ${eur(n('act.smaller.cost'))} to move, then about ${eur(usualRentNow(view, ctx))} a month in rent, and energy and basic costs of your own.`,
        refs: [...numbers('act.smaller.cost', 'rent.titan', ...(view.household.children.length > 0 ? (['rent.family'] as const) : []), 'cost.energy', 'cost.adult'), ...city('avgRentEur')],
      };
    case 'insulate':
      return said(`About ${eur(n('act.insulate.cost'))}, paid once.`, 'act.insulate.cost', 'act.insulate.energy');
    case 'child':
      return said(
        `About ${eur((n('cost.adult') * n('cost.child')) / 100)} a month in basic costs, and hours of care: about ${plain(n('child.hoursWoman'))} a week for a mother and ${plain(n('child.hoursMan'))} for a father of a small child.`,
        'cost.adult', 'cost.child', 'child.hoursWoman', 'child.hoursMan', 'child.payWoman', 'child.payMan',
      );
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
      const works = status === 'student' || status === 'working' || (status === 'out' && chance !== 0);
      const owner = view.home.tenure === 'own' || view.home.tenure === 'loan';
      const letting = (ctx.world.rent[view.year - FIRST_YEAR] * n('rent.titan') * n('act.abroad.letFlat')) / 10000;
      return said(
        `About ${eur(n('act.abroad.cost'))} to move${status === 'working' ? ', your job here' : ''}, and distance from family and friends; ${works ? `${outOf('act.abroad.job')} have work there within the first months, ` : ''}basic costs there are about ${plain(n('act.abroad.living'))} times as high, and housing, often shared or smaller, costs about ${plain(n('act.abroad.rent'))} times the average rent here${owner ? `, while letting your flat here brings in about ${eur(letting)} a month on average and its costs go on` : ''}.`,
        'act.abroad.cost', ...(works ? (['act.abroad.job'] as const) : []), 'act.abroad.living', 'act.abroad.rent', ...(owner ? (['act.abroad.letFlat', 'rent.titan'] as const) : []), 'family.abroad', 'friends.abroad',
      );
    }
    case 'back':
      return said(`About ${eur(n('act.back.cost'))}${view.work.status === 'working' ? ', and your job there' : ''}.`, 'act.back.cost', 'act.back.pay', 'jobFind.year');
    case 'hobby':
      return said(`About ${eur(n('act.hobby.cost'))} and ${plain(n('act.hobby.hours'))} hours a week of your free time for a year; ${outOf('act.hobby.keepsUp')} keep it up.`, 'act.hobby.cost', 'act.hobby.hours', 'act.hobby.keepsUp');
  }
}

export function flatPrice(view: LifeView, ctx: LifeContext): number {
  const n = (x: LifeNumberId) => ctx.numbers[x].mid;
  const { rent } = ctx.world;
  const family = view.household.children.length > 0 ? 1 + n('home.family') / 100 : 1;
  return n('home.price') * family * (1 + (n('home.priceFollowsRent') / 100) * (rent[view.year - FIRST_YEAR] / rent[0] - 1));
}

/** Usual rent of a flat in the neighbourhood for this household. */
export function usualRentNow(view: LifeView, ctx: LifeContext): number {
  const n = (x: LifeNumberId) => ctx.numbers[x].mid;
  return ((ctx.world.rent[view.year - FIRST_YEAR] * n('rent.titan')) / 100) * (view.household.children.length > 0 ? 1 + n('rent.family') / 100 : 1);
}

/** Why it comes up now: one sentence with a number of this person or the city. */
export function actionWhy(id: ActionId, view: LifeView, ctx: LifeContext, year: Year): Said {
  const w = ctx.world;
  const i = Math.max(0, Math.min(w.rent.length - 1, year - FIRST_YEAR));
  const n = (x: LifeNumberId) => ctx.numbers[x]?.mid ?? 0;
  const said = (text: string, ...refs: Ref[][]): Said => ({ text, refs: refs.flat() });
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
      return said(`The average trip to work takes ${plain(w.commuteMinutes[i])} minutes each way.`, city('commuteMinutes'));
    case 'buy':
      return view.home.tenure === 'rent'
        ? said(`You pay about ${eur(view.home.cost)} a month in rent.`, numbers('rent.titan'), city('avgRentEur'))
        : said(`The average rent in the city is ${eur(w.rent[i])} a month.`, city('avgRentEur'));
    case 'sell':
    case 'smaller':
      return said(`${describe('home', view).detail}.`, numbers('rent.titan', 'cost.energy'), city('avgRentEur'));
    case 'moveOut': {
      // Without the children's part: those costs go on after a move. A budget lowers both parts alike.
      const adults = n('cost.withParents') * (view.household.partner ? 2 : 1);
      const children = (n('cost.adult') * n('cost.child') * view.household.children.length) / 100;
      const cost = ((view.money.living - (view.money.maintenanceOut ?? 0)) * adults) / (adults + children);
      return said(`Living with your parents costs you about ${eur(cost)} a month.`, numbers('cost.withParents'));
    }
    case 'insulate':
      return said(`Your energy bill is about ${eur(view.money.energy)} a month.`, numbers('cost.energy'), city('energyPriceIndex'));
    case 'child': {
      const conceive = conceiveId(view.age);
      return said(`Of 100 couples your age who try, about ${plain(n(conceive))} have a child within about a year.`, numbers(conceive));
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
  }
}
