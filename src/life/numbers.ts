/*
 * The personal numbers behind a calculated life (Your 2040). This list is the contract between the research
 * (public/simulations/<id>/life.json), the life model (src/life) and the data check: every id here must be in the
 * data file with a low, middle and high value, a confidence label and a source or an assumption.
 *
 * Money is in 2026 euros, after tax. City numbers (rent, unemployment, automation, energy...) are not here: they come
 * from the future's own indicators.
 *
 * spread
 *   'people'  low, middle and high are how people differ (about the 10th, 50th and 90th of 100 people).
 *             Each life draws its own value.
 *   'average' low and high say how unsure the average is. Every life uses the middle; the range is shown to the reader.
 */
import { ODDS_NUMBERS, SHARE_NUMBERS } from './factors';

export type Spread = 'people' | 'average';
export type NumberSpec = { unit: string; spread: Spread; what: string };

/** The neighbourhoods of Bucharest someone can live in, one in each sector (1 to 6, in this order). */
export const PLACE_IDS = ['aviatiei', 'obor', 'titan', 'berceni', 'rahova', 'drumul-taberei'] as const;
export type PlaceId = (typeof PLACE_IDS)[number];
export const PLACE_NAMES: Record<PlaceId, string> = {
  aviatiei: 'Aviației', obor: 'Obor', titan: 'Titan', berceni: 'Berceni', rahova: 'Rahova', 'drumul-taberei': 'Drumul Taberei',
};

/** The metro line that stops in each neighbourhood today; the data check compares it with the lines of the city map. */
export const PLACE_METRO: Record<PlaceId, string | undefined> = {
  aviatiei: 'M2', obor: 'M1', titan: 'M1', berceni: 'M2', rahova: undefined, 'drumul-taberei': 'M5',
};

/** People of Bucharest by sector, census of 2021 (source bucharest-sectors-census-2021), each sector counted as its neighbourhood here. */
export const SECTOR_PEOPLE: Record<PlaceId, number> = {
  aviatiei: 217367, obor: 291557, titan: 374737, berceni: 268018, rahova: 240288, 'drumul-taberei': 324994,
};

const avg = (unit: string, what: string): NumberSpec => ({ unit, spread: 'average', what });
const ppl = (unit: string, what: string): NumberSpec => ({ unit, spread: 'people', what });

const MONTH = '€ a month';
const YEARLY = '% a year';
const HOURS = 'hours a week';
const POINTS = 'points, 0 to 100';

/** The same number for each neighbourhood: 'rent.titan', 'rent.obor' and so on. */
const each = <K extends string>(kind: K, unit: string, what: (name: string) => string) =>
  Object.fromEntries(PLACE_IDS.map((p) => [`${kind}.${p}`, avg(unit, what(PLACE_NAMES[p]))])) as Record<`${K}.${PlaceId}`, NumberSpec>;

export const LIFE_NUMBERS = {
  // ---------------------------------------------------------------- pay
  'pay.office': ppl(MONTH, 'Net full-time pay in Bucharest, office and administration'),
  'pay.tech': ppl(MONTH, 'Net full-time pay in Bucharest, IT and engineering'),
  'pay.trades': ppl(MONTH, 'Net full-time pay in Bucharest, construction, repair and manufacturing'),
  'pay.transport': ppl(MONTH, 'Net full-time pay in Bucharest, transport and storage'),
  'pay.care': ppl(MONTH, 'Net full-time pay in Bucharest, health and social care'),
  'pay.education': ppl(MONTH, 'Net full-time pay in Bucharest, education'),
  'pay.services': ppl(MONTH, 'Net full-time pay in Bucharest, shops, hotels, restaurants and personal services'),
  'pay.public': ppl(MONTH, 'Net full-time pay in Bucharest, public administration'),
  'pay.countryAverage': avg('€', 'Median net pay a month in Romania, full time, 2026'),
  'pay.womenGap': avg('%', "How much lower women's average pay is than men's in Romania"),
  'pay.pensionShare': avg('%', 'First state pension as a share of the last net pay'),
  'pay.pensionGrowthPass': avg('%', 'Share of the growth in real pay that reaches pensions already being paid, in a year in which they are raised'),
  'pay.pensionFrozen': avg('%', "Chance in a year that pensions are not raised, so they lose that year's inflation"),
  'pay.pensionYears': avg('years', 'Years of work behind the average first state pension in Romania'),
  'pay.pensionYearAbroad': avg('%', 'Pension earned for each year worked in western Europe, as a share of the net pay there'),
  'pay.minimum': avg(MONTH, 'Net minimum wage of a full-time job in 2026'),
  'pay.benefit': avg(MONTH, 'Unemployment benefit'),
  'pay.benefitMonths': avg('months', 'How long unemployment benefit is paid'),
  'pay.growthPass': avg('%', 'Share of the growth in GDP per person that reaches real pay'),
  'pay.growthUnder30': avg(YEARLY, 'Real pay growth with experience under 30, on top of the growth in average pay (minus = slower than the average)'),
  'pay.growth30to44': avg(YEARLY, 'Real pay growth with experience at 30 to 44, on top of the growth in average pay (minus = slower than the average)'),
  'pay.growth45plus': avg(YEARLY, 'Real pay growth with experience from 45, on top of the growth in average pay (minus = slower than the average)'),
  'pay.starter': avg('%', 'Pay in the first year of work after studies, compared with the average for that kind of work (minus = lower)'),
  'pay.aiDrag': avg('%', 'Change in pay when tasks done by machines rise by 10 points, for each 100 points of exposure above the average of all work (below the average: the other way; minus = lower)'),
  'pay.yearLuck': ppl('%', "How one person's real pay moves in a year, compared with the average for that work (drawn afresh each year)"),
  'exposure.office': avg('%', 'Share of the tasks in office work that AI and machines could take over'),
  'exposure.tech': avg('%', 'Share of the tasks in IT and engineering work that AI and machines could take over'),
  'exposure.trades': avg('%', 'Share of the tasks in construction, repair and manufacturing work that AI and machines could take over'),
  'exposure.transport': avg('%', 'Share of the tasks in transport and storage work that AI and machines could take over'),
  'exposure.care': avg('%', 'Share of the tasks in health and social care work that AI and machines could take over'),
  'exposure.education': avg('%', 'Share of the tasks in education work that AI and machines could take over'),
  'exposure.services': avg('%', 'Share of the tasks in shop and service work that AI and machines could take over'),
  'exposure.public': avg('%', 'Share of the tasks in public administration work that AI and machines could take over'),

  // ---------------------------------------------------------------- keeping and finding work
  'jobLoss.base': avg(YEARLY, 'Employees in Bucharest or Romania who lose their job (not by choice)'),
  'jobLoss.under30': avg('times', 'Risk of losing the job under 30, compared with the average'),
  'jobLoss.over50': avg('times', 'Risk of losing the job from 50, compared with the average'),
  'jobLoss.public': avg('times', 'Risk of losing the job in public administration, education and health, compared with the average'),
  'jobLoss.private': avg('times', 'Risk of losing the job in work outside public administration, education and health, compared with the average'),
  'jobLoss.unemploymentPass': avg('%', 'Rise in the risk of losing the job when unemployment rises by 10% of its level (3.0 to 3.3)'),
  'jobLoss.aiPass': avg('%', 'Rise in the risk of losing the job when tasks done by machines rise by 10 points, for each 100 points of exposure above the average of all work (below the average: the other way)'),
  'jobFind.year': avg('%', 'People who lost a job and find work within a year'),
  'jobFind.later': avg(YEARLY, 'People out of work for a year or more who find work'),
  'jobFind.firstJob': avg('%', 'New graduates who find a first job within a year'),
  'jobFind.over50': avg('times', 'Chance of finding work from 50, compared with the average'),
  'jobFind.unemploymentPass': avg('%', 'Fall in the chance of finding work when unemployment rises by 10% of its level'),
  'jobFind.payChange': ppl('%', 'Pay in the new job after losing one, compared with the old one'),
  'student.finishAge': avg('years', 'Age at the end of university studies'),
  'retire.ageMan': avg('years', 'Legal retirement age, men'),
  'retire.ageWoman2026': avg('years', 'Legal retirement age, women, in 2026'),
  'retire.ageWoman2035': avg('years', 'Legal retirement age, women, from 2035'),

  // ---------------------------------------------------------------- costs
  'cost.adult': avg(MONTH, 'Basic living costs of the first adult, without rent, loan and energy'),
  'cost.secondAdult': avg('%', "A second adult's basic costs, as a share of the first's"),
  'cost.child0to5': avg('%', "Basic costs of a child of 0 to 5 after the state child allowance, as a share of the first adult's"),
  'cost.child6to14': avg('%', "Basic costs of a child of 6 to 14 after the state child allowance, as a share of the first adult's"),
  'cost.child15to18': avg('%', "Basic costs of a child of 15 to 18 after the state child allowance, as a share of the first adult's"),
  'bill.food': avg('%', 'Food, as a share of the basic living costs of adults'),
  'bill.home': avg('%', 'Things for the home and hygiene, as a share of the basic living costs of adults'),
  'bill.services': avg('%', 'Public transport, phone, internet and TV, haircuts, and a course or sport, as a share of the basic living costs of adults'),
  'bill.clothes': avg('%', 'Clothes and shoes, as a share of the basic living costs of adults'),
  'bill.health': avg('%', 'Health, as a share of the basic living costs of adults'),
  'bill.culture': avg('%', 'Culture, education and holidays, as a share of the basic living costs of adults'),
  'bill.building': avg('%', 'Water, cleaning and the other charges of the building, as a share of the basic living costs of adults'),
  'bill.heating': avg('%', 'Heating, as a share of the energy bill'),
  'bill.electricity': avg('%', 'Electricity, as a share of the energy bill'),
  'bill.gas': avg('%', 'Hot water and cooking gas, as a share of the energy bill'),
  'plan.kept': ppl('%', 'Share of what people plan to save that they really save'),
  'cost.leastShare': avg('%', 'What people live on when they have no money left, as a share of the basic living costs'),
  'cost.energy': avg(MONTH, 'Energy bill of a two-room flat in 2026'),
  'cost.ownHome': avg(MONTH, 'Building costs, repairs, tax and insurance of a flat you own'),
  'cost.withParents': avg(MONTH, 'Everything an adult living with parents pays towards basic costs: food, bills, own spending and what they give at home'),
  'cost.savedShare': ppl('%', 'Share of the money left after basic costs that people really save'),
  'cost.inflation': avg(YEARLY, 'Average inflation 2027 to 2040, to turn loan rates into real ones'),
  'savings.realReturn': avg(YEARLY, 'Return on savings after inflation'),

  // ---------------------------------------------------------------- home
  ...each('rent', '%', (name) => `Rent of a two-room flat in ${name}, as a share of the city average rent in the data`),
  'rent.family': avg('%', 'How much more a flat costs to rent with children at home'),
  ...each('price', '€', (name) => `Price of a two-room flat in ${name} in 2026`),
  'home.family': avg('%', 'How much more a flat for a family with children costs to buy'),
  'home.priceFollowsRent': avg('%', 'Share of a change in rents that also shows in home prices'),
  'home.buyFees': avg('%', 'Notary, bank and agent costs when buying, as a share of the price'),
  'home.sellFees': avg('%', 'Costs when selling, as a share of the price'),
  'loan.deposit': avg('%', 'Own money needed for a home loan, as a share of the price'),
  'loan.rate': avg(YEARLY, 'Interest on a home loan in lei, long-run average'),
  'loan.years': avg('years', 'Length of a home loan'),
  'loan.maxShare': avg('%', 'Largest share of net income the monthly payment may take'),
  'loan.maxAge': avg('years', 'Oldest age at which the loan must be paid back'),
  'loan.leftToday': avg('%', 'Share of the price that people with a home loan today still owe'),
  'loan.yearsLeft': avg('years', 'Years left on a typical home loan of today'),
  'loan.debtRate': avg(YEARLY, 'Interest on a consumer loan in lei'),
  'loan.debtLimit': avg('months', 'The most that people owe besides a home loan, in months of their net income'),

  // ---------------------------------------------------------------- the trip to work
  ...each('commute', 'minutes', (name) => `Trip to work each way for someone who lives in ${name}, compared with the city average (minus = shorter)`),

  // ---------------------------------------------------------------- health and death
  'illness.under30': avg(YEARLY, 'New long-lasting illness that limits daily life, under 30'),
  'illness.30to44': avg(YEARLY, 'New long-lasting illness that limits daily life, aged 30 to 44'),
  'illness.45to59': avg(YEARLY, 'New long-lasting illness that limits daily life, aged 45 to 59'),
  'illness.60plus': avg(YEARLY, 'New long-lasting illness that limits daily life, aged 60 and over'),
  'illness.now18to44': avg('%', 'People aged 18 to 44 who have a long-lasting illness that limits daily life'),
  'illness.now45to64': avg('%', 'People aged 45 to 64 who have a long-lasting illness that limits daily life'),
  'illness.now65plus': avg('%', 'People aged 65 and over who have a long-lasting illness that limits daily life'),
  'illness.women': avg('times', "Women's risk of a new long-lasting illness compared with the average of women and men"),
  'illness.airPass': avg('%', 'Rise in the risk of a new long-lasting illness when fine dust (PM2.5) is 5 µg/m³ higher'),
  'illness.payLoss': ppl('%', 'Pay lost after a long-lasting illness, for those who go on working'),
  'illness.stopWork': avg('%', 'People who stop working within a year of a long-lasting illness'),
  'death.illUnder65': avg('times', 'Risk of dying with a long-lasting illness that limits daily life, under 65, compared with people of that age without one'),
  'death.ill65plus': avg('times', 'Risk of dying with a long-lasting illness that limits daily life, from 65, compared with people of that age without one'),
  'death.man18to29': avg('per 1,000 a year', 'Deaths, men 18 to 29, Romania'),
  'death.man30to44': avg('per 1,000 a year', 'Deaths, men 30 to 44'),
  'death.man45to59': avg('per 1,000 a year', 'Deaths, men 45 to 59'),
  'death.man60to69': avg('per 1,000 a year', 'Deaths, men 60 to 69'),
  'death.man70to79': avg('per 1,000 a year', 'Deaths, men 70 to 79'),
  'death.man80plus': avg('per 1,000 a year', 'Deaths, men 80 to 89'),
  'death.man90plus': avg('per 1,000 a year', 'Deaths, men 90 and over'),
  'death.woman18to29': avg('per 1,000 a year', 'Deaths, women 18 to 29'),
  'death.woman30to44': avg('per 1,000 a year', 'Deaths, women 30 to 44'),
  'death.woman45to59': avg('per 1,000 a year', 'Deaths, women 45 to 59'),
  'death.woman60to69': avg('per 1,000 a year', 'Deaths, women 60 to 69'),
  'death.woman70to79': avg('per 1,000 a year', 'Deaths, women 70 to 79'),
  'death.woman80plus': avg('per 1,000 a year', 'Deaths, women 80 to 89'),
  'death.woman90plus': avg('per 1,000 a year', 'Deaths, women 90 and over'),
  'parents.motherOlder': avg('years', 'How much older a mother is than her child, on average'),
  'parents.fatherOlder': avg('years', 'How much older a father is than his child, on average'),

  // ---------------------------------------------------------------- partner and children
  'separation.under40': avg(YEARLY, 'Couples living together who separate, under 40'),
  'separation.over40': avg(YEARLY, 'Couples living together who separate, from 40'),
  'separation.childrenStayWoman': avg('%', 'After a separation, children who live mostly with their mother'),
  'separation.pays': avg('%', 'After a separation, parents living apart who pay maintenance for their children'),
  'separation.oneChild': avg('%', 'Share of net pay a parent living apart pays for one child'),
  'separation.twoChildren': avg('%', 'Share of net pay a parent living apart pays for two children'),
  'separation.threeChildren': avg('%', 'Share of net pay a parent living apart pays for three or more children'),
  'conceive.under30': avg('%', 'Couples trying for a child who have one within about a year, woman under 30'),
  'conceive.30to34': avg('%', 'Couples trying for a child who have one within about a year, woman 30 to 34'),
  'conceive.35to39': avg('%', 'Couples trying for a child who have one within about a year, woman 35 to 39'),
  'conceive.40to44': avg('%', 'Couples trying for a child who have one within about a year, woman 40 to 44'),
  'child.hoursWoman': avg(HOURS, 'Extra unpaid work of a mother with a child under 7'),
  'child.hoursMan': avg(HOURS, 'Extra unpaid work of a father with a child under 7'),
  'child.olderShare': avg('%', 'Care for a child of 7 to 17, as a share of the care for a child under 7'),
  'child.payWoman': avg('%', "Change in a mother's pay after a birth, average over the next ten years"),
  'child.payMan': avg('%', "Change in a father's pay after a birth, average over the next ten years"),
  'partner.olderMan': avg('years', 'How much older the man is than the woman in a couple, on average'),

  // ---------------------------------------------------------------- grown children
  'grown.study': avg('%', 'People of 19 in Bucharest who go on to study after school'),
  'grown.studyYears': ppl('years', 'How long studies after school last'),
  'grown.studyCost': avg('%', "What a grown child who studies and lives at home costs, as a share of the first adult's basic costs"),
  'grown.studyCostAway': avg('%', "What a grown child who studies and has moved out costs their parents, as a share of the first adult's basic costs"),
  'grown.homeCost': ppl('%', "What a grown child who works and lives at home adds to the household's costs, after what they pay in, as a share of the first adult's basic costs"),
  'grown.work19to24': avg('%', 'People aged 19 to 24 in Bucharest who do not study: how many have work'),
  'grown.work25to29': avg('%', 'People aged 25 to 29 in Bucharest who do not study, and those who have ended their studies: how many have work'),
  'grown.abroad': avg(YEARLY, 'People aged 19 to 29 who move abroad'),
  'grown.leave19to24': avg(YEARLY, 'People aged 19 to 24 who live with their parents one year and no longer the next'),
  'grown.leave25to29': avg(YEARLY, 'People aged 25 to 29 who live with their parents one year and no longer the next'),
  'grown.leave30plus': avg(YEARLY, 'People aged 30 and over who live with their parents one year and no longer the next'),

  // ---------------------------------------------------------------- parents who need daily help
  'help.now65to74': avg('%', 'People aged 65 to 74 who need help every day'),
  'help.now75to84': avg('%', 'People aged 75 to 84 who need help every day'),
  'help.now85plus': avg('%', 'People aged 85 and over who need help every day'),
  'help.dies': avg('times', 'Risk of dying for someone who needs help every day, compared with others of that age'),
  'help.given': avg('%', 'People with a parent who needs daily help who give regular care themselves'),

  // ---------------------------------------------------------------- time
  'time.personal': avg(HOURS, 'Time spent on sleep, meals and personal care'),
  'time.work': avg(HOURS, 'Paid working hours in a full-time job'),
  'time.houseworkWoman': avg(HOURS, 'Housework of a woman, without child care'),
  'time.houseworkMan': avg(HOURS, 'Housework of a man, without child care'),

  // ---------------------------------------------------------------- worded levels (family, friends, learning, feeling safe)
  'family.start': avg(POINTS, 'Closeness to family at the start, living alone'),
  'family.partner': avg('points', 'Closeness to family added by living with a partner'),
  'family.child': avg('points', 'Closeness to family added by a child at home (counted for two at most)'),
  'family.abroad': avg('points', 'Change in closeness to family while living abroad'),
  'friends.start': avg(POINTS, 'Closeness to friends at the start'),
  'friends.perFreeHour': avg('points', 'Change in closeness to friends for each free hour a week gained or lost since the start (not for hours that come from losing a job or an illness)'),
  'friends.lonelinessPass': avg('points', 'Change in closeness to friends when the share of lonely people in the city rises by 1 point'),
  'friends.abroad': avg('points', 'Change in closeness to friends in the first years abroad'),
  'learning.start': avg(POINTS, 'Level of learning at the start'),
  'safety.start': avg(POINTS, 'Level of feeling safe at the start'),
  'safety.conflictPass': avg('points', 'Change in feeling safe when the conflict index near Romania rises by 10'),
  'safety.savings': avg('points', 'Feeling safe added by savings that cover three months of costs'),
  'level.fade': avg(YEARLY, 'How much of a gain in closeness or learning fades each year when nothing is done'),

  // ---------------------------------------------------------------- what counts as a change ("changed little" below it)
  'little.money': avg(MONTH, 'Smallest difference in money left that counts'),
  'little.work': avg('points', 'Smallest difference in the yearly chance of having work that counts'),
  'little.time': avg(HOURS, 'Smallest difference in free time that counts'),
  'little.home': avg('points', 'Smallest difference in the share of the home you own that counts'),
  'little.health': avg('points', 'Smallest difference in the share of years without a long-lasting illness that counts'),
  'little.level': avg('points', 'Smallest difference in closeness, learning or feeling safe that counts'),

  // ---------------------------------------------------------------- what people ordinarily do in a year (for the 100 lives)
  'ordinary.birthUnder30': avg(YEARLY, 'Couples living together who have a child, woman under 30, Bucharest, before the children already there are counted'),
  'ordinary.birth30to34': avg(YEARLY, 'Couples living together who have a child, woman 30 to 34, Bucharest, before the children already there are counted'),
  'ordinary.birth35to39': avg(YEARLY, 'Couples living together who have a child, woman 35 to 39, Bucharest, before the children already there are counted'),
  'ordinary.birth40to44': avg(YEARLY, 'Couples living together who have a child, woman 40 to 44, Bucharest, before the children already there are counted'),
  'ordinary.birthFirst': avg('times', 'Chance of a birth for couples without children, compared with all couples of that age'),
  'ordinary.birthSecond': avg('times', 'Chance of a birth for couples with one child, compared with all couples of that age'),
  'ordinary.birthThird': avg('times', 'Chance of a birth for couples with two or more children, compared with all couples of that age'),
  'ordinary.partnerUnder40': avg(YEARLY, 'Single people who start living with a partner, under 40'),
  'ordinary.partnerOver40': avg(YEARLY, 'Single people who start living with a partner, 40 to 59'),
  'ordinary.partnerOver60': avg(YEARLY, 'Single people who start living with a partner, 60 and over'),
  'ordinary.partnerWorks': avg('%', 'Adults of working age in Bucharest who have work'),
  'ordinary.jobChange': avg(YEARLY, 'Employees who move to a new employer by choice'),
  'ordinary.buy': avg(YEARLY, 'Tenants and adults living with parents who could pay for a home and buy one'),
  'ordinary.leaveParents': avg(YEARLY, 'Adults living with parents who could pay for a rented flat and move out to one, not counting moving in with a partner'),
  'ordinary.abroadUnder40': avg(YEARLY, 'Adults in Bucharest who move abroad, under 40'),
  'ordinary.abroadOver40': avg(YEARLY, 'Adults in Bucharest who move abroad, 40 to 59'),
  'ordinary.abroadOver60': avg(YEARLY, 'Adults in Bucharest who move abroad, 60 and over'),
  'ordinary.course': avg(YEARLY, 'Adults who finish a longer job training course'),

  // ---------------------------------------------------------------- actions: what they cost, how often they work, what they change
  'act.course.cost': avg('€', 'Price of a longer evening course in digital or AI skills'),
  'act.course.hours': avg(HOURS, 'Time a course in digital or AI skills takes, for one year'),
  'act.course.finish': avg('%', 'People who finish a course in digital or AI skills'),
  'act.course.pay': ppl('%', 'Change in pay for those who finish a course in digital or AI skills'),
  'act.course.jobLoss': avg('%', 'Change in the risk of losing the job for those who finish a course in digital or AI skills (minus = lower)'),
  'act.course.learning': avg('points', 'Change in learning from a course in digital or AI skills'),
  'act.switch.works': avg('%', 'People who manage to move to another kind of work within a year'),
  'act.switch.pay': ppl('%', 'Change in pay when moving to another kind of work'),
  'act.raise.works': avg('%', 'People actively looking who find a better-paid job within a year'),
  'act.raise.pay': ppl('%', 'Change in pay when changing employer by choice'),
  'act.raise.hours': ppl(HOURS, 'Change in working hours after changing employer by choice'),
  'act.fourday.works': avg('%', 'People who ask for a four-day week with less pay and get it'),
  'act.remote.works': avg('%', 'People in office, tech, public or education work who ask to work from home and get it'),
  'act.remote.days': avg('days a week', 'Days a week at home when working from home'),
  'act.remote.friends': avg('points', 'Change in closeness to friends when working from home'),
  'act.smaller.rent': avg('%', 'Change in rent when moving to a cheaper flat nearby'),
  'act.smaller.cost': avg('€', 'Cost of moving house in the city'),
  'act.insulate.cost': avg('€', 'Insulating a flat (windows and walls), own share'),
  'act.insulate.energy': ppl('%', 'Change in the energy bill after insulating a flat'),
  'act.together.hours': avg(HOURS, 'Time for one evening a week with family'),
  'act.together.keepsUp': avg('%', 'People still keeping a weekly family evening after a year'),
  'act.together.family': ppl('points', 'Change in closeness to family for those who keep a weekly family evening'),
  'act.habit.keepsLater': avg('%', 'People who still keep a weekly habit (family evening, club, exercise) after each further year'),
  'act.club.hours': avg(HOURS, 'Time in a club or as a volunteer'),
  'act.club.keepsUp': avg('%', 'People still taking part in a club or volunteering after a year'),
  'act.club.friends': ppl('points', 'Change in closeness to friends for those who stay in a club or keep volunteering'),
  'act.marry.effect': avg('times', 'How often couples who stay unmarried separate compared with those who marry, as far as marrying itself does it'),
  'act.sport.hours': avg(HOURS, 'Time for running or similar twice a week'),
  'act.sport.keepsUp': avg('%', 'People still running or doing similar exercise after a year'),
  'act.sport.illness': avg('%', 'Change in the risk of a long-lasting illness for those who keep running or doing similar exercise (minus = lower)'),
  'act.check.cost': avg('€', 'Price of a full private health check'),
  'act.check.illness': avg('%', 'Change in the risk of a long-lasting illness after a general health check (minus = lower)'),
  'act.save.keepsUp': avg('%', 'People who keep a budget going after a year'),
  'act.save.cut': ppl('%', 'Change in basic living costs for those who keep a budget going'),
  'act.side.cost': avg('€', 'Money to start a small business on the side'),
  'act.side.hours': avg(HOURS, 'Time a small business on the side takes'),
  'act.side.closes': avg(YEARLY, 'New small businesses in Romania that close'),
  'act.side.income': ppl(MONTH, 'Net income from a small side business while it runs'),
  'act.hobby.cost': avg('€', 'Price of a year of a hobby course'),
  'act.hobby.hours': avg(HOURS, 'Time a hobby course takes'),
  'act.hobby.keepsUp': avg('%', 'People still doing a hobby course after a year'),
  'act.hobby.learning': ppl('points', 'Change in learning for those who keep up a hobby course'),
  'act.abroad.cost': avg('€', 'Cost of moving to western Europe'),
  'act.abroad.job': avg('%', 'Romanians who have work within the first months in western Europe'),
  'act.abroad.typicalPay': avg(MONTH, 'Net pay of a Romanian who works full time in western Europe'),
  'act.abroad.payGrowth': avg(YEARLY, 'Real growth in pay in western Europe'),
  'act.abroad.payPass': avg('%', 'How much of being above or below the median pay in Romania also shows in pay in western Europe'),
  'act.abroad.paySpread': ppl('%', "How one person's pay in western Europe differs from the typical pay there, moved by their own pay at home"),
  'act.abroad.living': avg('times', 'Basic living costs in western Europe compared with Bucharest'),
  'act.abroad.rent': avg('times', 'What Romanians in western Europe pay for housing, often shared or smaller, compared with the average rent of a flat in Bucharest'),
  'act.abroad.letFlat': avg('%', 'What a flat left behind when moving abroad brings in, as a share of the usual rent in its neighbourhood (those who leave it empty counted)'),
  'act.abroad.returns': avg(YEARLY, 'Romanians abroad who come back'),
  'act.back.cost': avg('€', 'Cost of moving back from abroad'),
  'act.back.pay': ppl('%', 'Pay after coming back from abroad, compared with people who never left'),
  'act.care.hoursJob': ppl(HOURS, 'Time that people with a job who care for others every week give in all'),
  'act.care.hoursNoJob': ppl(HOURS, 'Time that people without a job who care for others every week give in all'),
  'act.care.stopsWork': avg('%', 'People with a job who stop working when they start to care for a parent'),
  'act.payCare.cost': ppl(MONTH, "What a family in Bucharest pays towards a parent's daily help"),

  // ---------------------------------------------------------------- what makes odds differ between people (factors.ts)
  ...SHARE_NUMBERS,
  ...ODDS_NUMBERS,
  'couple.sameSchooling': avg('%', 'Couples who have the same schooling for being alike, and not by chance'),
  'support.given': ppl('€ a year', 'What family and friends give in a bad year to someone who can count on them'),

  // ---------------------------------------------------------------- moments with the people close to you (moments/)
  // How fast a state ends. Its share (share.…) and this together give how often it begins.
  'ends.tense': avg(YEARLY, 'Couples who often argue and get on well again a year later'),
  'ends.break': avg(YEARLY, 'Couples who talked about separating, are still together a year later and no longer do'),
  'ends.outside': avg(YEARLY, 'Relationships beside a couple that are over a year later'),
  'ends.low': avg(YEARLY, 'People who felt low and mostly feel well a year later'),
  'ends.marks': avg(YEARLY, 'Pupils who do badly at school and do better a year later'),
  'ends.near': avg(YEARLY, 'Teenagers who found it hard to talk with a parent and no longer do a year later'),
  'ends.company': avg(YEARLY, 'Teenagers with friends who get into trouble who have left them a year later'),
  'ends.skips': avg(YEARLY, 'Pupils who often skipped school and no longer do a year later'),
  'ends.bullied': avg(YEARLY, 'Pupils who were bullied and no longer are a year later'),
  'ends.drugs': avg(YEARLY, 'Teenagers who used drugs in the last year and did not in the next'),
  'moment.someoneInterested': avg(YEARLY, 'People in a couple to whom somebody else shows interest'),
  'moment.wedAtOnce': avg('%', 'New couples who marry as they move in together'),
  'moment.wedUnder35': avg(YEARLY, 'Unmarried couples who marry, under 35'),
  'moment.wed35to54': avg(YEARLY, 'Unmarried couples who marry, 35 to 54'),
  'moment.wed55plus': avg(YEARLY, 'Unmarried couples who marry, 55 and over'),
  'moment.newFriends': avg(YEARLY, 'Children at school who make new close friends'),
  'moment.firstLove': avg(YEARLY, 'Teenagers who fall in love for the first time, of those who have not yet'),
  'moment.wantsToQuit': avg(YEARLY, 'Pupils of 15 to 18 who want to leave school without finishing it'),
  'moment.quits': avg('%', 'Of those who want to leave school, the share who do so within a year'),
  'moment.teenParent': avg(YEARLY, 'Young people of 15 to 19 who become a parent, girls and boys together'),
  'answer.time.hours': avg(HOURS, 'Time kept for a partner or a child'),
  'answer.counsel.hours': avg(HOURS, 'Time with a counsellor, the way there counted, over a year'),
  'answer.counsel.cost': avg('€', 'Price of some months with a couples counsellor in Bucharest'),
  'answer.lessons.cost': avg(MONTH, 'Price of private lessons for a pupil in Bucharest, over the whole year'),
  'answer.school.hours': avg(HOURS, 'Time for staying in touch with a school, over a year'),
  'wedding.cost': avg('€', 'What a wedding costs a couple in Bucharest, less what the guests give'),
  'wedding.townHall': avg('€', 'What a small wedding at the town hall costs a couple'),
  'grown.workLeft': avg('%', 'People of 19 to 24 who left school early and have work'),
  'grown.studyWithBaby': avg('times', 'Going on to study with a child of their own, compared with others'),
  'spare.line': avg(MONTH, 'Money for each adult beyond basic costs under which going out, hobbies and holidays are given up'),

  // ---------------------------------------------------------------- the world drawn for each life
  'world.drift': avg('steps', 'How far a world typically moves in a year between the written futures (0.7 steps = the odds of one future against another double or halve)'),
  'world.recessionRate': avg(YEARLY, 'Chance that a recession begins'),
  'world.recessionUnemployment': avg('%', 'Rise in unemployment in the first year of a recession, as a share of its level'),
  'world.recessionGdp': avg('%', 'Fall in GDP per person in the first year of a recession, compared with where it would have been'),
  'world.recessionYears': avg('years', 'Years until half of the effect of a recession is gone'),
  'world.recessionRents': avg('%', 'Fall in rents after a recession at its lowest, compared with where they would have been'),
  'world.recessionHomes': avg('%', 'Fall in home prices after a recession at its lowest, compared with where they would have been'),
  'world.recessionHomeYears': avg('years', 'Years from the start of a recession to the lowest rents and home prices'),
  'world.energyRate': avg(YEARLY, 'Chance that an energy crisis begins'),
  'world.energyPrice': avg('%', 'Rise in energy prices in the first year of an energy crisis'),
  'world.energyYears': avg('years', 'Years until half of the effect of an energy crisis is gone'),
} as const satisfies Record<string, NumberSpec>;

export type LifeNumberId = keyof typeof LIFE_NUMBERS;
export const LIFE_NUMBER_IDS = Object.keys(LIFE_NUMBERS) as LifeNumberId[];

/** Moving to another neighbourhood: one action for each. */
export type MoveId = `move-${PlaceId}`;
export const moveId = (place: PlaceId): MoveId => `move-${place}`;
export const MOVE_IDS = PLACE_IDS.map(moveId);

/** What someone can choose. An action the research cannot support is listed in life.json `droppedActions` and never offered. */
export const ACTION_IDS = [
  'course', 'switch', 'raise', 'fourday', 'remote', 'buy', 'sell', 'smaller', 'moveOut', 'insulate', 'child',
  'together', 'club', 'sport', 'check', 'save', 'side', 'abroad', 'back', 'hobby', 'care', 'payCare', 'marry', 'separate', ...MOVE_IDS,
] as const;
export type ActionId = (typeof ACTION_IDS)[number];

export const isMove = (id: ActionId): id is MoveId => id.startsWith('move-');
/** Where a move goes. */
export const placeOf = (id: MoveId): PlaceId => id.slice('move-'.length) as PlaceId;

/** The number ids an action needs of its own; they may be missing only when the action is dropped. */
export const actionNumberIds = (action: string): LifeNumberId[] => LIFE_NUMBER_IDS.filter((id) => id.startsWith(`act.${action}.`));

/** Example spots in each neighbourhood: the home you started in ('start', only as long as you live in that one), any flat you rent after it ('cheaper'), a flat you buy ('bought'). Abroad the map stays on the last one. */
export const HOME_SPOTS = ['start', 'cheaper', 'bought'] as const;
export type HomeSpot = (typeof HOME_SPOTS)[number];

/** What a city object looks like on the map. Each one in city-things.json is tied to a headline. */
export const THING_KINDS = [
  'cowork', 'cooling', 'robots', 'shelter', 'food', 'bus', 'school', 'flood', 'nursery', 'club', 'clinic', 'solar', 'trees', 'homes',
  'works', 'cars', 'cafe', 'quietcafe', 'hospital', 'playground', 'bikelane', 'stock', 'potholes', 'cellar', 'siren', 'shuttle',
] as const;
export type ThingKind = (typeof THING_KINDS)[number];
