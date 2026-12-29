/*
 * What moves each thing that matters, for "Where does this come from?": the numbers of the model, and in plain words what the
 * reader answered themselves. `lived` holds every year from 2026 to the one on show.
 */
import type { LifeNumberId } from '../../life/numbers';
import type { Character, LifeView, Matter, Ref } from '../../life/types';
import { illnessId } from '../../life/engine/chances';
import { city, eur, numbers } from '../../life/words';

export type Traced = { refs: Ref[]; lines: string[] };

const when = <T>(yes: boolean, ...items: T[]): T[] => (yes ? items : []);
const ids = (yes: boolean, ...list: LifeNumberId[]) => numbers(...when(yes, ...list));

/** The rent or loan payment they told us still counts: they have not moved since 2026. */
function ownAnswer(lived: LifeView[], { homePay, home }: Character): boolean {
  if (homePay === undefined) return false;
  if (home === 'rent') return lived.every((v) => v.home.tenure === 'rent' && !v.abroad);
  return home === 'loan' && lived.every((v) => v.home.tenure === 'loan');
}

/** What housing and energy cost a month. */
function housing(lived: LifeView[], c: Character): Traced {
  const view = lived[lived.length - 1];
  const { abroad, home: { tenure, spot }, household: { children } } = view;
  if (tenure === 'parents' && !abroad) return { refs: numbers('cost.withParents'), lines: [] };
  const own = ownAnswer(lived, c);
  const owner = tenure === 'own' || tenure === 'loan';
  const today = c.home === 'loan' && lived.every((v) => v.home.tenure === 'loan');
  return {
    lines: when(
      own,
      tenure === 'rent'
        ? `Your rent is your own answer: about ${eur(c.homePay!)} a month in 2026. It moves with rents in the city${spot === 'cheaper' ? ', and the move to a cheaper flat lowered it' : ''}.`
        : `Your loan payment is your own answer: about ${eur(c.homePay!)} a month in 2026. It is fixed in lei, so inflation makes it smaller.`,
    ),
    refs: [
      ...ids(tenure === 'rent' && !abroad && !own, `rent.${view.home.place}`, ...when<LifeNumberId>(children.length > 0, 'rent.family')),
      ...ids(tenure === 'rent' && !abroad && own && spot === 'cheaper', 'act.smaller.rent'),
      ...ids(tenure === 'loan' && !own, `price.${view.home.place}`, 'loan.rate', ...(today ? (['loan.leftToday', 'loan.yearsLeft'] as const) : (['loan.deposit', 'loan.years'] as const))),
      ...ids(tenure === 'loan', 'cost.inflation'),
      ...ids(owner, 'cost.ownHome'),
      ...ids(abroad, 'act.abroad.rent', ...when<LifeNumberId>(owner, 'act.abroad.letFlat', `rent.${view.home.place}`)),
      ...ids(true, 'cost.energy'),
      // Rents and energy abroad stay as they are in 2026.
      ...((tenure === 'rent' && !abroad) || (owner && abroad) ? city('avgRentEur') : []),
      ...(abroad ? [] : city('energyPriceIndex')),
    ],
  };
}

const growthId = (age: number): LifeNumberId => (age < 30 ? 'pay.growthUnder30' : age < 45 ? 'pay.growth30to44' : 'pay.growth45plus');

/** The money of a month: what comes in, housing, energy and basic costs. */
export function moneyRefs(lived: LifeView[], c: Character): Traced {
  const view = lived[lived.length - 1];
  const { status, side, kind } = view.work;
  const { partner, children } = view.household;
  const { abroad } = view;
  const here = status === 'working' && !abroad;
  const withParents = view.home.tenure === 'parents' && !abroad;
  const home = housing(lived, c);
  return {
    lines: home.lines,
    refs: [
      ...ids(here, 'pay.growthPass', growthId(view.age), 'pay.yearLuck', 'pay.aiDrag', ...when<LifeNumberId>(!!kind, `exposure.${kind!}`)),
      ...ids(status === 'working' && abroad, 'act.abroad.typicalPay', 'act.abroad.payGrowth', 'act.abroad.payPass', 'pay.countryAverage', 'act.abroad.paySpread'),
      ...ids(status === 'out', 'pay.benefit', 'pay.benefitMonths'),
      ...ids(status === 'retired', 'pay.pensionShare', 'pay.pensionGrowthPass'),
      ...ids(side, 'act.side.income'),
      ...home.refs,
      ...ids(!withParents || children.length > 0, 'cost.adult'),
      ...ids(partner && !withParents, 'cost.secondAdult'),
      ...ids(children.length > 0, 'cost.child'),
      ...ids(abroad, 'act.abroad.living'),
      ...(here ? city('gdpPerPerson', 'tasksAutomatedShare') : []),
    ],
  };
}

function workRefs(lived: LifeView[], c: Character): Ref[] {
  const view = lived[lived.length - 1];
  const { status, kind, chance } = view.work;
  switch (status) {
    case 'student': return numbers('student.finishAge', 'jobFind.firstJob');
    case 'retired': return numbers('retire.ageMan', 'retire.ageWoman2026', 'retire.ageWoman2035', 'pay.pensionShare');
    case 'out': {
      if (!chance) return numbers('illness.stopWork');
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
        ...ids(cared && woman, 'child.hoursWoman'),
        ...ids(cared && man, 'child.hoursMan'),
        ...ids(cared && !children.some((k) => k < 7), 'child.olderShare'),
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
