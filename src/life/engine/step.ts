/*
 * One year of a life, from i to i + 1. Order inside a year:
 * 1. pay moves with the city,
 * 2. what they chose and what they answered to the questions of the year (and, for the 100 lives, what people ordinarily do),
 * 3. work: losing it, finding it,
 * 4. the year's money and the home loan,
 * 5. everyone gets a year older: births, children growing up, deaths, separation, illness, the end of studies, retirement, and what a life
 *    remembers of those close to it (memory.ts).
 * Every draw is named after its event, so nothing that happens changes the luck of anything else.
 */
import { aroundAverage, quantile } from '../luck';
import type { ActionId } from '../numbers';
import type { Done, PersonId, Ref, Why } from '../types';
import { about, city, eur, isShort, monthly, numbers, percent } from '../words';
import { KIND_WORDS, act, buy, buyPlan, changeEmployer, changeKind, comeBack, finishCourse, goAbroad, marry, newJob, partnerStarts, startWorkingLife, titleOf, toRent, whyNot, whyNotMoveOut } from './act';
import {
  abroadId, conceiveChance, conceiveId, deathIds, dyingChance, findId, finding, illDeathIds, illnessChance, illnessId, lossChance, ordinaryBirth, partnerChance, partnerDyingChance, partnerId, partnerIllnessChance, partnerLossChance,
  partnerSeeks, separationChance, separationId,
} from './chances';
import { judge, type Judged } from './chosen';
import { averageGrowth, experience, experienceId, luckyKind, payGrowth, payIn } from './growth';
import { HABITS, benefitFor, freeHours, learn, moneyOf, ownIncome, owns, partnerIncome, partnerPensionFor, payLoan, pensionFor, priceIn, rentIn, savedIds, savingsAfter, spareOf, usedFree, worked } from './money';
import { askAndTell, asksToMarry, leaves, marries, rememberChildren, rememberStart, rememberYou, takeAnswers } from './memory';
import { weddingId } from '../odds';
import { decideCare, endUnpaidCare, growUp, parentsAge, weddingCost } from './people';
import { NOTHING_KNOWN, PARENTS, byGender, childrenAtHome, coupleAge, helped, homeWasParents, luckFor, motherAge, paidFor, retireAge, usualPartnerAge, waitsForCare, yearOf, type Events, type Grown, type Kid, type Run, type Say, type State } from './state';
import { because, newTrail } from './why';

const partnerOf = (s: State): PersonId => `partner${s.partnerN}`;

const NOTHING: readonly never[] = [];

/** Moves `s` one year on and returns what became of each change chosen for year i, in their order. */
export function step(run: Run, s: State, choice: ActionId | readonly ActionId[] | undefined, ev: Events): readonly Done[] {
  const { n, d } = run;
  const { i } = s;
  // Sentences are only written for the reader's own life.
  const say: Say | undefined = ev && ((kind, turning, text, refs, who, because) => void ev.push({ kind, turning, text, refs, ...(who ? { who } : {}), ...(because ? { why: because } : {}) }));
  // What the reader chose is judged, and a home deal worked out, as they saw it: before pay moves and before last year's course ends.
  const chosen: readonly ActionId[] = choice === undefined ? NOTHING : typeof choice === 'string' ? [choice] : choice;
  const judged: readonly Judged[] = chosen.length > 0 ? judge(run, s, chosen).changes : NOTHING;
  const wedding = marries(s) ? weddingCost(run, s) : undefined;
  const titles = say && judged.map(({ id, no }, k) => (no && k > 0 ? titleOf(id, run, s) : ''));
  s.oneOff = 0;
  s.dealFees = 0;
  s.onceHours = 0;
  const keep = 1 - n('level.fade') / 100;
  s.gain = { together: s.together ? s.gain.together : s.gain.together * keep, club: s.club ? s.gain.club : s.gain.club * keep, hobby: s.gain.hobby * keep, course: s.gain.course * keep };
  const shown = moneyOf(run, s, i);
  s.shown = shown.own;
  const partnerAtStart = s.partner;
  const hadSide = s.side;
  const paidAtStart = PARENTS.filter((who) => s.parents[who]?.given === 'paid');
  const was = rememberStart(run, s);
  // The loss of a job is drawn at the risk shown at the start of the year; a job that starts this year counts from the next one.
  const lossTrail = say && newTrail();
  const risk = lossChance(run, s, lossTrail);
  if (s.jobYears !== null) s.jobYears += 1;

  movePay(run, s, i, say);

  // 2. Choices
  const done: Done[] = [];
  /** Those of them that were possible. */
  const did: ActionId[] = [];
  /** What became of one of them, where that is decided later in the year. */
  const became = (id: ActionId) => (did.includes(id) ? done.find((x) => x.id === id && x.result !== 'notPossible') : undefined);
  /** Out of work and looking for another kind: decided by this year's search, below. */
  let another = false;
  for (const [k, { id, no, deal }] of judged.entries()) {
    if (no) {
      done.push({ id, result: 'notPossible' });
      // Of several changes it says which one it was.
      const what = k === 0 ? `What you chose in ${yearOf(i)}` : `You also chose in ${yearOf(i)} to ${titles?.[k].charAt(0).toLowerCase()}${titles?.[k].slice(1)}. That`;
      say?.('action', true, `${what} was not possible: ${no.text.charAt(0).toLowerCase()}${no.text.slice(1)}`, no.refs);
      continue;
    }
    did.push(id);
    const looks = id === 'switch' && s.status === 'out';
    another ||= looks;
    done.push({ id, result: looks || id === 'child' || id === 'separate' ? 'failed' : act(run, s, id, ev, deal) });
  }
  if (run.ordinary) ordinaryYear(run, s, did);
  if (s.asks.length > 0) takeAnswers(run, s);
  const ends = leaves(s);
  if (wedding && !ends && !did.includes('separate') && s.partner && s.married === 'no') marry(run, s, ev, wedding);

  // 3. Work
  const month = moneyOf(run, s, i + 1);
  let ownYear = 12 * month.own;
  let partnerYear = 12 * month.partner;
  if (s.status === 'working') {
    const u = luckFor(run, 'jobLoss', i, risk);
    const loses = u < risk;
    if (became('raise')?.result === 'failed') {
      // Someone who loses the old job in the same year reads nothing about how its pay goes on.
      say?.('action', false, `You look for a better-paid job and find none${loses ? '' : ` this year; pay in your old job goes on${monthly(', now', month.own)}`}.`, numbers('act.raise.works'));
    }
    if (loses) ownYear = loseJob(run, s, u / risk, say, because(lossTrail, risk));
    else worked(run, s, false, month.own, 1);
  } else if (s.status === 'out' && !s.stopped && (another || !waitsForCare(s))) {
    ownYear = keepLooking(run, s, another && d('switchWorks', i) < n('act.switch.works') / 100, say);
    if (another && s.status === 'out') say?.('action', false, 'You look for another kind of work and do not find a place this year.', numbers('act.switch.works'));
    else if (another && s.lastMove === i) became('switch')!.result = 'worked';
  }
  if (s.partner && !s.partnerRetired && !s.partnerStopped && s.partnerPay > 0) partnerYear = partnerWork(run, s, partnerYear, say);

  // 4. The year's money
  settle(run, s, 12 * month.left + (ownYear - 12 * month.own) + (partnerYear - 12 * month.partner), ownYear + partnerYear + 12 * (month.side + month.support + month.letting), 12 * Math.max(0, month.basics), 12 * (month.home + month.energy + month.living), say);
  s.spare = spareOf(run, s);
  if (s.tenure === 'loan') {
    payLoan(run, s);
    if (s.tenure === ('own' as State['tenure'])) say?.('loanPaid', true, 'You pay the last of your home loan, and the flat is yours.', numbers('loan.rate', 'loan.yearsLeft', 'loan.leftToday'));
  }
  if (hadSide && s.side && d('sideCloses', i) < n('act.side.closes') / 100) {
    s.side = false;
    say?.('sideClosed', false, `Your small business closes${run.own('act.side.income') > 2.5 ? `, and the ${eur(run.own('act.side.income'))} a month it brought in ends` : ''}.`, numbers('act.side.closes', 'act.side.income'));
  }

  // 5. A year older
  const trails = say && { birth: newTrail(), met: newTrail(), partnerDies: newTrail(), separates: newTrail(), partnerIll: newTrail(), ill: newTrail() };
  const birth = did.includes('child') ? conceiveChance(run, s, trails?.birth) : run.ordinary ? ordinaryBirth(run, s) : 0;
  const born = s.partner && d('birth', i) < birth;
  const happens = (key: string, p: number) => luckFor(run, key, i, p) < p;
  const chances = {
    birth,
    met: partnerAtStart ? 0 : partnerChance(run, s, trails?.met),
    partnerDies: partnerAtStart ? partnerDyingChance(run, s, trails?.partnerDies) : 0,
    separates: partnerAtStart ? separationChance(run, s, trails?.separates) : 0,
    partnerIll: partnerAtStart ? partnerIllnessChance(run, s, trails?.partnerIll) : 0,
    ill: illnessChance(run, s, trails?.ill),
  };
  const met = !partnerAtStart && happens('partner', chances.met);
  const diesAt = run.ordinary && d('death', i) < dyingChance(run, s);
  const partnerDies = partnerAtStart && happens('partnerDeath', chances.partnerDies);
  /** They chose to separate, or it was their answer: no luck decides it, and nothing can make it happen any more. */
  const parts = did.includes('separate') || ends;
  if (parts && !partnerDies && run.force?.event === 'separate' && run.force.i === i) Object.assign(run.force, { done: true, anyway: true });
  const separates = partnerAtStart && !partnerDies && (parts || happens('separation', chances.separates));
  // What happens to someone who dies or leaves in this year is not told.
  const partnerFallsIll = partnerAtStart && !partnerDies && !separates && happens('partnerIllness', chances.partnerIll);
  const ill = happens('illness', chances.ill);
  /** How likely it was, and what made it so. */
  const whyOf = (what: keyof typeof chances) => because(trails?.[what], chances[what]);
  const age = s.age;
  const couple = coupleAge(s);
  const mother = motherAge(run, s);

  s.i = i + 1;
  s.age += 1;
  if (s.abroad) s.yearsAbroad += 1;
  if (s.partner) s.ownMoney = ownPart(run, s);
  if (partnerAtStart) {
    s.partnerAge += 1;
    if (s.coupleYears !== null) s.coupleYears += 1;
  }
  const moments = rememberChildren(run, s, was, i, ev !== undefined);
  growUp(run, s, i, say);
  if (born) {
    const before = ownIncome(run, s);
    haveChild(run, s);
    const change = ownIncome(run, s) - before;
    const pay = s.status === 'working' && Math.abs(change) >= 5 ? `, and your pay goes ${change > 0 ? 'up' : 'down'} by about ${eur(change)} a month` : '';
    say?.('childBorn', true, `Your child is born${pay}.`, numbers(conceiveId(mother), 'cost.child0to5', 'child.hoursWoman', 'child.hoursMan', 'child.payWoman', 'child.payMan'), [`child${s.children}`], whyOf('birth'));
    if (did.includes('child')) became('child')!.result = 'worked';
  } else if (did.includes('child')) say?.('action', false, 'You try for a child, and none is born this year.', numbers(conceiveId(mother)), undefined, whyOf('birth'));
  if (met) meetPartner(run, s, i, age, say, whyOf('met'));
  parentsAge(run, s, i, chosen, say);
  if (partnerDies) {
    say?.('partnerDied', true, 'Your partner dies.', numbers(...deathIds(s.partnerAge - 1), ...(s.partnerHealthTold ? illDeathIds(s.partnerAge - 1) : [])), [partnerOf(s)], whyOf('partnerDies'));
    losePartner(s);
    const notOurs = <T extends Kid>(k: T): T => (k.ours ? { ...k, ours: false, lost: true } : k);
    s.kids = s.kids.map(notOurs);
    s.grown = s.grown.map(notOurs);
  }
  if (separates) separate(run, s, couple, say, parts ? undefined : whyOf('separates'), parts);
  if (did.includes('separate') && separates) became('separate')!.result = 'worked';
  if (partnerFallsIll) partnerIllness(run, s, i, say, whyOf('partnerIll'));
  if (ill) fallIll(run, s, i, age, say, whyOf('ill'));
  if (diesAt) s.alive = false;
  moments.push(...rememberYou(run, s, was, i, ev !== undefined));

  retire(run, s, say);
  endUnpaidCare(run, s, (who) => !paidAtStart.includes(who), say);
  if (s.leftForCare && helped(s, 'you') === 0) {
    Object.assign(s, { leftForCare: false, monthsOut: 0, search: 'new' });
    if (s.status === 'out') say?.('stillOut', false, 'You begin to look for work.', numbers('act.care.stopsWork', 'jobFind.year'));
  }

  endHabits(run, s, i, did, say);
  learn(run, s);
  askAndTell(run, s, moments, ev);

  if (say && ev) cityNews(run, s, i, ev, say, shown, done.filter((x) => x.result === 'worked').map((x) => x.id));
  return done;
}

/** What people do without being asked: only in the 100 lives, at the rates of the data. */
function ordinaryYear(run: Run, s: State, did: readonly ActionId[]) {
  const { n, d } = run;
  const { i } = s;
  const free = (id: ActionId) => !did.includes(id) && !run.ctx.dropped.has(id);
  // A parent who needed help in 2026 already, or whom they helped before they lived abroad.
  decideCare(run, s, i);
  if (free('course') && d('ordinaryCourse', i) < n('ordinary.course') / 100 && whyNot(run, s, 'course') === null) {
    s.oneOff += n('act.course.cost');
    s.onceHours += n('act.course.hours');
    finishCourse(run, s);
  }
  if (free('raise') && !did.includes('switch') && s.status === 'working' && d('jobChange', i) < n('ordinary.jobChange') / 100) changeEmployer(run, s);
  // The rate is that of people who could pay for a home; the others have no plan. Whoever chose to sell and rent has none either:
  // of the renters, 49% rent until they buy, and the others do not plan to (a-life-buyers).
  if (free('buy') && !s.sold && !s.abroad && !owns(s) && d('ordinaryBuy', i) < n('ordinary.buy') / 100) {
    const plan = buyPlan(run, s);
    if (typeof plan !== 'string') buy(run, s, plan);
  }
  // The rate is that of adults with their parents who could pay for a rented flat; none is known for a home whose parents have died.
  if (free('moveOut') && s.tenure === 'parents' && !homeWasParents(run, s) && d('leaveParents', i) < n('ordinary.leaveParents') / 100 && whyNot(run, s, 'moveOut') === null) act(run, s, 'moveOut', undefined);
  // Those who married as they moved in together pay for it now.
  if (s.owesWedding) Object.assign(s, { owesWedding: false, oneOff: s.oneOff + n(weddingCost(run, s)) });
  // In the year in which the reader was asked it goes by the answer, and nobody marries on the way out.
  const comes = s.partner && !run.ctx.dropped.has('marry') && !asksToMarry(s) && !leaves(s) && !did.includes('separate') && d('wedding', i) < n(weddingId(s.age)) / 100;
  // It comes too for those who have married already because they chose to: unseen, it shows who they are.
  if (comes && (s.married === 'no' || s.weds === false)) {
    s.weds = true;
    if (s.married === 'no') marry(run, s, undefined, weddingCost(run, s));
  }
  if (s.abroad) {
    if (free('back') && !did.includes('abroad') && d('ordinaryBack', i) < n('act.abroad.returns') / 100) comeBack(run, s);
  } else if (free('abroad') && !did.includes('back') && d('ordinaryAbroad', i) < n(abroadId(s.age)) / 100) {
    goAbroad(run, s);
  }
}

/** Own income over a year in which months of work and months of benefit follow each other. */
const benefitMonths = (run: Run, from: number, months: number) => Math.max(0, Math.min(run.n('pay.benefitMonths') - from, months));

/** The job goes at moment t of the year (0 to 1). A new one may come before the year ends. Returns the year's own income. */
function loseJob(run: Run, s: State, t: number, say: Say | undefined, why: Why | undefined): number {
  const { i } = s;
  const before = ownIncome(run, s);
  const refs = [...numbers('jobLoss.base', `exposure.${s.kind!}`, 'jobLoss.aiPass', 'jobLoss.unemploymentPass'), ...city('unemployment', 'tasksAutomatedShare')];
  s.lostJob = true;
  Object.assign(s, { status: 'out', fourDay: false, remote: false, extraHours: 0, monthsOut: 0, search: 'lost', benefit: benefitFor(run, s, before) });
  say?.('jobLost', true, `You lose your job in ${KIND_WORDS[s.kind!]}.`, refs, undefined, why);
  const trail = say && newTrail();
  const { chance, wait: waits } = finding(run, s, trail);
  const wait = waits(run.d('jobFind', i));
  const months = 12 * Math.min(1 - t, wait);
  const paid = 12 * t * before + benefitMonths(run, 0, months) * s.benefit;
  worked(run, s, false, before, t);
  if (wait > 1 - t) {
    s.monthsOut = months;
    return paid;
  }
  const pay = findWork(run, s, false, true, months, say, because(trail, chance));
  worked(run, s, false, pay, 1 - t - wait);
  return paid + 12 * (1 - t - wait) * pay;
}

/** A year that starts out of work. */
function keepLooking(run: Run, s: State, another: boolean, say: Say | undefined): number {
  const trail = say && newTrail();
  const { chance, wait: waits } = finding(run, s, trail);
  const wait = waits(run.d('jobFind', s.i));
  const months = 12 * Math.min(1, wait);
  const paid = benefitMonths(run, s.monthsOut, months) * s.benefit;
  if (wait >= 1) {
    const looking = s.search !== 'lost' && s.monthsOut < 12 ? 'You look for work and have not found any yet' : 'You are still looking for work';
    say?.('stillOut', false, `${looking}; about ${plainOf(100 * chance)} of 100 people in your place find it within a year.`, [...numbers(findId(s), ...(s.age >= 50 ? (['jobFind.over50'] as const) : [])), ...city('unemployment')], undefined, because(trail, chance));
    s.monthsOut += 12;
    return paid;
  }
  const pay = findWork(run, s, another, false, months, say, because(trail, chance));
  worked(run, s, false, pay, 1 - wait);
  return paid + 12 * (1 - wait) * pay;
}

const plainOf = (v: number) => String(Math.round(v));

const afterMonths = (months: number) => (months < 11.5 ? ` after about ${months < 1.5 ? 'a month' : `${Math.round(months)} months`}` : '');

/** A new job: returns its pay a month. `sameYear`: the old one was lost this year, so the pay can be compared. */
function findWork(run: Run, s: State, another: boolean, sameYear: boolean, months: number, say: Say | undefined, why: Why | undefined): number {
  const { i } = s;
  // After studies or a move the pay is already that of the new start; after a lost job it changes.
  const lost = s.search === 'lost';
  const found = findId(s);
  const waited = s.monthsOut;
  if (another) changeKind(run, s);
  else newJob(s, s.kind, s.pay * (lost ? Math.max(0, 1 + quantile(run.ctx.numbers['jobFind.payChange'], run.d('jobFindPay', i)) / 100) : 1));
  const pay = ownIncome(run, s);
  const compared = sameYear && Math.abs(pay - s.shown) >= 5 ? `, ${eur(pay - s.shown)} ${pay > s.shown ? 'more' : 'less'} than before` : '';
  // How long they were without work, where all of it lies in this year: after a lost job, a move or studies.
  const when = sameYear || (!lost && waited === 0) ? afterMonths(months) : '';
  say?.('jobFound', true, `You find work in ${KIND_WORDS[s.kind!]}${when}${monthly(', for', pay)}${compared}.`, [
    ...numbers(...(another ? (['act.switch.works', 'act.switch.pay'] as const) : [found, ...(lost ? (['jobFind.payChange'] as const) : []), ...(s.abroad ? (['act.abroad.typicalPay', 'pay.countryAverage', 'act.abroad.payPass', 'act.abroad.paySpread'] as const) : [])])),
    ...city('unemployment'),
  ], undefined, why);
  return pay;
}

/** The partner's job. Their kind of work is not known, so the average applies. Returns their income over the year. */
function partnerWork(run: Run, s: State, year: number, say: Say | undefined): number {
  const { d } = run;
  const { i } = s;
  const seeks = say ? numbers(findId(partnerSeeks(run, s)), ...(s.partnerAge >= 50 ? (['jobFind.over50'] as const) : [])) : [];
  const refs = say ? [...numbers('jobLoss.base', s.partnerOut ? findId(partnerSeeks(run, s)) : 'jobFind.year'), ...city('unemployment')] : [];
  const change = () => {
    s.partnerPay *= Math.max(0, 1 + quantile(run.ctx.numbers['jobFind.payChange'], d('partnerFindPay', i)) / 100);
  };
  if (s.partnerOut) {
    const trail = say && newTrail();
    const { chance, wait } = finding(run, partnerSeeks(run, s), trail);
    const find = wait(d('partnerFind', i));
    const months = 12 * Math.min(1, find);
    const paid = benefitMonths(run, s.partnerMonthsOut, months) * s.partnerBenefit;
    if (find >= 1) {
      // As for the reader: a year without work is told.
      const looking = s.partnerSearch !== 'lost' && s.partnerMonthsOut < 12 ? 'Your partner looks for work and has not found any yet' : 'Your partner is still looking for work';
      say?.('partnerStillOut', false, `${looking}; about ${plainOf(100 * chance)} of 100 people in their place find it within a year.`, [...seeks, ...city('unemployment')], [partnerOf(s)], because(trail, chance));
      s.partnerMonthsOut += 12;
      return paid;
    }
    const when = s.partnerSearch !== 'lost' && s.partnerMonthsOut === 0 ? afterMonths(months) : '';
    if (s.partnerSearch === 'lost') change();
    partnerStarts(s);
    const pay = partnerIncome(run, s);
    worked(run, s, true, pay, 1 - find);
    say?.('partnerJobFound', true, `Your partner finds work${when}${monthly(', for', pay)}.`, refs, [partnerOf(s)], because(trail, chance));
    return paid + 12 * (1 - find) * pay;
  }
  const trail = say && newTrail();
  const p = partnerLossChance(run, s, trail);
  const u = luckFor(run, 'partnerJobLoss', i, p);
  if (s.partnerJobYears !== null) s.partnerJobYears += 1;
  if (u >= p) {
    worked(run, s, true, partnerIncome(run, s), 1);
    return year;
  }
  const t = u / p;
  const before = partnerIncome(run, s);
  worked(run, s, true, before, t);
  Object.assign(s, { partnerOut: true, partnerMonthsOut: 0, partnerSearch: 'lost', partnerBenefit: benefitFor(run, s, before) });
  const find = finding(run, partnerSeeks(run, s)).wait(d('partnerFind', i));
  const months = 12 * Math.min(1 - t, find);
  const paid = 12 * t * before + benefitMonths(run, 0, months) * s.partnerBenefit;
  if (find > 1 - t) {
    s.partnerMonthsOut = months;
    say?.('partnerJobLost', true, 'Your partner loses their job.', refs, [partnerOf(s)], because(trail, p));
    return paid;
  }
  change();
  partnerStarts(s);
  const pay = partnerIncome(run, s);
  worked(run, s, true, pay, 1 - t - find);
  say?.('partnerJobLost', true, `Your partner loses their job and finds another within the year${monthly(', for', pay)}.`, refs, [partnerOf(s)], because(trail, p));
  return paid + 12 * (1 - t - find) * pay;
}

/**
 * The year's money, from one January to the next. What it says is about that year, not about the month that the new year shows. `costs`:
 * the home, energy and all basic costs of the year, which are already out of `surplus`.
 */
function settle(run: Run, s: State, surplus: number, income: number, basics: number, costs: number, say: Say | undefined) {
  const after = savingsAfter(run, s.savings, surplus, s.oneOff, basics * (1 - run.n('cost.leastShare') / 100), income, s.plan);
  if (say) {
    const { paidBack, saved, extras, fromSavings, fromFamily, borrowed, short: without, interest } = after;
    // A side business that costs more than comes in is a cost.
    const loss = Math.max(0, -(surplus + costs));
    s.flow = { income: surplus + costs + loss, costs: costs + loss, oneOff: s.oneOff, paidBack, saved, extras, fromSavings, ...(fromFamily > 0 ? { fromFamily } : {}), borrowed, without, ...(interest > 0 ? { interest } : {}) };
  }
  const hadSavings = s.savings > 0;
  s.savings = after.savings;
  s.extras = after.extras;
  // Amounts under €5 are not worth a sentence. Help that goes on is told in the year in which it begins.
  const given = after.fromFamily >= 5;
  const short = after.short >= 60;
  const owing = s.savings < -5;
  if (say) tellMoney(s, after, { given, short, owing, hadSavings }, basics, say);
  s.givenTo = given;
  s.owing = owing;
  s.short = short;
}

/** What the year's money came to, where it is news. The 100 lives tell nothing. */
function tellMoney(s: State, after: ReturnType<typeof savingsAfter>, { given, short, owing, hadSavings }: Record<'given' | 'short' | 'owing' | 'hadSavings', boolean>, basics: number, say: Say): void {
  const refs = numbers('cost.adult', ...savedIds(s.plan), 'cost.leastShare', 'loan.maxShare', 'loan.debtLimit', 'loan.debtRate');
  if (given && !s.givenTo) say('debt', false, `Over the last year ${hadSavings ? 'your savings did not last' : 'what came in was not enough'}, and family or friends gave you about ${eur(after.fromFamily)}.`, numbers('support.given'));
  if (short && !s.short) {
    // When more is missing than the basic costs, bills stay unpaid too: the money left each month shows by how much.
    const less = after.short > basics + 60 ? `nothing was left for basic costs${basics >= 60 ? ` of about ${eur(basics / 12)} a month` : ''}` : `you lived on about ${eur(after.short / 12)} a month less than basic costs`;
    say('debt', true, `Over the last year ${hadSavings ? 'your savings ran out' : 'what came in was not enough'}: ${less}${owing && !s.owing ? `, and you now owe about ${eur(s.savings)}` : ''}.`, refs);
  } else if (owing && !s.owing) {
    say('debt', true, `${hadSavings ? 'Over the last year your savings ran out, and you' : 'You'} now owe about ${eur(s.savings)}.`, refs);
  } else if (!owing && s.owing) {
    say('debt', true, 'You have paid back what you owed.', refs);
  }
}

/** What nobody knows of a new partner: a partner who leaves takes their answers along. */
const UNKNOWN_PARTNER = { partnerEducation: undefined, partnerContract: undefined, partnerJobYears: null, partnerHealthTold: false, coupleYears: null, married: undefined, weds: undefined, closeness: undefined, outside: undefined, ofUs: undefined } satisfies Partial<State>;

/**
 * A new partner has the usual age for a partner of someone the reader's age, has worked in Romania so far, and brings no children of
 * their own in this version. As many as `ordinary.partnerWorks` have work, with pay drawn over the range of a kind of work; the others
 * find it as often as people who have been without it for a year or more. Past retirement age they have a pension. The two are not
 * married yet; some marry at once (memory.ts).
 * Someone who lives with their parents moves into a rented flat with them when the two pass the test of moving out by choice; else the
 * partner comes to live in the parents' home. In a home that was the parents' they stay.
 */
function meetPartner(run: Run, s: State, i: number, age: number, say: Say | undefined, why: Why | undefined) {
  const { n, d } = run;
  const kind = luckyKind(run, 'partnerKind', i);
  const partnerAge = usualPartnerAge(run, s.age);
  const retired = partnerAge >= retireAge(run, 'other', s.i);
  const out = !retired && d('partnerOut', i) >= n('ordinary.partnerWorks') / 100;
  const pay = payIn(run, kind, s.i, d('partnerPlace', i));
  Object.assign(s, { partner: true, partnerN: s.partnerN + 1, partnerFrom: s.i, partnerAge, partnerIll: false, partnerStopped: false, ownMoney: s.savings, partnerPay: pay, partnerLeast: 1, partnerRetired: retired, partnerOut: out, partnerMonthsOut: out ? 12 : 0, partnerSearch: 'new', partnerBenefit: 0, partnerYearsThere: 0, partnerPensionThere: 0, ...UNKNOWN_PARTNER, coupleYears: 0, married: 'no', weds: false });
  if (retired) s.partnerPay = partnerPensionFor(run, s);
  const theirs = homeWasParents(run, s);
  const stays = s.tenure === 'parents' && (theirs || whyNotMoveOut(run, s) !== null);
  const leaves = s.tenure === 'parents' && !stays;
  if (leaves) toRent(s);
  const money = out ? 'they have no paid work today' : `they bring in ${about(partnerIncome(run, s))} a month`;
  const how = stays ? `, and they move in with you in ${theirs ? "the home that was your parents'" : "your parents' home"}` : ` and move in together${leaves ? ' in a rented flat' : ''}`;
  say?.('metPartner', true, `You meet someone${how}; ${money}.`, [...numbers(partnerId(age), 'ordinary.partnerWorks', `pay.${kind}`, ...(leaves ? ([`rent.${s.place}`] as const) : stays && !theirs ? ([`rent.${s.place}`, 'cost.withParents'] as const) : []))], [partnerOf(s)], why);
}

/** The change in pay after a birth counts for each birth. */
function haveChild(run: Run, s: State) {
  const { n } = run;
  const woman = Math.max(0, 1 + n('child.payWoman') / 100);
  const man = Math.max(0, 1 + n('child.payMan') / 100);
  if (s.status !== 'retired' && !s.stopped && s.status !== 'student') s.pay *= byGender(run.c.gender, woman, man);
  if (!s.partnerRetired && !s.partnerStopped) s.partnerPay *= byGender(run.c.gender, man, woman);
  s.children++;
  s.kids = [...s.kids, { n: s.children, born: s.i, age: 0, ours: true, ex: 0, owed: false, there: false, two: true, theirs: s.partnerEducation, ...NOTHING_KNOWN }];
  s.childBorn = true;
}

/** The partner is gone, by death or separation: what was "ours" is theirs alone now, so no later partner has a share in it. */
function losePartner(s: State) {
  Object.assign(s, { partner: false, homeOurs: false, ownMoney: 0, partnerPay: 0, partnerOut: false, partnerMonthsOut: 0, partnerRetired: false, partnerIll: false, partnerStopped: false, partnerYearsThere: 0, partnerPensionThere: 0, ...UNKNOWN_PARTNER, partedAt: s.i });
}

/** What the two have together: savings, below zero when they owe, and a home that is theirs, less what is owed on it. */
const together = (run: Run, s: State) => s.savings + (owns(s) && s.homeOurs ? priceIn(run, s.place, s.size, s.i) - s.balance : 0);
/** What is still the reader's own of it: money from before that was spent is gone, and debts from before that were paid back too. */
const ownPart = (run: Run, s: State) => {
  const all = together(run, s);
  return Math.max(Math.min(0, all), Math.min(Math.max(0, all), s.ownMoney));
};

/**
 * What a couple gained together is halved, debts too, and what each had before stays theirs (a-life-separation). The model has the
 * reader's side only, so what leaves is exactly the former partner's half. `chosen`: the reader decided it. It is told as their
 * own act, and the rate at which couples part is no source of it.
 */
export function separate(run: Run, s: State, age: number, say: Say | undefined, why?: Why, chosen = false) {
  const { n, d } = run;
  const i = s.i - 1;
  s.separated = true;
  const theirs = partnerIncome(run, s);
  const who = partnerOf(s);
  const shared = s.kids.filter((k) => k.ours);
  // Grown children who still live at home stay with the parent with whom the younger ones live; no number is known for them.
  const sharedGrown = s.grown.filter((g) => g.ours && g.lives === 'withYou');
  // Whoever studies in a home of their own is paid for in the same way: by that parent, with the same maintenance (a-life-separation-students).
  const studying = s.grown.filter((g) => g.ours && g.lives === 'own' && g.does === 'student');
  // Nothing is paid for those abroad now; the rule holds for them once they are back.
  const studyHere = studying.filter((g) => !g.there);
  const atHome: readonly Kid[] = [...sharedGrown, ...shared];
  const all: readonly Kid[] = [...atHome, ...studyHere];
  const withMother = n('separation.childrenStayWoman') / 100;
  const stay = d('childrenStay', i) < byGender(run.c.gender, withMother, 1 - withMother);
  // Whether maintenance is paid is settled once for each separation, whoever would pay it.
  const pays = d('maintenancePaid', i) < n('separation.pays') / 100;
  const eligible = shared.length + [...sharedGrown, ...studyHere].filter(paidFor).length;
  const costs = eligible < all.length ? 'the costs of those who are under 19 or study' : 'their costs';
  /** What the parent who has not got the children pays, or why it is nothing. */
  const maintenance = (): string => {
    if (!pays) return 'no maintenance is paid';
    if (stay) return theirs < 2.5 ? 'your former partner has no income to pay maintenance from' : `your former partner pays towards ${costs}`;
    if (ownIncome(run, s) >= 2.5) return `you pay towards ${costs}`;
    return s.status === 'retired' || s.stopped ? 'you have no income to pay maintenance from' : `you pay towards ${costs}${eligible < all.length ? ',' : ''} once you have an income`;
  };
  let children = '';
  if (all.length > 0) {
    const others = childrenAtHome(s) > atHome.length || s.away.length > 0 || s.grown.some((g) => g.lives !== 'withYou');
    const one = atHome.length === 1;
    // The part that is about these children only, when there are others.
    const which = others ? `the ${one ? 'child' : 'children'} you have together at home` : one ? 'your child' : 'your children';
    const alone = studyHere.length === 1;
    const students = atHome.length > 0 ? (alone ? 'the one who studies' : 'those who study') : alone ? 'your child who studies' : 'your children who study';
    const parts = [
      ...(atHome.length > 0 ? [`${which} ${one ? 'lives' : 'live'} mostly with ${stay ? 'you' : 'your partner'}`] : []),
      ...(studyHere.length > 0 ? [`${stay ? 'you go' : 'your former partner goes'} on paying for ${students} and ${alone ? 'has a home' : 'have homes'} of their own`] : []),
      ...(eligible > 0 ? [maintenance()] : []),
    ];
    children = `; ${parts.length === 1 ? '' : `${parts.slice(0, -1).join(', ')}, and `}${parts[parts.length - 1]}`;
  }
  if (all.length + studying.length > 0) {
    if (stay) {
      s.kids = s.kids.map((k) => (k.ours ? { ...k, ours: false, ex: pays ? theirs : 0 } : k));
      s.grown = s.grown.map((g) => ((sharedGrown.includes(g) || studying.includes(g)) && pays && paidFor(g) ? { ...g, ex: theirs } : g));
    } else {
      s.kids = s.kids.filter((k) => !k.ours);
      s.away = [...s.away, ...shared.map((k) => ({ ...k, ours: false, owed: pays, there: s.abroad }))];
      s.grown = s.grown.map((g): Grown => {
        const theirsNow = { ...g, other: true, owed: pays && paidFor(g) };
        return sharedGrown.includes(g) ? { ...theirsNow, lives: 'otherParent', there: s.abroad } : studying.includes(g) ? theirsNow : g;
      });
    }
  }
  s.grown = s.grown.map((g) => (g.ours ? { ...g, ours: false } : g));
  const shareHome = owns(s) && s.homeOurs;
  const price = priceIn(run, s.place, s.size, s.i);
  const half = () => (together(run, s) - ownPart(run, s)) / 2;
  let theirHalf = half();
  const mine = together(run, s) - theirHalf;
  const rate = chosen ? [] : [separationId(age)];
  // The rule for sharing is stated with the rate (a-life-separation), so it is the source here whoever decided.
  const refs = numbers(separationId(age), ...(shareHome ? ([`price.${s.place}`] as const) : []));
  let text = '';
  if (shareHome && (theirHalf < 0 || s.savings < theirHalf)) {
    // Not enough saved to pay for the other half of the flat: it is sold, and each bears half of the costs.
    const fees = (price * n('home.sellFees')) / 100;
    const owed = s.savings < -5;
    s.savings += price - fees - s.balance;
    toRent(s);
    theirHalf = half();
    s.dealFees += mine - (s.savings - theirHalf);
    // The reader's own part comes on top of the half that each of the two has.
    const own = s.savings - 2 * theirHalf;
    // The news of the same year may just have said how much they owe.
    const sold = `The flat is sold${owed && s.savings >= 0 ? ', which also pays back what you owed' : ''}`;
    const each = `${sold}${owed && s.savings >= 0 ? ',' : ''} and what you own together is shared: each of you ${theirHalf >= 0 ? 'keeps' : 'still owes'} ${about(theirHalf)}`;
    // Whoever lives abroad rents there already.
    const rent = s.abroad ? '' : ', and you rent from now on';
    text =
      Math.abs(own) < 2.5 ? `${each}${rent}.`
      : own < 0 ? `${each}. You also still owe ${about(own)} from before${rent}.`
      : Math.abs(theirHalf) < 2.5 ? `${sold}. What is left, ${about(own)}, is money you had before${rent}.`
      : `${each}. You also keep ${about(own)} that you had before${rent}.`;
    refs.push(...numbers('home.sellFees', ...(s.abroad ? [] : [`rent.${s.place}` as const])));
  } else if (shareHome) {
    text = theirHalf < 2.5 ? 'You keep the flat, because it was paid with money you had before.' : `You keep the flat and pay your former partner half of what you own together, ${about(theirHalf)}, from your savings.`;
  } else if (theirHalf >= 2.5) text = `Your former partner takes half of what you saved together, ${about(theirHalf)}.`;
  else if (theirHalf <= -2.5) text = `Your former partner takes over half of what you owe together, ${about(theirHalf)}.`;
  s.savings -= theirHalf;
  s.owing = s.savings < -5;
  losePartner(s);
  say?.('separated', true, `${chosen ? 'You separate from your partner' : 'You and your partner separate'}${children}.`, numbers(...rate, ...(all.length > 0 ? (['separation.childrenStayWoman'] as const) : []), ...(studyHere.length > 0 ? (['grown.studyCostAway'] as const) : []), ...(eligible > 0 ? (['separation.pays'] as const) : []), ...(eligible > 0 && pays ? (['separation.oneChild', 'separation.twoChildren', 'separation.threeChildren'] as const) : [])), [who, ...all.map((k) => k.n).sort((a, b) => a - b).map((n): PersonId => `child${n}`)], why);
  if (text) say?.('separated', false, text, refs, [who]);
}

/** The part of a pension that was earned abroad, in the sentence that tells the pension. */
const fromAbroad = (part: number) => (part < 2.5 ? '' : `, ${eur(part)} of it from work abroad`);
const careerAbroad = (years: number) => (years > 0 ? (['pay.pensionYears', 'pay.pensionYearAbroad', 'act.abroad.typicalPay'] as const) : []);

function fallIll(run: Run, s: State, i: number, age: number, say: Say | undefined, why: Why | undefined) {
  s.ill = true;
  const text = 'You fall ill with a long-lasting illness that limits daily life';
  const refs = [...numbers(illnessId(age), 'illness.women', 'illness.airPass'), ...city('airQualityPm25')];
  if (s.status === 'retired' || s.status === 'student') return void say?.('ill', true, `${text}.`, refs, undefined, why);
  if (s.status === 'working' && run.d('stopWork', i) < run.n('illness.stopWork') / 100) {
    // Paid like a pension that starts early: the model has no separate figure for an illness pension.
    const pay = pensionFor(run, s);
    Object.assign(s, { status: 'out', stopped: true, pay, fourDay: false, remote: false, extraHours: 0 });
    say?.('ill', true, `${text}.`, refs, undefined, why);
    say?.('stoppedWork', true, `You stop working because of your illness${monthly(', and get', pay)}.`, numbers('illness.stopWork', 'pay.pensionShare', ...(s.yearsThere > 0 ? (['pay.pensionYears'] as const) : [])));
    return;
  }
  const before = ownIncome(run, s);
  s.pay *= 1 - Math.min(1, Math.abs(run.own('illness.payLoss')) / 100);
  // Only what the illness does: with the pay rise of the year the pay can still be higher than the year before.
  const pay = s.status === 'working' ? monthly(', which takes', before - ownIncome(run, s), ' a month off your pay') : '';
  say?.('ill', true, `${text}${pay}.`, [...refs, ...numbers('illness.payLoss')], undefined, why);
}

/**
 * The partner falls ill for long, at the rates for their age, and loses pay or stops working as the reader would. Their health in 2026 is
 * not known unless the reader told, so their chance of dying stays the published one, which holds ill and well together (as for a reader who did not say).
 */
function partnerIllness(run: Run, s: State, i: number, say: Say | undefined, why: Why | undefined) {
  s.partnerIll = true;
  const text = 'Your partner falls ill with a long-lasting illness that limits daily life';
  const refs = [...numbers(illnessId(s.partnerAge - 1), 'illness.airPass'), ...city('airQualityPm25')];
  const who = [partnerOf(s)];
  const works = !s.partnerRetired && s.partnerPay > 0;
  if (works && !s.partnerOut && run.d('partnerStopWork', i) < run.n('illness.stopWork') / 100) {
    s.partnerPay = partnerPensionFor(run, s);
    s.partnerStopped = true;
    say?.('partnerIll', true, `${text}.`, refs, who, why);
    say?.('partnerIll', true, `Your partner stops working because of the illness${monthly(', and gets', s.partnerPay)}.`, numbers('illness.stopWork', 'pay.pensionShare', ...(s.partnerYearsThere > 0 ? (['pay.pensionYears'] as const) : [])), who);
    return;
  }
  const before = partnerIncome(run, s);
  if (works) s.partnerPay *= 1 - Math.min(1, Math.abs(quantile(run.ctx.numbers['illness.payLoss'], run.d('partnerIllPay', i))) / 100);
  const pay = works && !s.partnerOut ? monthly(', which takes', before - partnerIncome(run, s), ' a month off their pay') : '';
  say?.('partnerIll', true, `${text}${pay}.`, [...refs, ...(works ? numbers('illness.payLoss') : [])], who, why);
}

/**
 * Pay follows the city, a year more of experience and one's own luck, new each year; the changes add up. Out of work it only
 * follows the city. Pensions follow part of the city's growth, except in years when they are not raised and lose that
 * year's inflation: one draw for the whole country, so the reader's and the partner's pension always share it. The rise of 2027 is
 * already law, so no such year comes before 2028.
 */
export function movePay(run: Run, s: State, i: number, say: Say | undefined) {
  const { n, d, ctx } = run;
  s.level *= 1 + averageGrowth(run, i);
  s.levelAbroad *= 1 + n('act.abroad.payGrowth') / 100;
  const frozen = i > 0 && d('pensionFrozen', i) < n('pay.pensionFrozen') / 100;
  const pension = frozen ? 1 / (1 + n('cost.inflation') / 100) : 1 + Math.max(0, averageGrowth(run, i)) * (n('pay.pensionGrowthPass') / 100);
  if (frozen) pensionsFrozen(s, (1 - pension), say);
  const mine = (key: string) => aroundAverage(ctx.numbers['pay.yearLuck'], d(key, i)) / 100;
  if (s.status === 'retired' || s.stopped) s.pay *= pension;
  else if (s.status === 'working') s.pay *= Math.max(0, 1 + payGrowth(run, s.kind, i) + experience(run, s.age) + mine('payLuck'));
  else if (s.status === 'out') s.pay *= Math.max(0, 1 + payGrowth(run, s.kind, i));
  if (s.partner) s.partnerPay *= s.partnerRetired || s.partnerStopped ? pension : Math.max(0, 1 + payGrowth(run, null, i) + (s.partnerOut ? 0 : experience(run, s.partnerAge) + mine('partnerPayLuck')));
}

/** What a year without a rise takes from the pensions from Romania of the two; nothing is said where it touches neither. */
function pensionsFrozen(s: State, lost: number, say: Say | undefined) {
  if (!say) return;
  const mine = s.status === 'retired' || s.stopped ? s.pay * lost : 0;
  const theirs = s.partner && (s.partnerRetired || s.partnerStopped) ? s.partnerPay * lost : 0;
  const by = mine + theirs;
  if (by <= 0) return;
  const part = s.status === 'retired' && s.pensionThere > 0 ? 'the part of yours from Romania' : 'yours';
  const whose = mine > 0 && theirs > 0 ? `${part} and your partner's together buy` : mine > 0 ? `${part} buys` : "your partner's buys";
  say('pensionFrozen', false, `Pensions are not raised this year, so after inflation ${whose} ${by < 2.5 ? 'a little' : `about ${eur(by)} a month`} less.`, numbers('pay.pensionFrozen', 'cost.inflation'), theirs > 0 ? [partnerOf(s)] : undefined);
}

function retire(run: Run, s: State, say: Say | undefined) {
  const { n } = run;
  const over = s.age >= retireAge(run, run.c.gender, s.i);
  const already = s.age - 1 >= retireAge(run, run.c.gender, s.i - 1);
  const refs = (years: number) => numbers('retire.ageMan', 'retire.ageWoman2026', 'retire.ageWoman2035', 'pay.pensionShare', ...careerAbroad(years));
  if (over && s.status !== 'retired' && s.status !== 'student') {
    if (!s.stopped) s.pay = pensionFor(run, s);
    Object.assign(s, { status: 'retired', fourDay: false, remote: false, extraHours: 0 });
    const pension = ownIncome(run, s);
    const part = fromAbroad(s.pensionThere);
    say?.('retired', true, already ? `You are past retirement age, and in this model your working life ends now${monthly(', with a pension of', pension)}${part}.` : `You reach retirement age${monthly(', and your pension is', pension)}${part}.`, refs(s.yearsThere));
  }
  if (s.status === 'student' && s.age >= Math.max(n('student.finishAge'), run.c.age + 1)) {
    // Whoever ends their studies here has the degree that they studied for.
    s.education = 'high';
    if (over) {
      s.status = 'retired';
      say?.('retired', true, 'You finish your studies past retirement age, and your income stays the same.', refs(0));
    } else {
      startWorkingLife(run, s);
      // Studies can end at any moment of the year, and the search starts there.
      const left = 1 - run.d('studiesEnd', s.i);
      const trail = say && newTrail();
      const { chance, wait } = finding(run, s, trail);
      if (wait(run.d('firstJob', s.i)) <= left) {
        newJob(s, s.kind, s.pay);
        say?.('firstJob', true, `You finish your studies and start work in ${KIND_WORDS[s.kind!]}, for about ${eur(ownIncome(run, s))} a month.`, numbers('student.finishAge', 'jobFind.firstJob', `pay.${s.kind!}`, 'pay.starter'), undefined, because(trail, chance));
      } else {
        s.monthsOut = 12 * left;
        say?.('firstJob', true, 'You finish your studies and look for your first job.', numbers('student.finishAge', 'jobFind.firstJob'), undefined, because(trail, chance));
      }
    }
  }
  if (s.partner && !s.partnerRetired && s.partnerAge >= retireAge(run, 'other', s.i)) {
    s.partnerRetired = true;
    s.partnerOut = false;
    if (!s.partnerStopped) s.partnerPay = partnerPensionFor(run, s);
    const pension = partnerIncome(run, s);
    say?.('partnerRetired', true, `Your partner reaches retirement age, and ${pension < 2.5 ? 'has no pension, because they had no income of their own' : `their pension is ${about(pension)} a month${fromAbroad(s.partnerPensionThere)}`}.`, refs(s.partnerYearsThere), [partnerOf(s)]);
  }
}

/** A weekly habit ends when there is less free time than it takes, or, after its first year, as often as people give such habits up. */
function endHabits(run: Run, s: State, i: number, did: readonly ActionId[], say: Say | undefined) {
  const what = { club: 'going to the club', sport: 'running or exercising', together: s.abroad ? 'calling family every week' : 'keeping an evening a week for family' };
  for (const habit of HABITS) {
    if (!s[habit]) continue;
    const free = freeHours(run, s, s.i);
    if (free < usedFree(run, s)) {
      s[habit] = false;
      say?.('action', false, `You stop ${what[habit]}: you have about ${Math.round(free)} free hours a week now.`, numbers(`act.${habit}.hours`, 'time.personal'));
    } else if (!did.includes(habit) && run.d(`${habit}Ends`, i) >= run.n('act.habit.keepsLater') / 100) {
      s[habit] = false;
      say?.('action', false, `You stop ${what[habit]}.`, numbers('act.habit.keepsLater'));
    }
  }
}

/** News and changes whose own sentence already tells what they do to an income. */
const TELLS_OWN: readonly string[] = ['jobLost', 'jobFound', 'firstJob', 'stoppedWork', 'retired', 'childBorn', 'course', 'switch', 'raise', 'fourday', 'abroad', 'back'];
const TELLS_PARTNER: readonly string[] = ['partnerJobLost', 'partnerJobFound', 'partnerRetired', 'partnerDied', 'separated', 'metPartner', 'abroad', 'back'];

/**
 * A rent rise of 5% or more, and what else changed: one sentence for a year in which nothing happened; beside other news, an income that
 * changed by as much as counts (`little.money`), so that nobody takes the pay rise of a year for the effect of its news.
 */
function cityNews(run: Run, s: State, i: number, ev: NonNullable<Events>, say: Say, before: ReturnType<typeof moneyOf>, did: readonly ActionId[]) {
  const now = s.i;
  const rise = 100 * (run.w.rent[now] / run.w.rent[i] - 1);
  if (s.tenure === 'rent' && !s.abroad && rise >= 5) {
    say('rentJump', true, `Rents in the city go up by ${percent(rise)} in a year, and yours is now ${about(rentIn(run, s, now))} a month.`, [...numbers(`rent.${s.place}`), ...city('avgRentEur')]);
  }
  const m = moneyOf(run, s, now);
  const left = (now = '') => (eur(m.left) === '€0' ? `what comes in and what goes out are ${now}about equal` : m.left > 0 ? `you ${now}have about ${eur(m.left)} left each month` : `you are ${now}about ${eur(m.left)} short each month`);
  /** The month has gone from money left to short, or back: told in the year in which it shows. */
  const turned = isShort(m.left) !== isShort(before.left);
  /** A step of a few euros over the line is told, but it does not stop the years from playing on. */
  const big = turned && Math.abs(m.left - before.left) >= run.n('little.money');
  const change = (word: string, by: number, refs: Ref[]) => ({ word, by, refs });
  const { gender } = run.c;
  const born = ev.some((e) => e.kind === 'childBorn');
  const payAbroad = s.abroad ? (['act.abroad.payGrowth', 'act.abroad.payPass'] as const) : [];
  const incomes = [
    change('Your own income', m.own - before.own, [...(s.status === 'working' ? numbers('pay.growthPass', experienceId(s.age), 'pay.yearLuck', ...payAbroad) : s.status === 'retired' || s.stopped ? numbers('pay.growthPass', 'pay.pensionGrowthPass') : numbers('pay.benefit', 'pay.benefitMonths')), ...city('gdpPerPerson')]),
    change("Your partner's income", m.partner - before.partner, s.partnerOut ? numbers('pay.benefit', 'pay.benefitMonths') : [
      ...numbers('pay.growthPass', ...(s.partnerRetired || s.partnerStopped ? (['pay.pensionGrowthPass'] as const) : ([experienceId(s.partnerAge), 'pay.yearLuck', ...payAbroad, ...(born && gender !== 'woman' ? (['child.payWoman'] as const) : []), ...(born && gender !== 'man' ? (['child.payMan'] as const) : [])] as const))),
      ...city('gdpPerPerson'),
    ]),
  ];
  const monthTurned = () => {
    const text = left('now ');
    say('balance', big, `${text.charAt(0).toUpperCase()}${text.slice(1)}.`, numbers('cost.adult'));
  };
  const told = (c: (typeof incomes)[number]) => `${c.word} ${c.by > 0 ? 'goes up' : 'goes down'} by about ${eur(c.by)} a month`;
  // A moment says nothing about money, so what the year did to it is told beside it as in any other year.
  if (ev.some((e) => e.kind !== 'moment')) {
    const news = [...ev.map((e) => e.kind as string), ...did];
    for (const [k, tells] of [TELLS_OWN, TELLS_PARTNER].entries()) {
      // A year in which pensions are not raised says what that takes from them.
      const pension = news.includes('pensionFrozen') && (k === 0 ? s.status === 'retired' || s.stopped : s.partnerRetired || s.partnerStopped);
      if (Math.abs(incomes[k].by) >= run.n('little.money') && !pension && !news.some((x) => tells.includes(x)) && !(k === 1 && s.partnerStopped && news.includes('partnerIll'))) {
        // The news of an illness says what it takes off the pay; this is the year as a whole.
        const ill = k === 0 ? s.status === 'working' && news.includes('ill') : news.includes('partnerIll') && !s.partnerRetired && !s.partnerOut;
        const text = told(incomes[k]);
        say('income', false, `${ill ? `In all, ${text.charAt(0).toLowerCase()}${text.slice(1)}` : text}.`, ill ? [...numbers('illness.payLoss'), ...incomes[k].refs] : incomes[k].refs);
      }
    }
    if (turned) monthTurned();
    return;
  }
  const changes = [
    ...incomes,
    change(owns(s) ? 'What your home costs' : 'Your rent', m.home - before.home, owns(s) ? numbers('loan.rate', 'cost.inflation') : [...numbers(`rent.${s.place}`), ...city('avgRentEur')]),
    change('Your energy bill', m.energy - before.energy, [...numbers('cost.energy'), ...city('energyPriceIndex')]),
  ].sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  const [top] = changes;
  const kind = turned ? 'balance' : 'quiet';
  if (Math.abs(top.by) < 5) say(kind, big, `Little changes this year, and ${left()}.`, numbers('cost.adult'));
  else say(kind, big, `${told(top)}, and ${left()}.`, [...top.refs, ...numbers('cost.adult')]);
}
