/*
 * Plausible TEST values for every number of the life model: [low, middle, high]. They are not researched and are never shown.
 * The real ones are in public/simulations/<id>/life.json.
 */
import { readFileSync } from 'node:fs';
import { FUTURE_IDS, type FutureId, type IndicatorSeries, type LifeData, type LifeNumber, type SimulationData } from '../../src/data/schema';
import { ODDS_NUMBERS, SHARE_NUMBERS, type OddsId, type ShareId } from '../../src/life/factors';
import { LIFE_NUMBER_IDS, type ActionId, type LifeNumberId } from '../../src/life/numbers';
import { lifeContext } from '../../src/life/world';
import type { Character, LifeContext } from '../../src/life/types';

/** Neutral: nobody's odds differ, and no world leaves its future. A test that is about them sets its own. */
const NEUTRAL = Object.fromEntries([...Object.keys(SHARE_NUMBERS).map((id) => [id, [20, 20, 20]]), ...Object.keys(ODDS_NUMBERS).map((id) => [id, [1, 1, 1]])]) as Record<ShareId | OddsId, [number, number, number]>;

export const TEST_VALUES: Record<LifeNumberId, [number, number, number]> = {
  ...NEUTRAL,
  // Nothing of it happens, so that the kept lives of earlier versions still come out the same. A test that is about it sets its own.
  ...(Object.fromEntries(LIFE_NUMBER_IDS.filter((id) => /^(ends|moment)\./.test(id)).map((id) => [id, [0, 0, 0]])) as Record<Extract<LifeNumberId, `ends.${string}` | `moment.${string}`>, [number, number, number]>),
  'answer.time.hours': [2, 3, 5], 'answer.counsel.hours': [0.3, 0.5, 1], 'answer.counsel.cost': [300, 600, 1200], 'answer.lessons.cost': [60, 120, 250], 'answer.school.hours': [0.2, 0.4, 0.8], 'wedding.cost': [0, 4000, 12000], 'wedding.townHall': [400, 1000, 2500], 'act.marry.effect': [1, 1.6, 2.4],
  'grown.workLeft': [30, 42, 55], 'grown.studyWithBaby': [0.2, 0.35, 0.6], 'spare.line': [40, 80, 150], 'world.recessionRents': [-12, -7, -3], 'world.recessionHomes': [-30, -19, -8], 'world.recessionHomeYears': [2, 4, 6],
  'support.given': [100, 600, 2000], 'couple.sameSchooling': [30, 45, 70], 'world.drift': [0, 0, 0], 'world.recessionRate': [0, 0, 0], 'world.recessionUnemployment': [30, 50, 80], 'world.recessionGdp': [-8, -5, -3], 'world.recessionYears': [1, 2, 4], 'world.energyRate': [0, 0, 0], 'world.energyPrice': [20, 40, 80], 'world.energyYears': [1, 2, 3],
  'pay.office': [750, 1150, 2000], 'pay.tech': [1300, 2300, 4200], 'pay.trades': [600, 900, 1500], 'pay.transport': [600, 900, 1500], 'pay.care': [750, 1200, 2200], 'pay.education': [750, 1050, 1500], 'pay.services': [520, 720, 1200], 'pay.public': [850, 1250, 2000],
  'pay.countryAverage': [980, 1000, 1020], 'pay.womenGap': [2, 4, 9], 'pay.pensionShare': [35, 45, 55], 'pay.pensionGrowthPass': [0, 40, 60], 'pay.pensionFrozen': [5, 12, 25], 'pay.pensionYears': [33, 35, 38], 'pay.pensionYearAbroad': [1.7, 2.2, 2.5], 'pay.minimum': [500, 520, 540], 'pay.benefit': [200, 260, 350], 'pay.benefitMonths': [6, 9, 12], 'pay.growthPass': [40, 65, 90], 'pay.growthUnder30': [1, 2.5, 4], 'pay.growth30to44': [0, 1, 2], 'pay.growth45plus': [-1, -0.3, 0.5], 'pay.starter': [-35, -25, -15], 'pay.aiDrag': [-4, -1.5, 1], 'pay.yearLuck': [-8, 0, 9],
  'exposure.office': [40, 55, 70], 'exposure.tech': [30, 45, 60], 'exposure.trades': [10, 18, 28], 'exposure.transport': [15, 28, 45], 'exposure.care': [10, 20, 30], 'exposure.education': [12, 24, 35], 'exposure.services': [20, 32, 45], 'exposure.public': [30, 45, 55],
  'jobLoss.base': [1.5, 2.5, 4], 'jobLoss.under30': [1.2, 1.6, 2], 'jobLoss.over50': [0.7, 0.9, 1.1], 'jobLoss.public': [0.2, 0.35, 0.6], 'jobLoss.private': [1.1, 1.2, 1.3], 'jobLoss.unemploymentPass': [5, 8, 12], 'jobLoss.aiPass': [0, 8, 20],
  'jobFind.year': [45, 58, 70], 'jobFind.later': [20, 32, 45], 'jobFind.firstJob': [55, 70, 80], 'jobFind.over50': [0.5, 0.65, 0.8], 'jobFind.unemploymentPass': [3, 5, 8], 'jobFind.payChange': [-25, -4, 12], 'student.finishAge': [22, 23, 25], 'retire.ageMan': [65, 65, 65], 'retire.ageWoman2026': [62.5, 62.8, 63], 'retire.ageWoman2035': [65, 65, 65],
  'cost.adult': [320, 420, 560], 'cost.secondAdult': [50, 60, 70], 'cost.leastShare': [55, 70, 85],
  // The same at every age, as when one number stood for all of them, so that the kept lives of versions 1 and 2 still come out the same.
  'cost.child0to5': [30, 40, 55], 'cost.child6to14': [30, 40, 55], 'cost.child15to18': [30, 40, 55],
  'bill.food': [35, 45, 55], 'bill.home': [10, 15, 20], 'bill.services': [12, 17, 22], 'bill.clothes': [4, 6, 9], 'bill.health': [3, 5, 8], 'bill.culture': [3, 5, 8], 'bill.building': [5, 7, 10],
  'bill.heating': [30, 40, 50], 'bill.electricity': [35, 45, 55], 'bill.gas': [10, 15, 20], 'plan.kept': [20, 60, 95],
  'cost.energy': [60, 85, 120], 'cost.ownHome': [50, 75, 120], 'cost.withParents': [120, 200, 300], 'cost.savedShare': [10, 35, 70], 'cost.inflation': [2.5, 3.2, 4.5], 'savings.realReturn': [-1, 0.3, 1.5],
  'rent.aviatiei': [105, 118, 130], 'rent.obor': [85, 95, 105], 'rent.titan': [75, 82, 90], 'rent.berceni': [68, 76, 85], 'rent.rahova': [58, 66, 75], 'rent.drumul-taberei': [70, 79, 88],
  'price.aviatiei': [135000, 162000, 195000], 'price.obor': [100000, 121000, 145000], 'price.titan': [85000, 102000, 125000], 'price.berceni': [78000, 94000, 112000], 'price.rahova': [66000, 80000, 96000], 'price.drumul-taberei': [82000, 99000, 118000],
  'commute.aviatiei': [-10, -6, -2], 'commute.obor': [-8, -5, -2], 'commute.titan': [-3, 1, 5], 'commute.berceni': [0, 4, 8], 'commute.rahova': [2, 7, 12], 'commute.drumul-taberei': [0, 5, 10],
  'rent.family': [10, 20, 35], 'home.family': [20, 35, 50], 'home.priceFollowsRent': [50, 80, 110], 'home.buyFees': [2, 3.5, 5], 'home.sellFees': [1.5, 3, 5],
  'loan.deposit': [15, 15, 25], 'loan.rate': [5, 6, 7.5], 'loan.years': [25, 28, 30], 'loan.maxShare': [40, 40, 45], 'loan.maxAge': [65, 70, 75], 'loan.leftToday': [35, 50, 65], 'loan.yearsLeft': [12, 17, 22], 'loan.debtRate': [8, 10.5, 14], 'loan.debtLimit': [3, 6, 12],
  'illness.under30': [0.4, 0.7, 1.2], 'illness.30to44': [0.7, 1.1, 1.8], 'illness.45to59': [1.6, 2.4, 3.5], 'illness.60plus': [3, 4.6, 7], 'illness.now18to44': [1, 2.5, 6], 'illness.now45to64': [12.5, 17.8, 27], 'illness.now65plus': [54, 63, 75], 'illness.women': [1, 1.08, 1.15], 'illness.airPass': [1, 3, 7], 'illness.payLoss': [3, 15, 40], 'illness.stopWork': [10, 18, 28],
  'death.illUnder65': [1.9, 2.5, 3.5], 'death.ill65plus': [1.4, 1.8, 2.2],
  'death.man18to29': [0.7, 0.9, 1.1], 'death.man30to44': [1.7, 2, 2.4], 'death.man45to59': [7, 8, 9], 'death.man60to69': [21, 24, 27], 'death.man70to79': [46, 50, 55], 'death.man80plus': [125, 135, 150], 'death.man90plus': [240, 260, 290],
  'death.woman18to29': [0.2, 0.3, 0.4], 'death.woman30to44': [0.6, 0.8, 1], 'death.woman45to59': [2.7, 3.2, 3.7], 'death.woman60to69': [9, 10.5, 12], 'death.woman70to79': [25, 29, 33], 'death.woman80plus': [105, 115, 125], 'death.woman90plus': [220, 240, 260],
  'parents.motherOlder': [25, 27, 29], 'parents.fatherOlder': [28, 30, 33],
  'separation.under40': [1.2, 2, 3], 'separation.over40': [0.5, 0.8, 1.2], 'separation.childrenStayWoman': [75, 84, 90], 'separation.oneChild': [20, 25, 25], 'separation.twoChildren': [28, 33, 33], 'separation.threeChildren': [40, 50, 50],
  'conceive.under30': [75, 82, 88], 'conceive.30to34': [68, 75, 82], 'conceive.35to39': [55, 63, 72], 'conceive.40to44': [25, 35, 45],
  'child.hoursWoman': [18, 25, 32], 'child.hoursMan': [8, 12, 16], 'child.olderShare': [25, 35, 50], 'child.payWoman': [-30, -18, -8], 'child.payMan': [-3, 0, 4],
  'time.personal': [73, 77, 81], 'time.work': [38, 40, 42], 'time.houseworkWoman': [15, 19, 24], 'time.houseworkMan': [6, 9, 13],
  'family.start': [40, 50, 60], 'family.partner': [8, 14, 20], 'family.child': [3, 6, 10], 'family.abroad': [-20, -12, -5], 'friends.start': [45, 55, 65], 'friends.perFreeHour': [0.1, 0.3, 0.6], 'friends.lonelinessPass': [-1.5, -0.8, -0.3], 'friends.abroad': [-20, -12, -5],
  'learning.start': [30, 40, 50], 'safety.start': [55, 65, 75], 'safety.conflictPass': [-3, -1.5, -0.5], 'safety.savings': [2, 6, 10], 'level.fade': [15, 25, 40],
  'little.money': [25, 40, 60], 'little.work': [0.5, 1, 2], 'little.time': [0.5, 1, 2], 'little.home': [2, 5, 10], 'little.health': [0.5, 1, 2], 'little.level': [1, 2, 4],
  'ordinary.birthUnder30': [8, 11, 14], 'ordinary.birth30to34': [9, 12, 15], 'ordinary.birth35to39': [4, 6, 8], 'ordinary.birth40to44': [0.6, 1.1, 1.8], 'ordinary.birthFirst': [1.2, 1.5, 1.8], 'ordinary.birthSecond': [0.8, 1.1, 1.4], 'ordinary.birthThird': [0.1, 0.3, 0.5], 'ordinary.partnerUnder40': [6, 9, 13], 'ordinary.partnerOver40': [1, 2, 3.5], 'ordinary.partnerOver60': [0.3, 0.7, 1.2], 'ordinary.partnerWorks': [72, 78, 83], 'ordinary.jobChange': [4, 7, 10], 'ordinary.buy': [2, 3.5, 5], 'ordinary.leaveParents': [5, 12, 25], 'ordinary.abroadUnder40': [0.8, 1.5, 2.5], 'ordinary.abroadOver40': [0.2, 0.4, 0.7], 'ordinary.abroadOver60': [0.05, 0.15, 0.3], 'ordinary.course': [1, 2, 4],
  'act.course.cost': [400, 900, 1800], 'act.course.hours': [4, 6, 9], 'act.course.finish': [45, 65, 80], 'act.course.pay': [-2, 3, 9], 'act.course.jobLoss': [-15, -6, 0], 'act.course.learning': [4, 8, 14],
  'act.switch.works': [20, 35, 50], 'act.switch.pay': [-30, -8, 12], 'act.raise.works': [30, 45, 60], 'act.raise.pay': [-5, 8, 22], 'act.raise.hours': [-3, 0.5, 5], 'act.fourday.works': [15, 30, 50],
  'act.remote.works': [35, 50, 65], 'act.remote.days': [1.5, 2.5, 3.5], 'act.remote.friends': [-3, -1, 0], 'act.smaller.rent': [-25, -18, -10], 'act.smaller.cost': [300, 500, 900], 'act.insulate.cost': [2000, 3500, 6000], 'act.insulate.energy': [-35, -20, -8],
  'act.together.hours': [2.5, 3, 4], 'act.together.keepsUp': [40, 55, 70], 'act.together.family': [0, 4, 9], 'act.habit.keepsLater': [75, 85, 92], 'act.club.hours': [1.5, 2.5, 4], 'act.club.keepsUp': [45, 60, 75], 'act.club.friends': [0, 5, 11],
  'act.sport.hours': [2, 3, 4], 'act.sport.keepsUp': [35, 50, 60], 'act.sport.illness': [-25, -14, -5], 'act.check.cost': [150, 300, 600], 'act.check.illness': [-3, 0, 3], 'act.save.keepsUp': [25, 40, 55], 'act.save.cut': [-10, -5, -1],
  'act.side.cost': [1000, 2500, 6000], 'act.side.hours': [8, 12, 18], 'act.side.closes': [10, 15, 22], 'act.side.income': [-40, 120, 500],
  'act.hobby.cost': [250, 450, 800], 'act.hobby.hours': [2, 3, 5], 'act.hobby.keepsUp': [40, 55, 70], 'act.hobby.learning': [2, 6, 11],
  'act.abroad.cost': [1500, 2800, 5000], 'act.abroad.job': [40, 45, 55], 'act.abroad.typicalPay': [1700, 2100, 2500], 'act.abroad.payGrowth': [0, 0.3, 0.8], 'act.abroad.payPass': [30, 50, 70], 'act.abroad.paySpread': [-25, 0, 35], 'act.abroad.living': [1.3, 1.5, 1.7], 'act.abroad.rent': [0.9, 1.3, 1.9], 'act.abroad.letFlat': [20, 45, 65], 'act.abroad.returns': [3, 6, 10], 'act.back.cost': [600, 1500, 3000], 'act.back.pay': [-8, 4, 16],
  'separation.pays': [20, 50, 80],
  'partner.olderMan': [2, 3, 4],
  'grown.study': [45, 55, 65], 'grown.studyYears': [1, 4, 6], 'grown.studyCost': [45, 60, 80], 'grown.studyCostAway': [80, 105, 140], 'grown.homeCost': [-30, 10, 35], 'grown.work19to24': [70, 78, 84], 'grown.work25to29': [82, 88, 93], 'grown.abroad': [0.8, 1.5, 2.5],
  'grown.leave19to24': [4, 7, 11], 'grown.leave25to29': [9, 14, 20], 'grown.leave30plus': [5, 9, 14],
  'help.now65to74': [4, 7, 10], 'help.now75to84': [13, 18, 24], 'help.now85plus': [35, 42, 52], 'help.dies': [1.8, 2.4, 3], 'help.given': [20, 32, 45],
  'act.care.hoursJob': [3, 10, 24], 'act.care.hoursNoJob': [5, 18, 40], 'act.care.stopsWork': [1, 5, 10], 'act.payCare.cost': [0, 450, 900],
};

/** No chance events at all: what is left is the arithmetic. */
export const CALM = {
  'jobLoss.base': 0, 'illness.under30': 0, 'illness.30to44': 0, 'illness.45to59': 0, 'illness.60plus': 0, 'separation.under40': 0, 'separation.over40': 0,
  'ordinary.partnerUnder40': 0, 'ordinary.partnerOver40': 0, 'ordinary.partnerOver60': 0, 'ordinary.leaveParents': 0, 'act.abroad.payGrowth': 0, 'pay.yearLuck': 0, 'pay.growthUnder30': 0, 'pay.growth30to44': 0, 'pay.growth45plus': 0, 'pay.pensionFrozen': 0, 'pay.growthPass': 0, 'pay.aiDrag': 0, 'cost.savedShare': 50,
  'death.man18to29': 0, 'death.woman18to29': 0, 'death.man30to44': 0, 'death.woman30to44': 0, 'death.man45to59': 0, 'death.woman45to59': 0,
  'death.man60to69': 0, 'death.woman60to69': 0, 'death.man70to79': 0, 'death.woman70to79': 0, 'death.man80plus': 0, 'death.man90plus': 0, 'death.woman80plus': 0, 'death.woman90plus': 0,
  'savings.realReturn': 0,
  'partner.olderMan': 0, 'grown.leave19to24': 0, 'grown.leave25to29': 0, 'grown.leave30plus': 0, 'grown.abroad': 0, 'help.now65to74': 0, 'help.now75to84': 0, 'help.now85plus': 0,
} as const;

type Override = number | [number, number, number];
/** The test numbers as a data file, with some values replaced (one value sets low, middle and high). */
export function testLifeData(over: Partial<Record<LifeNumberId, Override>> = {}, dropped: ActionId[] = []): LifeData {
  return {
    numbers: LIFE_NUMBER_IDS.map((id): LifeNumber => {
      const o = over[id] ?? TEST_VALUES[id];
      const [low, mid, high] = typeof o === 'number' ? [o, o, o] : o;
      return { id, low, mid, high, confidence: 'speculative', assumption: 'a-life-test', note: 'Test value.' };
    }),
    droppedActions: dropped.map((id) => ({ id, reason: 'Test.' })),
  };
}

const series = (future: FutureId) =>
  JSON.parse(readFileSync(`public/simulations/mankind-2040/futures/${future}/indicators.json`, 'utf8')) as IndicatorSeries[];

/** The app's real futures, with only what the life model reads. */
export const testSim = {
  futures: Object.fromEntries(FUTURE_IDS.map((f) => [f, { indicators: series(f), headlines: [], characters: [], populationMix: [] }])),
} as unknown as SimulationData;

/** The same with how likely each future is, which a drawn world needs. */
const LIKELY: Record<FutureId, number> = { 'ai-boom': 40, fractured: 35, managed: 25 };
export const drawnSim = { ...testSim, manifest: { futures: FUTURE_IDS.map((id) => ({ id, title: id, likelihood: { percent: LIKELY[id], assumption: 'a' } })) } } as unknown as SimulationData;
export const drawnContext = (over: Partial<Record<LifeNumberId, Override>> = {}): LifeContext => lifeContext(drawnSim, testLifeData(over), 'drawn');

export const testContext = (future: FutureId, over: Partial<Record<LifeNumberId, Override>> = {}, dropped: ActionId[] = []): LifeContext =>
  lifeContext(testSim, testLifeData(over, dropped), future);

/** A future in which nothing in the city changes after 2026. */
export function flatContext(over: Partial<Record<LifeNumberId, Override>> = {}, dropped: ActionId[] = []): LifeContext {
  const ctx = testContext('managed', over, dropped);
  const world = Object.fromEntries(Object.entries(ctx.world).map(([k, v]) => [k, Array.isArray(v) ? v.map(() => v[0]) : v]));
  return { ...ctx, world: world as LifeContext['world'] };
}

export const person = (over: Partial<Character> = {}): Character => ({
  gender: 'woman', age: 35, work: 'office', pay: 1200, partner: false, partnerPay: 0, children: [], place: 'titan', home: 'rent', savings: 6000,
  matters: ['money', 'work', 'time'], ...over,
});

/**
 * The rule up to model 4: a first year with a new employer has `newJobRisk` times the risk of losing the job, and nobody told how
 * long they were in theirs. With these numbers the odds by tenure say the same, so lives made with that rule come out as they were.
 */
export const oldTenure = (newJobRisk: readonly [number, number, number]) => ({
  'odds.loseJob.tenure.under1': [...newJobRisk] as [number, number, number],
  'share.tenure.under1.under35': [0, 0, 0] as [number, number, number],
  'share.tenure.under1.35to54': [0, 0, 0] as [number, number, number],
  'share.tenure.under1.55plus': [0, 0, 0] as [number, number, number],
});
