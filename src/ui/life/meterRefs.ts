/* Which numbers move each thing that matters, for "Where does this come from?". */
import type { LifeNumberId } from '../../life/numbers';
import type { Character, LifeView, Matter, Ref } from '../../life/types';
import { illnessId } from '../../life/engine/chances';
import { city, numbers } from '../../life/words';

const when = (yes: boolean, ...ids: LifeNumberId[]): LifeNumberId[] => (yes ? ids : []);

/** The money of a month: what comes in, housing, energy and basic costs. */
export function moneyRefs(view: LifeView): Ref[] {
  const { status, side } = view.work;
  const { partner, children } = view.household;
  const { tenure } = view.home;
  return [
    ...numbers(
      ...when(status === 'working', 'pay.growthPass', 'pay.yearLuck'),
      ...when(status === 'out', 'pay.benefit', 'pay.benefitMonths'),
      ...when(status === 'retired', 'pay.pensionShare', 'pay.pensionGrowthPass'),
      ...when(side, 'act.side.income'),
      ...when(view.abroad, 'act.abroad.typicalPay', 'pay.countryAverage', 'act.abroad.payPass', 'act.abroad.paySpread', 'act.abroad.living', 'act.abroad.rent'),
      ...when(tenure === 'rent' || view.abroad, 'rent.titan'),
      ...when(tenure === 'loan', 'loan.rate', 'loan.years', 'loan.yearsLeft', 'home.price'),
      ...when(tenure === 'own' || tenure === 'loan', 'cost.ownHome'),
      ...when(tenure === 'parents' && !view.abroad, 'cost.withParents'),
      ...when(tenure !== 'parents' || view.abroad, 'cost.energy'),
      'cost.adult',
      ...when(partner, 'cost.secondAdult'),
      ...when(children.length > 0, 'cost.child'),
    ),
    ...city(...(status === 'student' ? [] : ['gdpPerPerson']), ...(tenure === 'rent' || view.abroad ? ['avgRentEur'] : []), ...(tenure === 'parents' && !view.abroad ? [] : ['energyPriceIndex'])),
  ];
}

export function meterRefs(matter: Matter, view: LifeView, { gender }: Character): Ref[] {
  const housework = numbers(...when(gender !== 'man', 'time.houseworkWoman'), ...when(gender !== 'woman', 'time.houseworkMan'));
  const care = numbers(...when(view.household.children.length > 0 && gender !== 'man', 'child.hoursWoman'), ...when(view.household.children.length > 0 && gender !== 'woman', 'child.hoursMan'));
  switch (matter) {
    case 'money': return moneyRefs(view);
    case 'work': {
      const { status, kind } = view.work;
      if (status === 'student') return numbers('student.finishAge');
      if (status === 'retired') return numbers('retire.ageMan', 'retire.ageWoman2026', 'retire.ageWoman2035', 'pay.pensionShare');
      if (status === 'out') return [...numbers(...(view.abroad ? (['act.abroad.job'] as const) : (['jobFind.year', 'jobFind.later', ...when(view.age >= 50, 'jobFind.over50'), 'jobFind.unemploymentPass'] as const))), ...(view.abroad ? [] : city('unemployment'))];
      return [
        ...numbers(
          'jobLoss.base',
          ...when(view.age < 30, 'jobLoss.under30'),
          ...when(view.age >= 50, 'jobLoss.over50'),
          kind === 'public' || kind === 'education' || kind === 'care' ? 'jobLoss.public' : 'jobLoss.private',
          ...(kind ? ([`exposure.${kind}`] as const) : []),
          'jobLoss.aiPass',
          'jobLoss.unemploymentPass',
        ),
        ...city('unemployment', 'tasksAutomatedShare'),
      ];
    }
    case 'time': {
      const busy = view.work.status === 'working' || view.work.status === 'student';
      return [...numbers('time.personal'), ...housework, ...numbers(...when(busy, 'time.work'), ...when(view.work.remote, 'act.remote.days'), ...when(view.work.side, 'act.side.hours')), ...care, ...(busy ? city('commuteMinutes') : [])];
    }
    case 'home':
      return view.home.tenure === 'rent'
        ? [...numbers('rent.titan', 'cost.energy'), ...city('avgRentEur', 'energyPriceIndex')]
        : view.home.tenure === 'parents'
          ? numbers('cost.withParents')
          : [...numbers('home.price', 'home.priceFollowsRent', ...when(view.home.tenure === 'loan', 'loan.rate', 'loan.years', 'loan.yearsLeft', 'loan.leftToday'), 'cost.ownHome', 'cost.energy'), ...city('avgRentEur', 'energyPriceIndex')];
    case 'health': return [...numbers(illnessId(view.age), 'illness.women', 'illness.airPass'), ...city('airQualityPm25')];
    case 'family':
      return numbers('family.start', ...when(view.household.partner, 'family.partner'), ...when(view.household.children.length > 0, 'family.child'), ...when(view.abroad, 'family.abroad'), 'level.fade');
    case 'friends': return [...numbers('friends.start', 'friends.perFreeHour', 'friends.lonelinessPass', ...when(view.abroad, 'friends.abroad'), 'level.fade'), ...city('lonelinessShare')];
    case 'learning': return numbers('learning.start', 'level.fade');
    case 'safety': return [...numbers('safety.start', 'safety.conflictPass', 'safety.savings'), ...city('conflictIntensity')];
  }
}
