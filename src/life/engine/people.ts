/*
 * The people close to the reader who have lives of their own: the children from their first years to a home of their own, and the
 * parents, who may come to need daily help. (The partner's year is in step.ts, beside the reader's.)
 */
import type { ActionId, LifeNumberId } from '../numbers';
import type { PersonId } from '../types';
import { quantile } from '../luck';
import { eur, numbers } from '../words';
import { abroadId, deathIds, helpNowId, needChance, parentRisks } from './chances';
import { moneyOf } from './money';
import { CHILD_GROWN, OLDEST, PARENTS, STAGES, STUDY_PAID_UNTIL, billShown, childrenAtHome, ownAbroad, paidFor, studiesAway, toHelp, type Grown, type Kid, type Parent, type Parents, type Run, type Say, type State, type Which } from './state';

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
const workOrNot = (run: Run, age: number, studied: boolean, luck: number) => (luck < run.n(workId(age, studied)) / 100 ? 'working' : 'out');
const workId = (age: number, studied: boolean): LifeNumberId => (age < 25 && !studied ? 'grown.work19to24' : 'grown.work25to29');

/**
 * What a child of 19 or over does. Studies last whole years; a child who was already older in 2026 studies when they went on to it at 19
 * and those years are not over.
 */
export function grownUp(run: Run, kid: Kid, i: number, lives: Grown['lives']): Grown {
  const { d, n, ctx } = run;
  const until = CHILD_GROWN + Math.max(1, Math.round(quantile(ctx.numbers['grown.studyYears'], d(luckKey(kid.n, 'StudyYears'), i))));
  const luck = d(luckKey(kid.n, 'Work'), i);
  const goes = d(luckKey(kid.n, 'Study'), i) < n('grown.study') / 100;
  const studied = goes && kid.age >= until;
  const does = goes && !studied ? 'student' : workOrNot(run, kid.age, studied, luck);
  const paid = does === 'student';
  const adds = quantile(ctx.numbers['grown.homeCost'], d(luckKey(kid.n, 'HomeCost'), i)) / 100;
  return { ...kid, ex: paid ? kid.ex : 0, owed: paid && kid.owed, lives, until, studied, luck, adds, does, other: lives === 'otherParent', assumed: false };
}

const COST_IDS = { student: 'grown.studyCost', working: 'grown.homeCost', out: 'cost.secondAdult' } as const;
const MAINTENANCE: LifeNumberId[] = ['separation.oneChild', 'separation.twoChildren', 'separation.threeChildren'];

const leaveId = (age: number): LifeNumberId => (age < 25 ? 'grown.leave19to24' : age < 30 ? 'grown.leave25to29' : 'grown.leave30plus');

const HOW_MANY = ['', 'One', 'Two', 'Three', 'Four', 'Five'];

/** Every child gets a year older. Children who live with the other parent have the same steps in their lives as those at home. */
export function growUp(run: Run, s: State, i: number, say: Say | undefined) {
  if (s.kids.length + s.away.length + s.grown.length === 0) return;
  const older = <T extends Kid>(k: T): T => ({ ...k, age: k.age + 1 });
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
      say('schoolStage', false, `${whose} the age of ${name}.`, [], now.map((k): PersonId => `child${k.n}`));
    }
  }

  /** One step in the life of one child, with what it does to the reader's costs. `ending`: said only where no amount says it. */
  const tell = (kind: Parameters<Say>[0], child: Kid, does: string, refs: () => LifeNumberId[], change: () => void, ending = '') => {
    if (!say) return change();
    const month = () => {
      const m = moneyOf(run, s, s.i);
      return { costs: m.home + m.energy + m.living, maintenance: m.maintenance };
    };
    const before = month();
    change();
    const now = month();
    const by = now.costs - before.costs;
    const ends = before.maintenance - now.maintenance;
    const parts = [
      Math.abs(by) < 5 ? '' : `your costs go ${by > 0 ? 'up' : 'down'} by about ${eur(by)} a month`,
      ends >= 5 ? `the ${eur(ends)} a month that their other parent paid towards their costs ends` : ends <= -5 ? `their other parent pays about ${eur(ends)} a month towards their costs` : '',
    ].filter(Boolean);
    const money = parts.length === 0 ? '' : `, ${parts.length === 1 ? 'and ' : ''}${parts.join(', and ')}`;
    say(kind, false, `Your child${all === 1 ? '' : ` of ${child.age}`} ${does}${ends < 5 ? ending : ''}${money}.`, numbers(...refs()), [`child${child.n}`]);
  };
  const swap = (g: Grown) => void (s.grown = s.grown.map((x) => (x.n === g.n ? g : x)));
  const costIds = (g: Grown): LifeNumberId[] => (studiesAway(g) ? ['grown.studyCostAway'] : g.lives === 'withYou' ? [COST_IDS[g.does], ...(s.tenure === 'rent' && childrenAtHome(s) === 1 ? (['rent.family'] as const) : [])] : []);

  for (let g of s.grown) {
    const age = g.age - 1;
    const maintained = (g.owed || g.ex > 0) && !ownAbroad(g) ? MAINTENANCE : [];
    if (g.does === 'student' && g.age >= g.until) {
      const next: Grown = { ...g, does: workOrNot(run, g.age, true, g.luck), studied: true, ex: 0, owed: false, assumed: false };
      tell(next.does === 'working' ? 'childWorks' : 'childGrown', g, `ends their studies and ${next.does === 'working' ? 'starts work' : 'has no paid work'}`, () => ['grown.studyYears', workId(g.age, true), ...maintained, ...costIds(g), ...costIds(next)], () => swap(next));
      g = next;
    } else if (g.does === 'student' && !paidFor(g) && (g.owed || g.ex > 0)) {
      const next: Grown = { ...g, ex: 0, owed: false };
      if (ownAbroad(g)) swap(next);
      else tell('childStudies', g, all === 1 ? `still studies at ${STUDY_PAID_UNTIL}` : 'still studies', () => MAINTENANCE, () => swap(next), ', and maintenance for them ends');
      g = next;
    } else if (g.does !== 'student' && workOrNot(run, g.age, g.studied, g.luck) !== g.does) {
      // The share who have work is another one from 25 on.
      const next: Grown = { ...g, does: g.does === 'out' ? 'working' : 'out', assumed: false };
      tell(next.does === 'working' ? 'childWorks' : 'childGrown', g, next.does === 'working' ? 'finds work' : 'no longer has paid work', () => [workId(g.age, g.studied), ...costIds(g), ...costIds(next)], () => swap(next));
      g = next;
    }
    // Whoever lives in the reader's home is where the reader is. A child who studies goes on costing, and maintenance for them goes on, in
    // any home in Romania until their studies end; while they live abroad on their own no money goes either way (see `ownAbroad`).
    const there = g.lives === 'withYou' ? s.abroad : g.there;
    const goesId = age < 30 ? 'grown.abroad' : abroadId(age);
    const goes = there ? 0 : run.n(goesId) / 100;
    if (run.d(luckKey(g.n, 'Abroad'), i) < goes) {
      const next: Grown = { ...g, lives: 'own', there: true };
      tell('childAbroad', g, 'moves abroad', () => [goesId, ...maintained, ...costIds(g)], () => swap(next));
    } else if (g.lives === 'own') {
      if (there && run.d(luckKey(g.n, 'Back'), i) < run.n('act.abroad.returns') / 100) tell('childAbroad', g, 'moves back to Romania', () => ['act.abroad.returns', ...(g.owed || g.ex > 0 ? MAINTENANCE : []), ...costIds({ ...g, there: false })], () => swap({ ...g, there: false }));
    } else {
      // The published rate holds everyone who leaves, those who go abroad too.
      const leaves = Math.max(0, (run.n(leaveId(age)) / 100 - goes) / (1 - goes));
      const next: Grown = { ...g, lives: 'own', there };
      if (run.d(luckKey(g.n, 'Leaves'), i) < leaves) tell('childLeaves', g, 'moves into a home of their own', () => [leaveId(age), ...costIds(g), ...costIds(next)], () => swap(next));
    }
  }

  for (const k of young) {
    if (k.age < CHILD_GROWN) continue;
    const withYou = s.kids.includes(k);
    const next = grownUp(run, k, i, withYou ? 'withYou' : 'otherParent');
    const [kind, does, id] = (
      { student: ['childStudies', 'goes on to study', 'grown.study'], working: ['childWorks', 'starts work', workId(k.age, false)], out: ['childGrown', 'neither studies nor has paid work', workId(k.age, false)] } as const
    )[next.does];
    const old: LifeNumberId[] = [...(withYou ? (['cost.child'] as const) : []), ...(k.owed || k.ex > 0 ? MAINTENANCE : [])];
    tell(kind, k, does, () => [id, ...old, ...costIds(next)], () => {
      s.kids = s.kids.filter((x) => x !== k);
      s.away = s.away.filter((x) => x !== k);
      s.grown = [...s.grown, next];
    });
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
  Object.assign(s, { status: 'out', leftForCare: true, newJob: false, fourDay: false, remote: false, extraHours: 0, monthsOut: 0, search: 'new', benefit: 0 });
  return true;
}

/** From now on the family pays for it. */
export const payForCare = (s: State, who: Which) => put(s, who, { given: 'paid' });

/** Whom helping, or paying for help, would be for now. */
export const whomToHelp = (run: Run, s: State, id: 'care' | 'payCare'): Which | undefined =>
  toHelp(id, (who) => (s.parents[who]?.needs ? { given: s.parents[who].given, billShown: billShown(run, who) } : undefined));

/** Whether savings and a year's money left, before this help, are enough for a year of it: asked of their own bill when it begins and each year after. */
export const canPayFor = (s: State, monthLeft: number, monthCost: number) => s.savings + Math.max(0, 12 * monthLeft) >= 12 * monthCost;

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

/** A year of the parents: who dies, who starts to need help every day, and what became of that need. */
export function parentsAge(run: Run, s: State, i: number, choice: ActionId | undefined, say: Say | undefined) {
  if (!s.parents.mother && !s.parents.father) return;
  const next: Parents = {};
  const gone: Which[] = [];
  /** Those who could start to need help this year, and how likely that was. */
  const could: { who: Which; chance: number }[] = [];
  for (const who of PARENTS) {
    const p = s.parents[who];
    if (!p) continue;
    const g = GENDER[who];
    const risks = parentRisks(run, g, p.age);
    if (run.d(`${who}Death`, i) < (p.needs ? risks.needs : risks.others) || p.age + 1 >= OLDEST) {
      gone.push(who);
      continue;
    }
    next[who] = { ...p, age: p.age + 1 };
    if (!p.needs) could.push({ who, chance: needChance(run, g, p.age) });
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
  s.parents = next;
  for (const who of starts) put(s, who, { needs: true });
  if (run.ordinary) decideCare(run, s, i);

  if (gone.length > 0) {
    const refs = numbers(...gone.flatMap((who): LifeNumberId[] => {
      const age = before[who]!.age;
      return [deathIds(age)[who === 'mother' ? 0 : 1], 'help.dies', ...(run.c.parents?.[who] === 'unknown' ? [who === 'mother' ? 'parents.motherOlder' as const : 'parents.fatherOlder' as const] : [])];
    }));
    say?.('parentDied', true, gone.length === 2 ? 'Your mother and your father die in the same year.' : `Your ${gone[0]} dies.`, refs, gone);
  }
  for (const who of starts) say?.('parentNeedsHelp', true, `Your ${who} needs help every day from now on.`, numbers(helpNowId(next[who]!.age), 'help.dies'), [who]);
  if (run.ordinary) return;
  // A year after it began and nothing was chosen: said once.
  for (const who of PARENTS) {
    const p = s.parents[who];
    if (!p || !before[who]?.needs || p.given !== 'none' || p.told || choice === 'care' || choice === 'payCare') continue;
    put(s, who, { told: true });
    say?.('parentNeedsHelp', false, `Your ${who} still needs help every day; none is given or paid for in this life, and no figure was found for what follows from that.`, [], [who]);
  }
}
