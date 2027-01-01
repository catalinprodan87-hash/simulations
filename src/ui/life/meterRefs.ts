/*
 * What moves each thing that matters, for "Where does this come from?": the numbers of the model, and in plain words what the
 * reader answered themselves. `lived` holds every year from 2026 to the one on show.
 */
import { LIFE_NUMBERS, PLACE_NAMES, isMove, type ActionId, type LifeNumberId, type PlaceId } from '../../life/numbers';
import type { Character, LifeView, Matter, Person, PersonId, Ref, YearRecord } from '../../life/types';
import { illnessId } from '../../life/engine/chances';
import { careHoursId, childCostId, savedIds } from '../../life/engine/money';
import { CHILD_GROWN } from '../../life/engine/state';
import { city, eur, numbers } from '../../life/words';
import { doneOf } from './Did';
import { pensionsFromAbroad } from './lifeWords';

export type Traced = { refs: Ref[]; lines: string[] };

const when = <T>(yes: boolean, ...items: T[]): T[] => (yes ? items : []);
const ids = (yes: boolean, ...list: LifeNumberId[]) => numbers(...when(yes, ...list));

/** They still pay off the loan of 2026: a flat bought since then has a loan of its own. */
const firstLoan = (lived: LifeView[], c: Character) => c.home === 'loan' && lived.every((v) => v.home.tenure === 'loan' && v.home.spot === 'start');

/** The rent or loan payment they told us still counts. A tenant's goes along to another neighbourhood, in proportion to its rents. */
function ownAnswer(lived: LifeView[], c: Character): boolean {
  if (c.homePay === undefined) return false;
  if (c.home === 'rent') return lived.every((v) => v.home.tenure === 'rent' && !v.abroad);
  return firstLoan(lived, c);
}

/** What became of the rent or loan payment they told us, as far as it still says something about today's. */
function answerWords(lived: LifeView[], c: Character): string[] {
  if (c.homePay === undefined) return [];
  const { abroad, home: { tenure, place, ...home } } = lived[lived.length - 1];
  const told = `about ${eur(c.homePay)} a month in 2026`;
  if (!ownAnswer(lived, c)) {
    return when(tenure === 'loan' && c.home === 'loan', `The payment you told us, ${told}, was for your loan of that time. This is a new one, from when you bought your flat in ${PLACE_NAMES[place]}.`);
  }
  if (tenure === 'loan') return [`Your loan payment is your own answer: ${told}. It is fixed in lei, so inflation makes it smaller.`];
  if (abroad) return [];
  const cheaper = home.cheaper ? ', and the move to a cheaper flat lowered it' : '';
  if (place === c.place) return [`Your rent is your own answer: ${told}. It moves with rents in the city${cheaper}.`];
  const [first, now] = [PLACE_NAMES[c.place], PLACE_NAMES[place]];
  return [`Your rent starts from your own answer: ${told}, in ${first}. For ${now} it is changed in proportion to the usual rents in ${first} and ${now}. It moves with rents in the city${cheaper}.`];
}

/** The neighbourhoods in which they owned a flat that was sold to pay for the one of today, in order. */
function soldIn(lived: LifeView[]): PlaceId[] {
  const { place, tenure } = lived[lived.length - 1].home;
  if (tenure !== 'loan') return [];
  let from = lived.length - 1;
  while (from > 0 && (lived[from - 1].home.tenure === 'loan' || lived[from - 1].home.tenure === 'own')) from--;
  return [...new Set(lived.slice(from).map((v) => v.home.place))].filter((p) => p !== place);
}

/** What housing and energy cost a month. */
function housing(lived: LifeView[], c: Character): Traced {
  const view = lived[lived.length - 1];
  const { abroad, home: { tenure, cheaper, wasParents }, household: { children } } = view;
  if (tenure === 'parents' && !wasParents && !abroad) return { refs: numbers('cost.withParents'), lines: [] };
  const own = ownAnswer(lived, c);
  const owner = tenure === 'own' || tenure === 'loan';
  const today = firstLoan(lived, c);
  const sold = soldIn(lived);
  return {
    lines: answerWords(lived, c),
    refs: [
      ...ids(tenure === 'rent' && !abroad && !own, `rent.${view.home.place}`, ...when<LifeNumberId>(children.length > 0, 'rent.family')),
      ...ids(tenure === 'rent' && !abroad && own && view.home.place !== c.place, `rent.${c.place}`, `rent.${view.home.place}`),
      ...ids(tenure === 'rent' && !abroad && cheaper === true, 'act.smaller.rent'),
      ...ids(tenure === 'loan' && !own, `price.${view.home.place}`, 'loan.rate', ...(today ? (['loan.leftToday', 'loan.yearsLeft'] as const) : (['loan.deposit', 'loan.years', ...sold.map((p) => `price.${p}` as const), ...when<LifeNumberId>(sold.length > 0, 'home.sellFees', 'home.buyFees')] as const))),
      ...ids(tenure === 'loan', 'cost.inflation'),
      ...ids(owner || wasParents === true, 'cost.ownHome'),
      ...ids(abroad, 'act.abroad.rent', ...when<LifeNumberId>(owner, 'act.abroad.letFlat', `rent.${view.home.place}`)),
      ...ids(true, 'cost.energy'),
      // Rents and energy abroad stay as they are in 2026.
      ...((tenure === 'rent' && !abroad) || (owner && abroad) ? city('avgRentEur') : []),
      ...(abroad ? [] : city('energyPriceIndex')),
    ],
  };
}

const growthId = (age: number): LifeNumberId => (age < 30 ? 'pay.growthUnder30' : age < 45 ? 'pay.growth30to44' : 'pay.growth45plus');

/** What a parent living apart pays, for as many children as these. */
const maintenanceIds = (children: number): LifeNumberId[] => (['separation.oneChild', 'separation.twoChildren', 'separation.threeChildren'] as const).slice(0, Math.max(1, children));
const childrenOf = (view: LifeView, at: (lives: Person['lives']) => boolean) => view.people.filter((p) => p.role === 'child' && at(p.lives)).length;

/** The money of a month: what comes in, housing, energy and basic costs. */
export function moneyRefs(lived: LifeView[], c: Character): Traced {
  const view = lived[lived.length - 1];
  const { status, side, kind, chance, pensionThere } = view.work;
  const { partner, children, partnerPensionThere } = view.household;
  const { abroad } = view;
  const here = status === 'working' && !abroad;
  const withParents = view.home.tenure === 'parents' && !view.home.wasParents && !abroad;
  const home = housing(lived, c);
  // Stopped by an illness: a pension before its time, with the years here only. What was earned abroad waits for retirement age.
  const stopped = status === 'out' && chance === 0;
  const workedThere = lived.some((v) => v.abroad && v.work.status === 'working');
  const fromAbroad = pensionsFromAbroad(view);
  const grown = (does: Person['does']) => view.people.some((p) => p.role === 'child' && p.age >= CHILD_GROWN && p.lives === 'withYou' && p.does === does);
  return {
    lines: [
      ...home.lines,
      ...when(stopped && workedThere, 'You also worked abroad. That part of your pension is paid from retirement age on, so it is not in this money yet.'),
      ...fromAbroad,
    ],
    refs: [
      ...ids(here, 'pay.growthPass', growthId(view.age), 'pay.yearLuck', 'pay.aiDrag', ...when<LifeNumberId>(!!kind, `exposure.${kind!}`)),
      ...ids(status === 'working' && abroad, 'act.abroad.typicalPay', 'act.abroad.payGrowth', 'act.abroad.payPass', 'pay.countryAverage', 'act.abroad.paySpread'),
      ...ids(status === 'out' && !stopped, 'pay.benefit', 'pay.benefitMonths'),
      ...ids(status === 'retired' || stopped, 'pay.pensionShare', 'pay.pensionGrowthPass'),
      ...ids(((status === 'retired' || stopped) && workedThere) || !!partnerPensionThere, 'pay.pensionYears'),
      ...ids(!!pensionThere || !!partnerPensionThere, 'pay.pensionYearAbroad', 'act.abroad.typicalPay'),
      ...ids(side, 'act.side.income'),
      ...home.refs,
      ...ids(!withParents || children.length > 0 || !!view.money.studyCost, 'cost.adult'),
      ...ids((partner && !withParents) || grown('out'), 'cost.secondAdult'),
      ...numbers(...new Set(children.filter((k) => k < CHILD_GROWN).map(childCostId))),
      ...ids(grown('student'), 'grown.studyCost'),
      ...ids(!!view.money.studyCost, 'grown.studyCostAway'),
      ...ids(grown('working'), 'grown.homeCost'),
      ...ids(!!view.money.helpPaid, 'act.payCare.cost'),
      ...ids(!!view.money.maintenanceOut, ...maintenanceIds(childrenOf(view, (l) => l !== 'withYou'))),
      ...ids(!!view.money.maintenanceIn, ...maintenanceIds(childrenOf(view, (l) => l === 'withYou'))),
      ...ids(abroad, 'act.abroad.living'),
      ...(here ? city('gdpPerPerson', 'tasksAutomatedShare') : []),
    ],
  };
}

const BILLS: LifeNumberId[] = ['bill.food', 'bill.building', 'bill.services', 'bill.home', 'bill.culture', 'bill.clothes', 'bill.health', 'bill.heating', 'bill.electricity', 'bill.gas'];
const views = (records: YearRecord[]) => records.map((r) => r.view);
/** A change that worked, and how things stood when it had. */
const did = (records: YearRecord[], id: ActionId) => records.filter((r) => doneOf(r).some((d) => d.id === id && d.result === 'worked')).pop()?.view;
/** What a change costs once, where that has a number of its own. */
const onceId = (id: ActionId): LifeNumberId | undefined => {
  const cost = isMove(id) || id === 'moveOut' ? 'act.smaller.cost' : `act.${id}.cost`;
  return cost in LIFE_NUMBERS ? (cost as LifeNumberId) : undefined;
};

/** A month line by line, as the Money panel shows it: also what each bill is a share of, a budget, an insulated flat, and what becomes of the money left. */
export function monthRefs(records: YearRecord[], c: Character): Traced {
  const lived = views(records);
  const view = lived[lived.length - 1];
  const { saves, plan = 'usual', left, bills } = view.money;
  const { lines, refs } = moneyRefs(lived, c);
  const warm = did(records, 'insulate');
  const { place, spot } = view.home;
  const sameFlat = warm !== undefined && !view.abroad && lived.filter((v) => v.year >= warm.year).every((v) => v.home.place === place && v.home.spot === spot);
  return {
    lines: [
      ...lines,
      ...when(bills !== undefined, `What basic costs and energy are for is an average for Bucharest: the same shares for everyone.${view.abroad ? ' None were found for life abroad, so they stand in there.' : ''}`),
    ],
    refs: [
      ...refs,
      ...ids(bills !== undefined, ...BILLS),
      ...ids(did(records, 'save') !== undefined, 'act.save.cut'),
      ...ids(sameFlat, 'act.insulate.energy'),
      ...ids(left >= 2.5, ...savedIds(plan)),
      ...ids(saves.back > 0, 'loan.maxShare', 'loan.debtRate'),
    ],
  };
}

/** What a plan for saving comes to, before it is chosen. `littleLeft`: one of them leaves so little for extras that low mood is spoken of. */
export const planRefs = (view: LifeView, littleLeft = false): Traced => ({
  lines: [
    '“Most people” are 8 of 10: one in ten save less with this plan, and one in ten more.',
    'A plan to save no more than you usually do is counted as kept. Of a larger plan people keep a part, and nobody is counted as saving less than usual because they planned more. Both are our assumptions.',
    'In the studies, people with a goal saved about a third to double as much as before. Here a plan to save half or three quarters raises what most people save by more than that, so the difference between the plans is the least certain part.',
    ...when(littleLeft, 'The studies are about people who have little money. For people who save much by choice, the number for low mood may be too high.'),
  ],
  refs: ids(true, 'plan.kept', 'cost.savedShare', ...when<LifeNumberId>(view.money.saves.back > 0, 'loan.maxShare', 'loan.debtRate'), ...when<LifeNumberId>(littleLeft, 'spare.line', 'odds.low.spare.little')),
});

/** The twelve months before the year on show: the months at both ends of them, and what became of the money. */
export function lastYearRefs(records: YearRecord[], c: Character): Traced {
  const now = records[records.length - 1];
  const before = records.slice(0, -1);
  const { flow } = now;
  if (!flow || before.length === 0) return { refs: [], lines: [] };
  const [a, b] = [monthRefs(before, c), monthRefs(records, c)];
  const once = doneOf(now).filter((d) => d.result !== 'notPossible').flatMap((d) => onceId(d.id) ?? []);
  // A wedding, chosen or answered: which one it was stands beside it.
  const wedding = now.events.flatMap((e) => e.refs).flatMap((r) => ('number' in r && r.number.startsWith('wedding.') ? [r.number] : []));
  return {
    lines: [
      'The months of a year are counted one by one, with what changed during it, such as a job lost or found. The numbers below are those behind the month before it and the month after it.',
      ...new Set([...a.lines, ...b.lines]),
    ],
    refs: [
      ...a.refs, ...b.refs,
      ...ids(flow.oneOff > 0, ...once, ...wedding),
      ...ids(flow.saved + flow.extras > 0, ...savedIds(records[records.length - 2].view.money.plan ?? 'usual')),
      ...ids(flow.fromSavings > 0, 'savings.realReturn'),
      ...ids((flow.fromFamily ?? 0) > 0, 'support.given'),
      ...ids(flow.paidBack > 0 || (flow.interest ?? 0) > 0, 'loan.maxShare', 'loan.debtRate'),
      ...ids(flow.borrowed > 0 || flow.without > 0, 'cost.leastShare', 'loan.debtLimit'),
    ],
  };
}

/** Every month from 2026 to the year on show, and what is saved of them. */
export function yearsRefs(records: YearRecord[], c: Character): Traced {
  const all = records.map((_, i) => monthRefs(records.slice(0, i + 1), c));
  return { lines: [...new Set(all.flatMap((t) => t.lines))], refs: [...all.flatMap((t) => t.refs), ...numbers('savings.realReturn')] };
}

/** What the children cost, or one of them, in every year from 2026 to the one on show. */
export function childrenRefs(records: YearRecord[], only?: PersonId): Traced {
  const abroad = records.some((r) => r.view.abroad);
  const budget = did(records, 'save') !== undefined;
  const found = records.flatMap(({ view }) =>
    view.people.filter((p) => p.role === 'child' && p.cost && (!only || p.id === only)).flatMap((p): LifeNumberId[] => {
      // Maintenance is a share of pay; for a student it can come beside the costs of their studies.
      const owed = view.money.maintenanceOut && p.lives !== 'withYou' ? maintenanceIds(childrenOf(view, (l) => l !== 'withYou')) : [];
      if (p.lives === 'withYou') return ['cost.adult', p.age < CHILD_GROWN ? childCostId(p.age) : p.does === 'student' ? 'grown.studyCost' : p.does === 'working' ? 'grown.homeCost' : 'cost.secondAdult'];
      return p.lives === 'own' && p.does === 'student' ? ['cost.adult', 'grown.studyCostAway', ...owed] : owed;
    }),
  );
  return {
    lines: [
      'The cost of a year is twelve times the month shown for it. The state child allowance is taken off already.',
      'It is an estimate. It leaves out what a bigger home costs and the pay lost by caring for a child.',
      ...when(found.some((id) => id.startsWith('separation.')), 'Maintenance is a share of your pay, for all the children it is paid for together.'),
    ],
    refs: numbers(...new Set([...found, ...when<LifeNumberId>(abroad, 'act.abroad.living'), ...when<LifeNumberId>(budget, 'act.save.cut')])),
  };
}

function workRefs(lived: LifeView[], c: Character): Ref[] {
  const view = lived[lived.length - 1];
  const { status, kind, chance } = view.work;
  switch (status) {
    case 'student': return numbers('student.finishAge', 'jobFind.firstJob');
    case 'retired': return numbers('retire.ageMan', 'retire.ageWoman2026', 'retire.ageWoman2035', 'pay.pensionShare');
    case 'out': {
      if (!chance) return numbers(chance === null ? 'act.care.stopsWork' : 'illness.stopWork');
      // A graduate looks for a first job, unless they moved to another country meanwhile and look anew there.
      const first = c.work === 'student' && lived.every((v) => v.work.status !== 'working' && !v.abroad);
      return [
        ...numbers(first ? 'jobFind.firstJob' : 'jobFind.year', 'jobFind.later', ...when<LifeNumberId>(view.age >= 50, 'jobFind.over50'), 'jobFind.unemploymentPass'),
        ...city('unemployment'),
      ];
    }
    case 'working':
      return [
        ...numbers(
          'jobLoss.base',
          ...when<LifeNumberId>(view.age < 30, 'jobLoss.under30'),
          ...when<LifeNumberId>(view.age >= 50, 'jobLoss.over50'),
          kind === 'public' || kind === 'education' || kind === 'care' ? 'jobLoss.public' : 'jobLoss.private',
          ...when<LifeNumberId>(!!kind, `exposure.${kind!}`),
          'jobLoss.aiPass',
          'jobLoss.unemploymentPass',
        ),
        ...city('unemployment', 'tasksAutomatedShare'),
      ];
  }
}

export function meterRefs(matter: Matter, lived: LifeView[], c: Character): Traced {
  const view = lived[lived.length - 1];
  const { children, partner } = view.household;
  const { abroad } = view;
  const plain = (refs: Ref[], ...lines: string[]): Traced => ({ refs, lines });
  switch (matter) {
    case 'money': {
      const { refs, lines } = moneyRefs(lived, c);
      return plain([...refs, ...numbers('cost.savedShare', 'savings.realReturn')], ...lines);
    }
    case 'work': return plain(workRefs(lived, c));
    case 'time': {
      const busy = view.work.status === 'working' || view.work.status === 'student';
      const [woman, man] = [c.gender !== 'man', c.gender !== 'woman'];
      const cared = children.some((k) => k < 18);
      return plain([
        ...numbers('time.personal'),
        ...ids(woman, 'time.houseworkWoman'),
        ...ids(man, 'time.houseworkMan'),
        ...ids(busy, 'time.work'),
        ...ids(view.work.remote, 'act.remote.days'),
        ...ids(view.work.side, 'act.side.hours'),
        ...ids(view.people.some((p) => p.needsHelp === 'you'), careHoursId(view.work.status === 'working')),
        ...ids(cared && woman, 'child.hoursWoman'),
        ...ids(cared && man, 'child.hoursMan'),
        ...ids(cared && !children.some((k) => k < 7), 'child.olderShare'),
        // Abroad the average of Bucharest stands in for the trip.
        ...ids(busy && !abroad, `commute.${view.home.place}`),
        ...(busy ? city('commuteMinutes') : []),
      ]);
    }
    case 'home': {
      const { refs, lines } = housing(lived, c);
      const loan = view.home.tenure === 'loan';
      // What is left of the loan follows from the payment they gave and the years a loan of today still runs.
      return plain([...refs, ...ids(loan && ownAnswer(lived, c), `price.${view.home.place}`, 'loan.rate', 'loan.yearsLeft'), ...ids(loan, 'home.priceFollowsRent'), ...(loan && !abroad ? city('avgRentEur') : [])], ...lines);
    }
    case 'health':
      if (c.ill) return plain([], 'You told us that you have a long-lasting illness. In this model it stays.');
      return plain(
        [...numbers(illnessId(view.age), 'illness.women', 'illness.airPass'), ...city('airQualityPm25')],
        ...when(c.ill === undefined, 'You did not say whether you have a long-lasting illness, so none is assumed in 2026.'),
      );
    case 'family':
      return plain([...numbers('family.start'), ...ids(partner, 'family.partner'), ...ids(children.length > 0, 'family.child'), ...ids(abroad, 'family.abroad'), ...numbers('level.fade')]);
    case 'friends': return plain([...numbers('friends.start', 'friends.perFreeHour', 'friends.lonelinessPass'), ...ids(abroad, 'friends.abroad'), ...numbers('level.fade'), ...city('lonelinessShare')]);
    case 'learning': return plain(numbers('learning.start', 'level.fade'));
    case 'safety': return plain([...numbers('safety.start', 'safety.conflictPass', 'safety.savings'), ...city('conflictIntensity')]);
  }
}
