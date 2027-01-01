/*
 * The people close to the reader who have lives of their own: the children from their first years to a home of their own, and the
 * parents, who may come to need daily help. (The partner's year is in step.ts, beside the reader's.)
 */
import type { ActionId, LifeNumberId } from '../numbers';
import type { PersonId, Why } from '../types';
import { quantile } from '../luck';
import { saying } from '../moments';
import { eur, numbers } from '../words';
import { abroadId, deathIds, helpNowId, leftBy, needStarts, parentDyingChance, studyChance } from './chances';
import { babyHere, careHoursId, childCostId, freeHours, kidCost, moneyOf, type Money } from './money';
import { CHILD_GROWN, PARENTS, STAGES, STUDY_PAID_UNTIL, billShown, childrenAtHome, homeWasParents, ownAbroad, paidFor, studiesAway, toHelp, type Grown, type Kid, type Parent, type Parents, type Run, type Say, type State, type Which } from './state';
import { because, newTrail, together, unsureOf, type Trail } from './why';

/* ---------------------------------------------------------------- children */

/** The names of a child's luck, made once: 100 lives ask for them thousands of times. */
const luckKeys = new Map<string, string[]>();
function luckKey(n: number, what: 'StudyYears' | 'Work' | 'Study' | 'HomeCost' | 'Abroad' | 'Back' | 'Leaves'): string {
  let keys = luckKeys.get(what);
  if (!keys) luckKeys.set(what, (keys = []));
  return (keys[n] ??= `child${n}${what}`);
}

/**
 * Work or not, for a grown child who does not study. Each child has one luck for life, so nobody goes in and out of work by the year. Who
 * has ended their studies has work as often as people of 25 to 29, at any age.
 */
export const workOrNot = (run: Run, g: Worker) => ((g.left?.luck ?? g.luck!) < workShare(run, g) ? 'working' : 'out');
type Worker = Pick<Kid, 'age' | 'left'> & Partial<Pick<Grown, 'studied' | 'luck' | 'stayed'>>;
/**
 * The share who have work. Who left school without finishing it has a share of their own, which from 25 on moves as that of the others does.
 * They are part of everybody too, so whoever was seen to stay at school has work a little more often than everybody.
 */
function workShare(run: Run, { age, studied = false, left, stayed = 0 }: Worker): number {
  const all = run.n(workId(age, studied)) / 100;
  if (!left && (stayed === 0 || run.n('moment.quits') === 0)) return all;
  const young = run.n('grown.work19to24') / 100;
  const ofLeft = young > 0 ? ((run.n('grown.workLeft') / 100) * all) / young : all;
  // Measured at 19 to 24. Before that our assumption: none at 15, as a contract is legal from 16 on, and from there evenly up to it at 19.
  if (left) return ofLeft * Math.max(0, Math.min(1, (age - 15) / (CHILD_GROWN - 15)));
  const share = Math.min(0.5, leftBy(run, stayed) / (age < 25 && !studied ? Math.max(0.01, 1 - run.n('grown.study') / 100) : 1));
  return Math.min(1, (all - share * ofLeft) / (1 - share));
}
const workId = (age: number, studied: boolean): LifeNumberId => (age < 25 && !studied ? 'grown.work19to24' : 'grown.work25to29');

/**
 * What a child of 19 or over does. Studies last whole years; a child who was already older in 2026 studies when they went on to it at 19
 * and those years are not over. `study`: how likely it was that they went on to it. `stayed`: see `Grown`.
 */
export function grownUp(run: Run, kid: Kid, i: number, lives: Grown['lives'], study: number, stayed = 0): Grown {
  const { d, ctx } = run;
  const until = CHILD_GROWN + Math.max(1, Math.round(quantile(ctx.numbers['grown.studyYears'], d(luckKey(kid.n, 'StudyYears'), i))));
  const luck = d(luckKey(kid.n, 'Work'), i);
  const goes = d(luckKey(kid.n, 'Study'), i) < study;
  const studied = goes && kid.age >= until;
  const does = goes && !studied ? 'student' : workOrNot(run, { age: kid.age, left: kid.left, studied, luck, stayed });
  const paid = does === 'student';
  const adds = quantile(ctx.numbers['grown.homeCost'], d(luckKey(kid.n, 'HomeCost'), i)) / 100;
  return { ...kid, ex: paid ? kid.ex : 0, owed: paid && kid.owed, lives, until, studied, luck, adds, does, other: lives === 'otherParent', assumed: false, stayed };
}

const COST_IDS = { student: 'grown.studyCost', working: 'grown.homeCost', out: 'cost.secondAdult' } as const;
const MAINTENANCE: LifeNumberId[] = ['separation.oneChild', 'separation.twoChildren', 'separation.threeChildren'];

const leaveId = (age: number): LifeNumberId => (age < 25 ? 'grown.leave19to24' : age < 30 ? 'grown.leave25to29' : 'grown.leave30plus');

const HOW_MANY = ['', 'One', 'Two', 'Three', 'Four', 'Five'];
const howMany = (n: number) => HOW_MANY[n]?.toLowerCase() ?? String(n);

/** The same step of one child, or of two of the same age: told in one sentence, with what it does to the money together. */
type Step = { kind: Parameters<Say>[0]; age: number; children: number[]; one: string; many: string; ending: string; refs: LifeNumberId[]; costs: number; maintenanceEnds: number; paidIn: boolean; whys: Why[] };

/** `all`: how many children there are; `ofAge`: how many of them have this age. */
function stepText(step: Step, all: number, ofAge: number): string {
  const { age, children, costs: by, maintenanceEnds: ends } = step;
  const parts = [
    Math.abs(by) < 5 ? '' : `your costs go ${by > 0 ? 'up' : 'down'} by about ${eur(by)} a month${by > 0 && step.paidIn ? ', because they paid in more than they cost' : ''}`,
    ends >= 5 ? `the ${eur(ends)} a month that their other parent paid towards their costs ends` : ends <= -5 ? `their other parent pays about ${eur(ends)} a month towards their costs` : '',
  ].filter(Boolean);
  const money = parts.length === 0 ? '' : `, ${parts.length === 1 ? 'and ' : ''}${parts.join(', and ')}`;
  const several = children.length > 1;
  const who = several ? `${children.length === ofAge ? `Your ${howMany(ofAge)}` : `${HOW_MANY[children.length] ?? children.length} of your`} children of ${age}` : `Your child${all === 1 ? '' : ` of ${age}`}`;
  return `${who} ${several ? step.many : step.one}${ends < 5 ? step.ending : ''}${money}.`;
}

/** Every child gets a year older. Children who live with the other parent have the same steps in their lives as those at home. */
export function growUp(run: Run, s: State, i: number, say: Say | undefined) {
  if (s.kids.length + s.away.length + s.grown.length === 0) return;
  const older = <T extends Kid>(k: T): T => ({ ...k, age: k.age + 1 });
  const freeBefore = say ? freeHours(run, s, s.i) : 0;
  const babies = say ? [...s.kids, ...s.grown].filter((k) => babyHere(s, k)).map((k) => k.n) : [];
  s.kids = s.kids.map(older);
  s.away = s.away.map(older);
  s.grown = s.grown.map(older);
  const young = [...s.kids, ...s.away];
  const all = young.length + s.grown.length;
  if (say) {
    for (const { age, name } of STAGES) {
      const now = young.filter((k) => k.age === age);
      if (now.length === 0) continue;
      const whose = all === 1 ? 'Your child reaches' : now.length === 1 ? 'One of your children reaches' : now.length === all ? 'Your children reach' : `${HOW_MANY[now.length] ?? now.length} of your children reach`;
      // Only those who live with the reader cost by their age; for the others maintenance is paid, which does not follow it.
      const by = now.reduce((sum, k) => sum + (s.kids.includes(k) ? kidCost(run, s, age) - kidCost(run, s, age - 1) : 0), 0);
      const told = Math.abs(by) >= 5;
      say('schoolStage', false, `${whose} the age of ${name}${told ? `, and your costs go ${by > 0 ? 'up' : 'down'} by about ${eur(by)} a month` : ''}.`, told ? numbers('cost.adult', childCostId(age - 1), childCostId(age)) : [], now.map((k): PersonId => `child${k.n}`));
    }
    // The care of children takes hours by the age of the youngest at home: fewer from 7 on, none from 18 on.
    const youngest = Math.min(...s.kids.map((k) => k.age));
    const more = Math.round(freeHours(run, s, s.i) - freeBefore);
    if ((youngest === 7 || youngest === 18) && more >= 1) {
      const now = s.kids.filter((k) => k.age === youngest);
      const several = now.length > 1;
      const whose =
        now.length === all ? (several ? 'Your children' : 'Your child')
        : s.away.some((k) => k.age < youngest) ? (several ? `The ${howMany(now.length)} youngest children who live with you` : 'The youngest child who lives with you')
        : several ? `Your ${howMany(now.length)} youngest children` : 'Your youngest child';
      const why = youngest === 7 ? 'children take less care from that age on' : 'no hours of care are counted from that age on';
      say('schoolStage', false, `${whose} ${several ? 'turn' : 'turns'} ${youngest}, and you have about ${more} more free ${more === 1 ? 'hour' : 'hours'} a week, because ${why}.`,
        numbers('child.hoursWoman', 'child.hoursMan', 'child.olderShare'), now.map((k): PersonId => `child${k.n}`));
    }
  }

  const steps: Step[] = [];
  /** One step in the life of one child, in words for one and for several, with what it does to the reader's costs. `ending`: said only where no amount says it. */
  const tell = (kind: Step['kind'], child: Kid, [one, many]: readonly [string, string], refs: () => LifeNumberId[], change: () => void, ending = '', paidIn = false, why?: Why) => {
    if (!say) return change();
    const month = () => {
      const m = moneyOf(run, s, s.i);
      return { costs: m.home + m.energy + m.living, maintenance: m.maintenance };
    };
    const before = month();
    change();
    const now = month();
    const step = { kind, age: child.age, children: [child.n], one, many, ending, refs: refs(), costs: now.costs - before.costs, maintenanceEnds: before.maintenance - now.maintenance, paidIn, whys: why ? [why] : [] };
    const same = steps.find((x) => x.kind === kind && x.age === step.age && x.one === one && x.ending === ending);
    if (!same) return void steps.push(step);
    same.children.push(child.n);
    same.refs = [...new Set([...same.refs, ...step.refs])];
    same.costs += step.costs;
    same.maintenanceEnds += step.maintenanceEnds;
    same.paidIn ||= paidIn;
    same.whys.push(...step.whys);
  };
  /** A child who works at home and pays in more than they cost: it gets dearer when they leave. */
  const paysIn = (g: Grown) => g.lives === 'withYou' && g.does === 'working' && g.adds < 0;
  const swap = (g: Grown) => void (s.grown = s.grown.map((x) => (x.n === g.n ? g : x)));
  const costIds = (g: Grown): LifeNumberId[] => (studiesAway(g) ? ['grown.studyCostAway'] : g.lives === 'withYou' ? [COST_IDS[g.does], ...(s.tenure === 'rent' && childrenAtHome(s) === 1 ? (['rent.family'] as const) : [])] : []);

  for (let g of s.grown) {
    const age = g.age - 1;
    const maintained = (g.owed || g.ex > 0) && !ownAbroad(g) ? MAINTENANCE : [];
    if (g.does === 'student' && g.age >= g.until) {
      const next: Grown = { ...g, does: workOrNot(run, { ...g, studied: true }), studied: true, ex: 0, owed: false, assumed: false };
      tell(next.does === 'working' ? 'childWorks' : 'childGrown', g, next.does === 'working' ? ['ends their studies and starts work', 'end their studies and start work'] : ['ends their studies and has no paid work', 'end their studies and have no paid work'], () => ['grown.studyYears', workId(g.age, true), ...maintained, ...costIds(g), ...costIds(next)], () => swap(next));
      g = next;
    } else if (g.does === 'student' && !paidFor(g) && (g.owed || g.ex > 0)) {
      const next: Grown = { ...g, ex: 0, owed: false };
      if (ownAbroad(g)) swap(next);
      else tell('childStudies', g, [all === 1 ? `still studies at ${STUDY_PAID_UNTIL}` : 'still studies', 'still study'], () => MAINTENANCE, () => swap(next), ', and maintenance for them ends');
      g = next;
    } else if (g.does !== 'student' && workOrNot(run, g) !== g.does) {
      // The share who have work is another one from 25 on.
      const next: Grown = { ...g, does: g.does === 'out' ? 'working' : 'out', assumed: false };
      tell(next.does === 'working' ? 'childWorks' : 'childGrown', g, next.does === 'working' ? ['finds work', 'find work'] : ['no longer has paid work', 'no longer have paid work'], () => [workId(g.age, g.studied), ...costIds(g), ...costIds(next)], () => swap(next));
      g = next;
    }
    // Whoever lives in the reader's home is where the reader is. A child who studies goes on costing, and maintenance for them goes on, in
    // any home in Romania until their studies end; while they live abroad on their own no money goes either way (see `ownAbroad`).
    const there = g.lives === 'withYou' ? s.abroad : g.there;
    const goesId = age < 30 ? 'grown.abroad' : abroadId(age);
    const goes = there ? 0 : run.n(goesId) / 100;
    if (run.d(luckKey(g.n, 'Abroad'), i) < goes) {
      const next: Grown = { ...g, lives: 'own', there: true };
      tell('childAbroad', g, ['moves abroad', 'move abroad'], () => [goesId, ...maintained, ...costIds(g)], () => swap(next), '', paysIn(g));
    } else if (g.lives === 'own') {
      if (there && run.d(luckKey(g.n, 'Back'), i) < run.n('act.abroad.returns') / 100) tell('childAbroad', g, ['moves back to Romania', 'move back to Romania'], () => ['act.abroad.returns', ...(g.owed || g.ex > 0 ? MAINTENANCE : []), ...costIds({ ...g, there: false })], () => swap({ ...g, there: false }));
    } else {
      // The published rate holds everyone who leaves, those who go abroad too.
      const leaves = Math.max(0, (run.n(leaveId(age)) / 100 - goes) / (1 - goes));
      const next: Grown = { ...g, lives: 'own', there };
      if (run.d(luckKey(g.n, 'Leaves'), i) < leaves) tell('childLeaves', g, ['moves into a home of their own', 'move into homes of their own'], () => [leaveId(age), ...costIds(g), ...costIds(next)], () => swap(next), '', paysIn(g));
    }
  }

  for (const k of young) {
    if (k.age < CHILD_GROWN) {
      if (k.left && workOrNot(run, k) === 'working' && workOrNot(run, { ...k, age: k.age - 1 }) === 'out') tell('childWorks', k, ['starts work', 'start work'], () => ['grown.workLeft'], () => undefined);
      continue;
    }
    const withYou = s.kids.includes(k);
    const trail = say && newTrail();
    // The education of its parents counts, wherever they live now: the higher of the two.
    // The years from 15 to 18 that were lived here. Whoever left school does not go on to study.
    const stayed = k.left ? 0 : Math.min(CHILD_GROWN - 15, s.i - 1);
    const study = k.left ? 0 : studyChance(run, { own: s.education, other: k.theirs, two: k.two }, k.school, trail, { track: k.track, unsure: unsureOf('study', k.beliefs), baby: k.baby !== undefined || k.expects, stayed, schoolLived: k.schoolLived });
    const next = grownUp(run, k, i, withYou ? 'withYou' : 'otherParent', study, stayed);
    const [kind, does, id] = k.left ? (next.does === 'working' ? (['childWorks', ['is grown up now and has work', 'are grown up now and have work'], 'grown.workLeft'] as const) : (['childGrown', ['is grown up now and has no paid work', 'are grown up now and have no paid work'], 'grown.workLeft'] as const)) : (
      { student: ['childStudies', ['goes on to study', 'go on to study'], 'grown.study'], working: ['childWorks', ['starts work', 'start work'], workId(k.age, false)], out: ['childGrown', ['neither studies nor has paid work', 'neither study nor have paid work'], workId(k.age, false)] } as const
    )[next.does];
    const old: LifeNumberId[] = [...(withYou ? (['cost.child15to18'] as const) : []), ...(k.owed || k.ex > 0 ? MAINTENANCE : [])];
    tell(kind, k, does, () => [id, ...old, ...costIds(next)], () => {
      s.kids = s.kids.filter((x) => x !== k);
      s.away = s.away.filter((x) => x !== k);
      s.grown = [...s.grown, next];
    }, '', false, next.does === 'student' ? because(trail, study) : undefined);
  }
  const ages = [...s.kids, ...s.away, ...s.grown].map((k) => k.age);
  for (const step of steps) say!(step.kind, false, stepText(step, all, ages.filter((a) => a === step.age).length), numbers(...step.refs), step.children.map((n): PersonId => `child${n}`), together(step.whys, `${step.children.length} children of ${step.age} in Bucharest, all of whom go on to study`));
  if (say) tellBabies(run, s, babies, say);
}

/** The children of the reader's children: a birth, and what a grandchild in the reader's home changes as it grows or moves out. `before`: whose baby lived here when the year began. */
function tellBabies(run: Run, s: State, before: readonly number[], say: Say) {
  const all = [...s.kids, ...s.away, ...s.grown];
  const parents = all.filter((k) => k.baby);
  if (parents.length === 0) return;
  const names = all.map((k) => ({ id: `child${k.n}`, role: 'child', age: k.age }));
  const tell = (text: string, refs: LifeNumberId[], of: readonly Kid[]) => say('schoolStage', false, saying(text, names, `child${of[0].n}`), numbers(...refs), of.map((k): PersonId => `child${k.n}`));
  /** The free hours that are more, or fewer, than if these babies were as given. */
  const hours = (of: readonly Kid[], baby: (k: Kid) => Kid['baby']) => {
    const as = <T extends Kid>(k: T): T => (of.includes(k) ? { ...k, baby: baby(k) } : k);
    return Math.round(freeHours(run, s, s.i) - freeHours(run, { ...s, kids: s.kids.map(as), grown: s.grown.map(as) }, s.i));
  };
  const inHours = (by: number) => (Math.abs(by) < 1 ? '' : `you have about ${Math.abs(by)} ${by > 0 ? 'more' : 'fewer'} free ${Math.abs(by) === 1 ? 'hour' : 'hours'} a week`);
  const inCosts = (by: number) => (Math.abs(by) < 5 ? '' : `your costs go ${by > 0 ? 'up' : 'down'} by about ${eur(by)} a month`);
  const both = (...parts: string[]) => parts.filter(Boolean).join(', and ');
  for (const k of parents) {
    if (k.baby!.born !== s.i) continue;
    const here = babyHere(s, k);
    const changes = here ? both(inCosts(kidCost(run, s, 0)), inHours(hours([k], () => undefined))) : '';
    tell(`{child} has a baby. ${here ? `Both live with you${changes && `: ${changes}`}` : 'The young parents and the other family look after it'}.`, here ? ['cost.adult', childCostId(0), 'child.hoursWoman', 'child.hoursMan'] : ['moment.teenParent'], [k]);
  }
  for (const age of [6, 7]) {
    const now = parents.filter((k) => babyHere(s, k) && s.i - k.baby!.born === age);
    if (now.length === 0) continue;
    const changes = age === 6 ? inCosts(now.length * (kidCost(run, s, 6) - kidCost(run, s, 5))) : inHours(hours(now, (k) => ({ ...k.baby!, born: k.baby!.born + 1 })));
    const whose = now.length === 1 ? 'Your grandchild' : `${HOW_MANY[now.length] ?? now.length} of your grandchildren`;
    if (changes) tell(`${whose} ${now.length === 1 ? 'turns' : 'turn'} ${age}, and ${changes}.`, age === 6 ? ['cost.adult', childCostId(5), childCostId(6)] : ['child.hoursWoman', 'child.hoursMan'], now);
  }
  for (const k of s.grown) {
    if (!before.includes(k.n) || babyHere(s, k)) continue;
    const stayed = { ...s, grown: s.grown.map((g) => (g === k ? { ...g, lives: 'withYou' as const } : g)) };
    const changes = inHours(Math.round(freeHours(run, s, s.i) - freeHours(run, stayed, s.i)));
    if (changes) tell(`The baby of {child} moves out too, and ${changes}.`, ['child.hoursWoman', 'child.hoursMan'], [k]);
  }
}

/* ---------------------------------------------------------------- parents */

const GENDER = { mother: 'woman', father: 'man' } as const;
const put = (s: State, who: Which, change: Partial<Parent>) => void (s.parents = { ...s.parents, [who]: { ...s.parents[who]!, ...change } });

/**
 * The reader gives the help themselves from now on, for as long as this parent lives and they live here. Some of those with a job stop
 * working because of it, in the year it begins: true for them. They left themselves, so there is no benefit, and they look for no work
 * while they help; once that has ended they look for it like anyone without it (see step.ts).
 */
export function giveCare(run: Run, s: State, who: Which): boolean {
  put(s, who, { given: 'you' });
  if (s.status !== 'working' || run.d(`${who}CareStopsWork`, s.i) >= run.n('act.care.stopsWork') / 100) return false;
  Object.assign(s, { status: 'out', leftForCare: true, fourDay: false, remote: false, extraHours: 0, monthsOut: 0, search: 'new', benefit: 0 });
  return true;
}

/** From now on the family pays for it. */
export const payForCare = (s: State, who: Which) => put(s, who, { given: 'paid' });

/** Whom helping, or paying for help, would be for now. */
export const whomToHelp = (run: Run, s: State, id: 'care' | 'payCare'): Which | undefined =>
  toHelp(id, (who) => (s.parents[who]?.needs ? { given: s.parents[who].given, billShown: billShown(run, who) } : undefined));

/** Whether savings and a year's money left, before this help, are enough for a year of it: asked of their own bill when it begins and each year after. */
export const canPayFor = (s: State, monthLeft: number, monthCost: number) => s.savings + Math.max(0, 12 * monthLeft) >= 12 * monthCost;

/** What their wedding costs: the usual one, or, when that is more than they can pay, a small one at the town hall. Nobody is kept from marrying by its cost. */
export const weddingCost = (run: Run, s: State, monthLeft = moneyOf(run, s, s.i).left): WeddingCost => (canPayFor(s, monthLeft, run.n('wedding.cost') / 12) ? 'wedding.cost' : 'wedding.townHall');
export type WeddingCost = 'wedding.cost' | 'wedding.townHall';

/** Paid help ends when it can no longer be paid for; for two parents, the father's first. The parent then stays without it until the reader chooses again. `began`: for whom it began this year, and was paid for a year. */
export function endUnpaidCare(run: Run, s: State, began: (who: Which) => boolean, say: Say | undefined) {
  for (const who of [...PARENTS].reverse()) {
    if (!s.parents[who]?.needs || s.parents[who].given !== 'paid') continue;
    const { left, help } = moneyOf(run, s, s.i);
    if (canPayFor(s, left + help, help)) return;
    put(s, who, { given: 'none', decided: true, told: true });
    say?.('parentNeedsHelp', true, `${began(who) ? 'After a year of it you' : 'You'} can no longer pay for the daily help for your ${who}, and it ends.`, numbers('act.payCare.cost'), [who]);
  }
}

/** Daily help cannot be given from another country. Returns whom they helped until now. Back home it is settled anew. */
export function stopCaring(s: State): Which[] {
  const until = PARENTS.filter((who) => s.parents[who]?.given === 'you');
  for (const who of until) put(s, who, { given: 'none', decided: false, told: true });
  return until;
}

/**
 * The 100 lives: whether they give the help is settled once for each parent, as often as people do. Someone abroad settles it when back.
 * For a parent who already had none in the reader's own life, it is settled before these lives begin (`oneOf`).
 * They never pay for it by themselves: no number says how often people do.
 */
export function decideCare(run: Run, s: State, i: number) {
  for (const who of PARENTS) {
    const p = s.parents[who];
    if (!p?.needs || p.decided || p.given !== 'none' || s.abroad) continue;
    put(s, who, { decided: true });
    if (!run.ctx.dropped.has('care') && run.d(`${who}Care`, i) < run.n('help.given') / 100) giveCare(run, s, who);
  }
}

/** The daily help ends with the parent who had it: what that gives back, in money and in hours. */
function helpEnds(run: Run, s: State, whose: Which[], before: { money: Money; free: number }, say: Say) {
  const paid = before.money.help - moneyOf(run, s, s.i).help;
  const hours = Math.round(freeHours(run, s, s.i) - before.free);
  if (paid >= 2.5) say('parentNeedsHelp', false, `The daily help you paid for, about ${eur(paid)} a month, ends.`, numbers('act.payCare.cost'), whose);
  if (hours >= 1) say('parentNeedsHelp', false, `You no longer give daily help, and you have about ${hours} more free ${hours === 1 ? 'hour' : 'hours'} a week.`, numbers(careHoursId(s.status === 'working')), whose);
}

/** Someone who lived with their parents stays in the home after both have died: what changes in a month. What ends of their daily help is told by itself. */
function aloneThere(before: Money, now: Money, s: State, say: Say | undefined) {
  const costs = (m: Money) => m.home + m.energy + m.living - m.help;
  const by = costs(now) - costs(before);
  const ends = before.support - now.support;
  const parts = [
    ...(Math.abs(by) < 5 ? [] : [`your costs go ${by > 0 ? 'up' : 'down'} by about ${eur(by)} a month`]),
    ...(ends < 5 ? [] : [`the ${eur(ends)} a month that they paid towards your costs ends`]),
  ];
  const money = parts.length === 0 ? '' : `, ${parts.length === 1 ? 'and ' : ''}${parts.join(', and ')}`;
  say?.('parentsHome', false, `You go on living in the home that was your parents'${money}.`, numbers('cost.withParents', 'cost.ownHome', 'cost.energy', 'cost.adult', ...(s.partner ? (['cost.secondAdult'] as const) : [])));
}

/** A year of the parents: who dies, who starts to need help every day, and what became of that need. */
export function parentsAge(run: Run, s: State, i: number, chosen: readonly ActionId[], say: Say | undefined) {
  if (!s.parents.mother && !s.parents.father) return;
  const next: Parents = {};
  const gone: Which[] = [];
  /** Those who could start to need help this year, and how likely that was. */
  const could: { who: Which; chance: number; trail?: Trail }[] = [];
  const whys: Why[] = [];
  for (const who of PARENTS) {
    const p = s.parents[who];
    if (!p) continue;
    const g = GENDER[who];
    const trail = say && newTrail();
    const dies = parentDyingChance(run, g, p, trail);
    if (run.d(`${who}Death`, i) < dies) {
      gone.push(who);
      if (trail) whys.push(because(trail, dies)!);
      continue;
    }
    next[who] = { ...p, age: p.age + 1 };
    if (!p.needs) {
      const starts = say && newTrail();
      could.push({ who, chance: needStarts(run, g, p.age, starts), trail: starts });
    }
  }
  const starts = could.filter(({ who, chance }) => run.d(`${who}Help`, i) < chance).map(({ who }) => who);
  const { force } = run;
  if (force?.event === 'parentNeedsHelp' && force.i === i) {
    const all = could.reduce((sum, c) => sum + c.chance, 0);
    force.done = all > 0;
    if (starts.length > 0) force.anyway = true;
    // Made to happen: to one of the two, as likely each as it would have been by itself.
    if (all > 0 && starts.length === 0) starts.push(run.d('whichParent', i) * all < could[0].chance ? could[0].who : could[1].who);
    force.who = starts[0];
  }
  const before = s.parents;
  /** The last of them dies, and the reader lives in their home: it is told what living there costs from now on. */
  const alone = say && gone.length > 0 && s.tenure === 'parents' && !next.mother && !next.father;
  const hadHelp = gone.filter((who) => s.parents[who]!.given !== 'none');
  const month = alone || (say && hadHelp.length > 0) ? { money: moneyOf(run, s, s.i), free: freeHours(run, s, s.i) } : undefined;
  s.parents = next;
  for (const who of starts) put(s, who, { needs: true });
  if (run.ordinary) decideCare(run, s, i);

  if (gone.length > 0) {
    const refs = numbers(...gone.flatMap((who): LifeNumberId[] => {
      const age = before[who]!.age;
      return [deathIds(age)[who === 'mother' ? 0 : 1], 'help.dies', ...(run.c.parents?.[who] === 'unknown' ? [who === 'mother' ? 'parents.motherOlder' as const : 'parents.fatherOlder' as const] : [])];
    }));
    // Where both die, each reason says whose it is.
    const named = gone.length < 2 ? whys : whys.map((w, k) => ({ ...w, steps: w.steps.map((x) => ({ ...x, what: `your ${gone[k]} ${x.what}` })) }));
    say?.('parentDied', true, gone.length === 2 ? 'Your mother and your father die in the same year.' : `Your ${gone[0]} dies.`, refs, gone, together(named, 'a mother and a father of these ages, both in one year'));
    if (say && month && hadHelp.length > 0) helpEnds(run, s, hadHelp, month, say);
    if (month && alone && homeWasParents(run, s)) aloneThere(month.money, moneyOf(run, s, s.i), s, say);
  }
  const whyNeeds = (who: Which) => {
    const { trail, chance } = could.find((c) => c.who === who)!;
    return because(trail, chance);
  };
  for (const who of starts) say?.('parentNeedsHelp', true, `Your ${who} needs help every day from now on.`, numbers(helpNowId(next[who]!.age), 'help.dies'), [who], whyNeeds(who));
  if (run.ordinary) return;
  // A year after it began and nothing was chosen: said once.
  for (const who of PARENTS) {
    const p = s.parents[who];
    if (!p || !before[who]?.needs || p.given !== 'none' || p.told || chosen.includes('care') || chosen.includes('payCare')) continue;
    put(s, who, { told: true });
    say?.('parentNeedsHelp', false, `Your ${who} still needs help every day; none is given or paid for in this life, and no figure was found for what follows from that.`, [], [who]);
  }
}
