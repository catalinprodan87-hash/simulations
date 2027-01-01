/*
 * The changes of one year, judged one after another in the order in which they were chosen: each with the money, the hours and the home
 * that the earlier ones leave. Only what is certain of an earlier change counts for the next one: what it costs, the hours it takes and
 * the home it brings. Whether a search for work or a request to the employer succeeds is not known yet, so nothing is built on it.
 * What was answered to the questions of the year is set aside before all of them, in the same way.
 */
import { isMove, type ActionId } from '../numbers';
import { act, arriveAbroad, comeBack, costOf, dealFor, hoursOf, titleOf, whyNot, type Deal, type No } from './act';
import { answerTo, leaves, takeAnswers } from './memory';
import { freeHours, moneyOf, usedFree } from './money';
import { payForCare, whomToHelp } from './people';
import type { OnceKey, Run, State, Which } from './state';

/** `no`: why it is not possible. `deal`: the home that is bought or sold, worked out as they saw it. */
export type Judged = { id: ActionId; no: No | null; deal?: Deal };

type Earlier = { id: ActionId; /** "buy a flat": what a later reason calls it. */ title: string; /** The parent a change for a parent is for. */ who?: Which };
/** The year after the changes chosen so far. Nothing has happened yet: it is a state to ask questions of. */
export type Before = { run: Run; s: State; done: readonly Earlier[] };

const forParent = (id: ActionId): id is 'care' | 'payCare' => id === 'care' || id === 'payCare';

/** Asking shows nothing of this life: what has not shown itself yet counts with the value in the middle. */
function unseen(run: Run): Run {
  const middle: Run['own'] = (id) => run.seen.get(id) ?? run.ctx.numbers[id]?.mid ?? 0;
  return { ...run, own: middle, hidden: middle, once: (key: OnceKey) => run.seen.get(key) ?? 0.5, ...(run.soon ? { soon: unseen(run.soon) } : {}) };
}

/** The year once the answers given to its questions are set aside: their hours, their money, a wedding. */
function afterAnswers(run: Run, s: State): Before {
  if (!s.asks.some((a) => answerTo(s, a.key))) return { run, s, done: [] };
  const now: State = { ...s, oneOff: 0 };
  // The wedding is the one that the question showed, whatever the other answer costs.
  const deal = dealFor(run, s, 'marry');
  takeAnswers(run, now);
  const asked = unseen(run);
  if (answerTo(s, 'wedding') === 'marry' && !leaves(s)) act(asked, now, 'marry', undefined, deal);
  return { run: asked, s: { ...now, savings: s.savings - now.oneOff, oneOff: s.oneOff }, done: [] };
}

/** The year once this possible change is chosen too. */
function andThen({ run: asked, s: before, done }: Before, id: ActionId, deal: Deal | undefined): Before {
  const run = done.length === 0 ? unseen(asked) : asked;
  const title = lower(titleOf(id, run, before));
  const who = forParent(id) ? whomToHelp(run, before, id) : undefined;
  const s: State = { ...before, oneOff: 0 };
  switch (id) {
    case 'buy': case 'sell': case 'smaller': case 'moveOut': case 'insulate': case 'check': case 'marry':
      act(run, s, id, undefined, deal);
      break;
    case 'abroad':
      arriveAbroad(run, s);
      break;
    case 'back':
      comeBack(run, s);
      break;
    case 'care':
      s.parents = { ...s.parents, [who!]: { ...s.parents[who!]!, given: 'you' } };
      break;
    case 'payCare':
      payForCare(s, who!);
      break;
    default:
      if (isMove(id)) act(run, s, id, undefined, deal);
      else {
        s.oneOff = costOf(run, id);
        // Also what is a use of free time and not less of it: the same hours cannot be used twice.
        s.onceHours += hoursOf(run, id);
      }
  }
  // Set aside for the earlier change, before anything is judged or bought after it.
  return { run, s: { ...s, savings: s.savings - s.oneOff, oneOff: before.oneOff }, done: [...done, { id, title, ...(who ? { who } : {}) }] };
}

/* ---------------------------------------------------------------- what does not go together */

const HOME: readonly ActionId[] = ['buy', 'sell', 'smaller', 'moveOut'];
const isHome = (id: ActionId) => isMove(id) || HOME.includes(id);
const isAway = (id: ActionId) => id === 'abroad' || id === 'back';
const isJob = (id: ActionId) => id === 'switch' || id === 'raise';
const ofTheJob = (id: ActionId) => id === 'fourday' || id === 'remote';
const staysBehind = (id: ActionId) => isJob(id) || ofTheJob(id) || id === 'side' || id === 'club';

/** Why two changes do not go into one year, whatever the money and the hours; null when they do. `first` was chosen before `then`. */
function clash(first: ActionId, then: ActionId): string | null {
  /** One of the two is this, and the other one that. */
  const pair = (a: (id: ActionId) => boolean, b: (id: ActionId) => boolean) => (a(first) && b(then)) || (b(first) && a(then));
  const is = (id: ActionId) => (x: ActionId) => x === id;
  if (isHome(first) && isHome(then)) return 'There is room for one change of home in a year.';
  if (isAway(first) && isAway(then)) return 'There is room for one of the two in a year.';
  // Sold here first, and rented there: that order goes together.
  if (first === 'abroad' && then === 'sell') return 'A flat can be sold in the same year only when that is chosen before the move.';
  if (pair(isAway, isHome) && !(first === 'sell' && then === 'abroad')) return 'There is room for one move in a year.';
  if (isJob(first) && isJob(then)) return 'There is room for one new job in a year.';
  if (pair(isJob, ofTheJob)) return 'A new job starts with five days a week on site.';
  if (pair(isAway, staysBehind)) return 'Work, a business and a club stay behind when you move to another country.';
  if (pair(is('abroad'), is('care'))) return 'You cannot give daily help from another country.';
  if (pair(is('separate'), is('marry'))) return 'The two do not go together.';
  if (pair(is('separate'), is('child'))) return 'In this model a child needs a partner.';
  if (pair(is('separate'), isAway)) return 'In this model the whole household moves together.';
  if (pair(is('separate'), isHome)) return 'A separation settles the home too, so the two do not go into one year.';
  return null;
}

/* ---------------------------------------------------------------- judging */

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const named = (earlier: readonly Earlier[], reason: string) => {
  const titles = earlier.map((e) => e.title);
  return `In the same year you chose to ${titles.length < 2 ? titles[0] : `${titles.slice(0, -1).join(', to ')} and to ${titles[titles.length - 1]}`}. ${reason}`;
};

/** Why `id` is not possible in the year that begins with `s`, whatever else is chosen for it. `first`: that year after the answers. A reason that comes from an answer says so. */
function whyNotAtAll(s: State, first: Before, id: ActionId): No | null {
  const no = whyNot(first.run, first.s, id);
  if (first.s === s) return no;
  const before = whyNot(first.run, s, id);
  if (before) return before;
  const against = leaves(s) ? clash('separate', id) : null;
  if (against) return { text: `You answered this year that you two separate. ${against}`, refs: [] };
  return no && { ...no, text: `After what you answered this year, ${lower(no.text)}` };
}

/** Why `id` is not possible after the changes of `before`. A reason that comes from one of those names it. */
function whyNotNext(s: State, first: Before, before: Before, id: ActionId): No | null {
  const { done } = before;
  if (done.length === 0 || (leaves(s) && clash('separate', id))) return whyNotAtAll(s, first, id);
  const no = whyNot(before.run, before.s, id);
  if (done.some((e) => e.id === id)) return { text: 'You chose this for this year already.', refs: [] };
  if (no && whyNot(unseen(first.run), first.s, id)?.text === no.text) return whyNotAtAll(s, first, id);
  const against = done.find((e) => clash(e.id, id));
  if (against) return { text: named([against], clash(against.id, id)!), refs: [] };
  if (!no) {
    const who = forParent(id) ? whomToHelp(before.run, before.s, id) : undefined;
    const other = who && done.find((e) => e.who === who);
    return other ? { text: named([other], `There is room for one way of helping your ${who} in a year.`), refs: [] } : null;
  }
  // The ones without which it would be possible, or not possible for another reason.
  const because = done.filter((e) => {
    const less = without(first, done, e);
    return whyNot(less.run, less.s, id)?.text !== no.text;
  });
  return { ...no, text: named(because.length > 0 ? because : done, `After that, ${lower(no.text)}`) };
}

/** The same year without one of the changes, and without those that need it. */
function without(first: Before, done: readonly Earlier[], left: Earlier): Before {
  return done.reduce<Before>((now, { id }) => (id === left.id || whyNot(now.run, now.s, id) ? now : andThen(now, id, dealFor(now.run, now.s, id))), { ...first, run: unseen(first.run) });
}

/** The changes chosen for the year that begins with `s`, each judged after the possible ones before it. `after`: the year with all of those. */
export function judge(run: Run, s: State, chosen: readonly ActionId[]): { changes: Judged[]; after: () => Before } {
  const first = afterAnswers(run, s);
  const changes: Judged[] = [];
  let before = first;
  /** What it leaves is worked out only when something is asked after it. */
  let last: Judged | undefined;
  const after = () => {
    if (last && !last.no) before = andThen(before, last.id, last.deal);
    last = undefined;
    return before;
  };
  for (const id of chosen) {
    const now = after();
    const no = whyNotNext(s, first, now, id);
    last = { id, no, ...(no ? {} : { deal: dealFor(now.run, now.s, id) }) };
    changes.push(last);
  }
  return { changes, after };
}

/** Why one more change is not possible after these, which were chosen for the year that begins with `s`. */
export const whyNotAfter = (run: Run, s: State, before: Before, id: ActionId): No | null => whyNotNext(s, afterAnswers(run, s), before, id);

/** What the changes chosen so far leave: savings with what is left in a year, in euros, and free hours a week. Never below nothing. */
export function leftBy({ run, s }: Before): { money: number; hours: number } {
  return { money: Math.max(0, s.savings + Math.max(0, 12 * moneyOf(run, s, s.i).left)), hours: Math.max(0, freeHours(run, s, s.i) - usedFree(run, s)) };
}
