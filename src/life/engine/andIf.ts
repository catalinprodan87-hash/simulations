/*
 * "And if?": what follows from one chance event in one year, over the lives in which it could happen and would not have by itself. Nothing but the draw of that event
 * in that year is changed (`luckFor`, and `parentsAge` for the parents); all other luck stays.
 */
import { FIRST_YEAR, LAST_YEAR, YEARS, type Year } from '../../data/years';
import { beforeYear } from '../choices';
import { score } from '../meters';
import type { LifeNumberId } from '../numbers';
import { MATTERS, type AndIf, type Choices, type IfResult, type Life, type LifeContext, type LifeView, type Matter, type Person, type PersonId } from '../types';
import { numbers } from '../words';
import { ahead, compare, forceOf, tallied, wealthOf, withoutAction } from './index';
import { retireAge, type Force } from './state';
import { stateAt } from './run';
import { viewOf } from './view';

const RESULT_LIVES = 100;
const ENDED = 'the life has ended by then';
/** A smaller difference in what they own is not counted, in euros. */
const LITTLE_OWNED = 1000;

/**
 * Why it cannot be asked for this life, or null. For the coming year that is exact; for a later one only what is certain in every life
 * counts, and the lives in which it could not happen, or happens anyway, are left out of the result.
 */
export function whyNotIf(life: Life, ctx: LifeContext, choices: Choices, now: Year, { event, year }: AndIf): string | null {
  if (now >= LAST_YEAR) return `${LAST_YEAR} is the last year of this life.`;
  if (year <= now || year > LAST_YEAR || !Number.isInteger(year)) return now + 1 === LAST_YEAR ? `The only year left is ${LAST_YEAR}.` : `Choose a year from ${now + 1} to ${LAST_YEAR}.`;
  const { run, state: s } = stateAt(life, ctx, choices, now);
  const next = year === now + 1;
  switch (event) {
    case 'loseJob': {
      if (s.status === 'retired' || s.stopped || (next && s.status !== 'working')) return 'You have no job to lose.';
      const before = year - 1 - FIRST_YEAR;
      // Someone who still studies at that age starts no working life any more.
      return s.age + before - s.i >= retireAge(run, run.c.gender, before) ? 'You are past retirement age then, with no job to lose.' : null;
    }
    case 'partnerLosesJob':
      if (!next) return null;
      if (!s.partner) return 'You have no partner.';
      return s.partnerRetired || s.partnerStopped || s.partnerOut || s.partnerPay <= 0 ? 'Your partner has no job to lose.' : null;
    case 'ill':
      return s.ill ? 'You already have a long-lasting illness.' : null;
    case 'partnerIll':
      if (!next) return null;
      return !s.partner ? 'You have no partner.' : s.partnerIll ? 'Your partner already has a long-lasting illness.' : null;
    case 'parentNeedsHelp': {
      if (!run.c.parents) return 'You did not say whether your parents are living.';
      const { mother, father } = s.parents;
      if (!mother && !father) return 'You have no living parent in this life.';
      if ((mother && !mother.needs) || (father && !father.needs)) return null;
      return mother && father ? 'Both your parents already need help every day.' : `Your ${mother ? 'mother' : 'father'} already needs help every day.`;
    }
    case 'separate':
    case 'partnerDies':
      return next && !s.partner ? 'You have no partner.' : null;
    case 'meetPartner':
      return next && s.partner ? 'You already have a partner.' : null;
  }
}

/** One of the lives that count: from the year asked on, with it and without it. */
type Two = { before: LifeView; at: LifeView; with: LifeView[]; without: LifeView[]; force: Force };

export function andIf(life: Life, ctx: LifeContext, choices: Choices, now: Year, q: AndIf): IfResult {
  const { matters } = life.character;
  const { from, without } = withoutAction(life, ctx, beforeYear(choices, now), now);
  const today = viewOf(from.run, from.state);
  /** The index of the year asked in the lists of views, which begin in the year after `now`. */
  const at = q.year - now - 1;
  const lives: Two[] = [];
  const left = new Map<string, number>();
  const out = (why: string) => void left.set(why, (left.get(why) ?? 0) + 1);
  const impossible = whyNotIf(life, ctx, choices, now, q) !== null;
  for (let k = 0; k < RESULT_LIVES && !impossible; k++) {
    const a = without[k];
    // The two are the same up to the year before, so a life that ends by then needs no second run.
    if (a.length < at) {
      out(ENDED);
      continue;
    }
    const force = forceOf(q);
    const b = ahead(from, k, undefined, force);
    const before = at === 0 ? today : a[at - 1];
    if (!force.done) out(b.length <= at && a.length <= at ? ENDED : whyNotThen(q, before));
    else if (b.length <= at || a.length <= at) out(ENDED);
    // With it and without it are the same life: there is nothing to compare. Its other luck does not depend on this draw, so leaving it out
    // favours neither side.
    else if (force.anyway) out('it happens that year anyway');
    else lives.push({ before, at: b[at], with: b.slice(at), without: a.slice(at), force });
  }

  const { tally, byMatter, wealth } = tallied(lives.map((l) => compare(ctx, l.without, l.with, matters)), matters);
  return {
    lives: lives.length,
    left: [...left].map(([reason, count]) => ({ reason, count })).sort((x, y) => y.count - x.count),
    middle: Object.fromEntries(MATTERS.map((m) => [m, middleOf(m, lives, q.year)])),
    tally,
    byMatter,
    wealth,
    owned: ownedOf(lives),
    after: lives.length > 0 ? afterOf(q, lives, life.character.ill !== undefined) : [],
  };
}

const partnerIn = (v: LifeView) => v.people.find((p) => p.role === 'partner');

const last = (views: LifeView[]) => (views.at(-1)?.year === LAST_YEAR ? views.at(-1) : undefined);
/** The lives that reach 2040 with it and without it. */
const reaching = (lives: Two[]) => lives.filter((l) => last(l.with) && last(l.without));
export const ownsHome = (v: LifeView) => v.home.tenure === 'own' || v.home.tenure === 'loan';

function ownedOf(lives: Two[]): IfResult['owned'] {
  const both = reaching(lives);
  const gains = both.map((l) => wealthOf(last(l.with)!) - wealthOf(last(l.without)!));
  /** A home of theirs goes in the year in which the partner does: only a separation sells it. */
  const parts = ({ before }: Two, views: LifeView[]) => views.some((v, k) => {
    const was = k === 0 ? before : views[k - 1];
    return partnerIn(was) !== undefined && !partnerIn(v) && ownsHome(was) && !ownsHome(v);
  });
  return {
    lives: both.length,
    more: gains.filter((g) => g >= LITTLE_OWNED).length,
    less: gains.filter((g) => g <= -LITTLE_OWNED).length,
    parted: both.filter((l) => parts(l, l.without) && !parts(l, l.with)).length,
  };
}

/** Why it had no place in one life, from the year before it: the end of a sentence about how many lives. */
function whyNotThen({ event }: AndIf, before: LifeView): string {
  const partner = partnerIn(before);
  const none = 'you have no partner then';
  switch (event) {
    case 'loseJob':
      return before.work.status === 'working' ? 'you leave your job that year yourself' : 'you have no job then';
    case 'partnerLosesJob':
      return !partner ? none : partner.does !== 'working' ? 'your partner has no job then' : 'your partner leaves their job that year';
    case 'ill':
      return 'you are already ill then';
    case 'partnerIll':
      return !partner ? none : partner.ill ? 'your partner is already ill then' : 'your partner dies or you separate that year';
    case 'parentNeedsHelp':
      return before.people.some((p) => p.role === 'mother' || p.role === 'father') ? 'no living parent could start to need it that year' : 'no parent of yours lives then';
    case 'separate':
      return !partner ? none : 'your partner dies that year';
    case 'partnerDies':
      return none;
    case 'meetPartner':
      return 'you already have a partner then';
  }
}

/** The middle value of each year, of the lives that still go on in both, wherever the matter means something in both. */
function middleOf(m: Matter, lives: Two[], year: Year): NonNullable<IfResult['middle'][Matter]> {
  return YEARS.filter((y) => y >= year).map((y) => {
    const both = lives.flatMap((l) => {
      const [b, a] = [l.with[y - year], l.without[y - year]];
      if (!a || !b) return [];
      const [vb, va] = [score(m, b), score(m, a)];
      return vb === null || va === null ? [] : [[vb, va] as const];
    });
    return { year: y, with: median(both.map(([b]) => b)), without: median(both.map(([, a]) => a)) };
  });
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const half = v.length / 2;
  return Number.isInteger(half) ? (v[half - 1] + v[half]) / 2 : v[Math.floor(half)];
}

/* ---------------------------------------------------------------- what followed */

/** Only what the model itself follows. `without`: the same count in the same lives without it, where that can be asked. */
function afterOf({ event, year }: AndIf, lives: Two[], healthKnown: boolean): IfResult['after'] {
  const facts: IfResult['after'] = [];
  const fact = (text: string, ids: LifeNumberId[], holds: (l: Two) => boolean, also?: (l: Two) => boolean) =>
    void facts.push({ text, count: lives.filter(holds).length, ...(also ? { without: lives.filter(also).length } : {}), refs: numbers(...ids) });
  /** How things stand in 2040, in the lives that reach it in both: a life that has ended says nothing about it. */
  const end = reaching(lives);
  const atEnd = (text: string, ids: LifeNumberId[], holds: (l: Two) => boolean, also?: (l: Two) => boolean) => {
    if (end.length > 0) facts.push({ text, count: end.filter(holds).length, of: end.length, ...(also ? { without: end.filter(also).length } : {}), refs: numbers(...ids) });
  };
  const nextYear = year + 1;
  const partnerIs = (v: LifeView | undefined, does: Person['does']) => v !== undefined && partnerIn(v)?.does === does;
  const partnerAtEnd = (views: LifeView[]) => last(views)!.household.partner;
  const partnerFact = () => atEnd(`You live with a partner in ${LAST_YEAR}.`, ['ordinary.partnerUnder40', 'ordinary.partnerOver40', 'ordinary.partnerOver60'], (l) => partnerAtEnd(l.with), (l) => partnerAtEnd(l.without));
  switch (event) {
    case 'loseJob':
    case 'partnerLosesJob': {
      const works = (v: LifeView | undefined) => (event === 'loseJob' ? v?.work.status === 'working' : partnerIs(v, 'working'));
      const [who, they] = event === 'loseJob' ? ['You', 'you'] : ['Your partner', 'they'];
      const verb = (you: string, partner: string) => `${who} ${event === 'loseJob' ? you : partner}`;
      const retired = (v: LifeView | undefined) => (event === 'loseJob' ? v?.work.status === 'retired' : partnerIs(v, 'retired'));
      /** Work means nothing to whoever has retired by then: their number is said beside it, and nothing at all when everyone has. */
      const work = (k: 0 | 1, text: string, ids: LifeNumberId[], also?: (l: Two) => boolean) => {
        const over = lives.filter((l) => retired(l.with[k])).length;
        if (over === lives.filter((l) => l.with[k]).length) return;
        fact(`${text}${over > 0 ? `; in ${over} other ${over === 1 ? 'life' : 'lives'} ${they} have retired by then` : ''}.`, ids, (l) => works(l.with[k]), also);
      };
      work(0, `${verb('find', 'finds')} other work within the same year`, ['jobFind.year']);
      if (nextYear <= LAST_YEAR) work(1, `${verb('have', 'has')} work at the start of ${nextYear}`, ['jobFind.year', 'jobFind.later'], (l) => works(l.without[1]));
      break;
    }
    case 'ill': {
      const worked = lives.some((l) => l.before.work.status === 'working');
      if (worked) fact('You stop working because of the illness.', ['illness.stopWork'], (l) => l.before.work.status === 'working' && l.at.work.status === 'out' && l.at.work.chance === 0);
      // Without an answer about their health the risk of dying holds ill and well together, and falling ill does not move it.
      if (healthKnown && year < LAST_YEAR) fact(`The life ends before ${LAST_YEAR}.`, ['death.illUnder65', 'death.ill65plus'], (l) => !last(l.with), (l) => !last(l.without));
      break;
    }
    case 'partnerIll':
      if (lives.some((l) => partnerIs(l.before, 'working'))) fact('Your partner stops working because of the illness.', ['illness.stopWork'], (l) => partnerIs(l.before, 'working') && partnerIs(l.at, 'out') && !partnerIs(l.without[0], 'out'));
      break;
    case 'parentNeedsHelp': {
      // The list of people ends with the reader's own life: what becomes of a parent after it is not known.
      const lived = (views: LifeView[], id: PersonId | undefined) => views.at(-1)!.people.some((p) => p.id === id);
      fact('You give the help yourself.', ['help.given'], (l) => l.at.people.find((p) => p.id === l.force.who)?.needsHelp === 'you');
      if (lives.some((l) => l.before.work.status === 'working')) fact('You stop working because of the care.', ['help.given', 'act.care.stopsWork'], (l) => l.before.work.status === 'working' && l.at.work.status === 'out' && l.without[0].work.status === 'working');
      if (year < LAST_YEAR) fact(`The parent who needs the help dies before ${LAST_YEAR}, while the life goes on.`, ['help.dies'], (l) => !lived(l.with, l.force.who), (l) => !lived(l.without, l.force.who));
      // Whoever lives with their parents pays for the whole home once none of them lives: that moves the money more than the help does.
      const alone = (views: LifeView[]) => last(views)!.home.wasParents === true;
      if (year < LAST_YEAR && lives.some((l) => l.before.home.tenure === 'parents')) atEnd(`In ${LAST_YEAR} no parent of yours lives, and you pay all the costs of the home that was theirs.`, ['help.dies', 'cost.withParents', 'cost.ownHome'], (l) => alone(l.with), (l) => alone(l.without));
      break;
    }
    case 'separate': {
      const young = (v: LifeView, lives: Person['lives']) => v.people.filter((p) => p.role === 'child' && p.age < 19 && p.lives === lives).map((p) => p.id);
      const moved = (l: Two) => young(l.at, 'otherParent').some((id) => young(l.before, 'withYou').includes(id));
      if (lives.some((l) => young(l.before, 'withYou').length > 0)) fact('Children who lived with you live mostly with their other parent.', ['separation.childrenStayWoman'], moved);
      if (lives.some((l) => ownsHome(l.before))) fact('Your flat is sold to share what you own.', ['home.sellFees'], (l) => ownsHome(l.before) && !ownsHome(l.at));
      if (year < LAST_YEAR) partnerFact();
      break;
    }
    case 'partnerDies':
      if (year < LAST_YEAR) partnerFact();
      break;
    case 'meetPartner': {
      fact('Your partner has paid work when you move in together.', ['ordinary.partnerWorks'], (l) => partnerIs(l.at, 'working'));
      const same = (l: Two) => partnerIn(last(l.with)!)?.id === partnerIn(l.at)?.id;
      if (year < LAST_YEAR) atEnd(`You still live together in ${LAST_YEAR}.`, ['separation.under40', 'separation.over40'], same);
      break;
    }
  }
  return facts;
}
