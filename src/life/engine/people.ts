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
import { CHILD_GROWN, OLDEST, PARENTS, STAGES, STUDY_PAID_UNTIL, childrenAtHome, paidFor, type Grown, type Kid, type Parent, type Parents, type Run, type Say, type State, type Which } from './state';

/* ---------------------------------------------------------------- children */

/** Work or not, for a grown child who does not study. Each child has one luck for life, so nobody goes in and out of work by the year. */
const workOrNot = (run: Run, age: number, luck: number) => (luck < run.n(workId(age)) / 100 ? 'working' : 'out');
const workId = (age: number): LifeNumberId => (age < 25 ? 'grown.work19to24' : 'grown.work25to29');

/**
 * What a child of 19 or over does. Studies last whole years; a child who was already older in 2026 studies when they went on to it at 19
 * and those years are not over.
 */
export function grownUp(run: Run, kid: Kid, i: number, lives: Grown['lives']): Grown {
  const { d, n, ctx } = run;
  const until = CHILD_GROWN + Math.max(1, Math.round(quantile(ctx.numbers['grown.studyYears'], d(`child${kid.n}StudyYears`, i))));
  const luck = d(`child${kid.n}Work`, i);
  const does = d(`child${kid.n}Study`, i) < n('grown.study') / 100 && kid.age < until ? 'student' : workOrNot(run, kid.age, luck);
  const adds = quantile(ctx.numbers['grown.homeCost'], d(`child${kid.n}HomeCost`, i)) / 100;
  return { ...kid, lives, until, luck, adds, does, paid: lives === 'otherParent' && does === 'student', assumed: false };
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

  /** One step in the life of one child, with what it does to the reader's costs. */
  const tell = (kind: Parameters<Say>[0], child: Kid, does: string, refs: LifeNumberId[], change: () => void) => {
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
      ends < 5 ? '' : `the ${eur(ends)} a month that their other parent paid towards their costs ends`,
    ].filter(Boolean);
    const money = parts.length === 0 ? '' : `, ${parts.length === 1 ? 'and ' : ''}${parts.join(', and ')}`;
    say(kind, false, `Your child${all === 1 ? '' : ` of ${child.age}`} ${does}${money}.`, numbers(...refs), [`child${child.n}`]);
  };
  const swap = (g: Grown) => void (s.grown = s.grown.map((x) => (x.n === g.n ? g : x)));
  const costIds = (g: Grown): LifeNumberId[] => (g.lives === 'withYou' ? [COST_IDS[g.does], ...(s.tenure === 'rent' && childrenAtHome(s) === 1 ? (['rent.family'] as const) : [])] : []);

  for (let g of s.grown) {
    const age = g.age - 1;
    const maintained = g.paid || g.ex > 0 ? MAINTENANCE : [];
    if (g.does === 'student' && g.age >= g.until) {
      const next: Grown = { ...g, does: workOrNot(run, g.age, g.luck), ex: 0, paid: false, assumed: false };
      tell(next.does === 'working' ? 'childWorks' : 'childGrown', g, `ends their studies and ${next.does === 'working' ? 'starts work' : 'has no paid work'}`, ['grown.studyYears', workId(g.age), ...maintained, ...costIds(g), ...costIds(next)], () => swap(next));
      g = next;
    } else if (g.does === 'student' && !paidFor(g) && (g.paid || g.ex > 0)) {
      const next: Grown = { ...g, ex: 0, paid: false };
      tell('childStudies', g, `still studies at ${STUDY_PAID_UNTIL}, and maintenance for them ends`, MAINTENANCE, () => swap(next));
      g = next;
    } else if (g.does !== 'student' && workOrNot(run, g.age, g.luck) !== g.does) {
      // The share who have work is another one from 25 on.
      const next: Grown = { ...g, does: g.does === 'out' ? 'working' : 'out', assumed: false };
      tell(next.does === 'working' ? 'childWorks' : 'childGrown', g, next.does === 'working' ? 'finds work' : 'no longer has paid work', [workId(g.age), ...costIds(g), ...costIds(next)], () => swap(next));
      g = next;
    }
    // Whoever lives in the reader's home is where the reader is. A child who studies and has left the other parent's home is still paid for.
    const there = g.lives === 'withYou' ? s.abroad : g.there;
    const goesId = age < 30 ? 'grown.abroad' : abroadId(age);
    const goes = there ? 0 : run.n(goesId) / 100;
    if (run.d(`child${g.n}Abroad`, i) < goes) {
      const next: Grown = { ...g, lives: 'own', there: true, ex: 0 };
      tell('childAbroad', g, 'moves abroad', [goesId, ...costIds(g)], () => swap(next));
    } else if (g.lives === 'own') {
      if (there && run.d(`child${g.n}Back`, i) < run.n('act.abroad.returns') / 100) tell('childAbroad', g, 'moves back to Romania', ['act.abroad.returns'], () => swap({ ...g, there: false }));
    } else {
      // The published rate holds everyone who leaves, those who go abroad too.
      const leaves = Math.max(0, (run.n(leaveId(age)) / 100 - goes) / (1 - goes));
      const next: Grown = { ...g, lives: 'own', there, ex: 0 };
      if (run.d(`child${g.n}Leaves`, i) < leaves) tell('childLeaves', g, 'moves into a home of their own', [leaveId(age), ...costIds(g)], () => swap(next));
    }
  }

  for (const k of young) {
    if (k.age < CHILD_GROWN) continue;
    const withYou = s.kids.includes(k);
    const next = grownUp(run, k, i, withYou ? 'withYou' : 'otherParent');
    if (next.does !== 'student') next.ex = 0;
    const [kind, does, id] = (
      { student: ['childStudies', 'goes on to study', 'grown.study'], working: ['childWorks', 'starts work', workId(k.age)], out: ['childGrown', 'neither studies nor has paid work', workId(k.age)] } as const
    )[next.does];
    const old: LifeNumberId[] = [...(withYou ? (['cost.child'] as const) : []), ...(!withYou || k.ex > 0 ? MAINTENANCE : [])];
    tell(kind, k, does, [id, ...old, ...costIds(next)], () => {
      s.kids = s.kids.filter((x) => x !== k);
      s.away = s.away.filter((x) => x !== k);
      s.grown = [...s.grown, next];
    });
  }
}

/* ---------------------------------------------------------------- parents */

const GENDER = { mother: 'woman', father: 'man' } as const;
const put = (s: State, who: Which, change: Partial<Parent>) => void (s.parents = { ...s.parents, [who]: { ...s.parents[who]!, ...change } });

/** Doing something again renews its gain instead of adding to it. */
export const renew = (now: number, gain: number) => (Math.abs(gain) > Math.abs(now) ? gain : now);

/** The reader gives the help themselves from now on, for as long as this parent lives and they live here. */
export function giveCare(run: Run, s: State, who: Which) {
  put(s, who, { given: 'you' });
  // Helping both parents takes twice the hours; the closeness counts once.
  s.gain = { ...s.gain, care: renew(s.gain.care, run.own('act.care.family')) };
}

/** From now on the family pays for it. */
export const payForCare = (s: State, who: Which) => put(s, who, { given: 'paid' });

/** Daily help cannot be given from another country. Returns whom they helped until now. Back home it is settled anew. */
export function stopCaring(s: State): Which[] {
  const until = PARENTS.filter((who) => s.parents[who]?.given === 'you');
  for (const who of until) put(s, who, { given: 'none', decided: false, told: true });
  return until;
}

/** The 100 lives: whether they give the help is settled once for each parent, as often as people do. Someone abroad settles it when back. */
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
    say?.('parentNeedsHelp', false, `You have not chosen to give or pay for the daily help your ${who} needs, and no figure was found for what follows from that.`, [], [who]);
  }
}
