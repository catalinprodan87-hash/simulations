/*
 * "100 lives each way": what a large decision changes for everyone close to the reader. The same 100 lives with it and without it, and for
 * each person what became of them, counted. It says what happened in how many lives, and never which way is right.
 */
import { LAST_YEAR, type Year } from '../../data/years';
import { MOVE_IDS, type ActionId, type LifeNumberId } from '../numbers';
import type { Choices, EachRow, EachWay, Life, LifeContext, LifeView, Person, PersonId } from '../types';
import { numbers, rounded } from '../words';
import { median, ownsHome } from './andIf';
import { conceiveId, deathIds, partnerId } from './chances';
import { eachWithAndWithout, wealthOf } from './index';
import { CHILD_GROWN } from './state';
import { stateAt } from './run';
import { viewOf } from './view';

/** The changes that touch everyone at home. */
export const LARGE: readonly ActionId[] = ['separate', 'child', 'marry', 'abroad', 'back', ...MOVE_IDS];
export const isLarge = (id: ActionId): boolean => LARGE.includes(id);

/** One life from the year after the decision to 2040. */
type Lived = LifeView[];
const end = (views: Lived): LifeView => views[views.length - 1];
const reaches = (views: Lived) => views.at(-1)?.year === LAST_YEAR;
const inLife = (view: LifeView, id: PersonId): Person | undefined => view.people.find((p) => p.id === id);
const NTH = ['first', 'second', 'third', 'fourth', 'fifth'];

/** "Your child of 9"; of several of the same age, which one. */
function childWords(child: Person, children: readonly Person[]): string {
  const alike = children.filter((c) => c.age === child.age);
  return `Your ${alike.length > 1 ? `${NTH[alike.indexOf(child)] ?? 'other'} ` : ''}child ${child.age < 1 ? 'under one' : `of ${child.age}`}`;
}

/**
 * Counted over the lives that reach 2040 both ways: what becomes of anyone after the reader's own death is not followed. Whatever else is
 * chosen for the year is made both ways. What a life only comes to know in time (moods, marks, arguments) is counted from the years in
 * which it is known, and is left out while no life knows it.
 */
export function eachWay(life: Life, ctx: LifeContext, choices: Choices, year: Year, action: ActionId): EachWay {
  const both = eachWithAndWithout(life, ctx, choices, year, action).filter(([b, a]) => reaches(b) && reaches(a));
  const { run, state } = stateAt(life, ctx, choices, year);
  const today = viewOf(run, state);
  const rows: EachRow[] = [];

  const row = (who: EachRow['who'], text: string, ids: readonly LifeNumberId[], holds: (views: Lived) => boolean, among: typeof both = both) => {
    if (among.length > 0) rows.push({ who, text, with: among.filter(([b]) => holds(b)).length, without: among.filter(([, a]) => holds(a)).length, of: among.length, refs: numbers(...ids) });
  };
  const ever = (holds: (view: LifeView) => boolean) => (views: Lived) => views.some(holds);
  const anywhere = (holds: (view: LifeView) => boolean) => both.some((two) => two.some(ever(holds)));

  // You
  row('you', `You live with a partner in ${LAST_YEAR}.`, [partnerId(today.age), 'separation.under40', 'separation.over40'], (v) => end(v).household.partner);
  // Work means nothing to whoever has retired by then.
  row('you', `You have work in ${LAST_YEAR}.`, ['jobLoss.base', 'jobFind.year'], (v) => end(v).work.status === 'working', both.filter((two) => two.every((v) => end(v).work.status !== 'retired')));
  // Much of what people own is their home, so the amounts below are hard to read without this.
  row('you', `You own your home in ${LAST_YEAR}.`, ['ordinary.buy'], (v) => ownsHome(end(v)));
  if (anywhere((v) => v.health.mood !== undefined)) row('you', 'You feel low on most days for a year or more.', ['ends.low'], ever((v) => v.health.mood === 'low'));
  const now = new Set(today.people.map((p) => p.id));
  const born = (views: Lived) => end(views).people.some((p) => p.role === 'child' && !now.has(p.id));
  if (action === 'child' || both.some((two) => two.some(born))) row('you', `A child is born to you by ${LAST_YEAR}.`, [conceiveId(today.household.motherAge ?? today.age)], born);

  const children = today.people.filter((p) => p.role === 'child');
  for (const person of today.people) {
    const { id, role, age } = person;
    const is = (holds: (p: Person) => boolean) => (v: LifeView) => {
      const p = inLife(v, id);
      return p !== undefined && holds(p);
    };
    if (role === 'partner') {
      const there = (v: Lived) => inLife(end(v), id) !== undefined;
      row(id, `You and your partner live together in ${LAST_YEAR}.`, ['separation.under40', 'separation.over40'], there);
      if (anywhere(is((p) => p.memory?.closeness !== undefined))) row(id, 'You two often argue, or speak of separating, for a year or more.', ['ends.tense'], ever(is((p) => p.memory?.closeness === 'tense' || p.memory?.closeness === 'break')));
      // After a separation their work is not followed.
      row(id, `Your partner has work in ${LAST_YEAR}.`, ['jobLoss.base', 'jobFind.year'], (v) => is((p) => p.does === 'working')(end(v)), both.filter((two) => two.every((v) => there(v) && inLife(end(v), id)!.does !== 'retired')));
    } else if (role === 'child') {
      const child = childWords(person, children);
      if (person.lives === 'withYou' || person.lives === 'otherParent') row(id, `${child} lives mostly with their other parent for a year or more.`, ['separation.childrenStayWoman'], ever(is((p) => p.lives === 'otherParent')));
      if (age < CHILD_GROWN && anywhere(is((p) => p.memory?.school !== undefined))) {
        row(id, `${child} does badly at school for a year or more.`, ['ends.marks'], ever(is((p) => p.memory?.school === 'badly')));
        row(id, `${child} leaves school without finishing it.`, ['moment.wantsToQuit', 'moment.quits'], ever(is((p) => p.memory?.leftSchool === true)));
      }
      const grown = age + LAST_YEAR - year >= CHILD_GROWN;
      if (age < CHILD_GROWN && grown) row(id, `${child} goes on to study.`, ['grown.study'], ever(is((p) => p.does === 'student')));
      if (grown) row(id, `${child} lives abroad in ${LAST_YEAR}.`, ['grown.abroad'], (v) => is((p) => p.lives === 'abroad')(end(v)));
    } else {
      const needs = (given: Person['needsHelp']) => ever(is((p) => p.needsHelp === given));
      const some = (given: Person['needsHelp']) => both.some((two) => two.some(needs(given)));
      row(id, `Your ${role} is alive in ${LAST_YEAR}.`, deathIds(age), (v) => inLife(end(v), id) !== undefined);
      if (some('you') || some('none')) {
        row(id, `You give your ${role} daily help yourself for a year or more.`, ['help.given'], needs('you'));
        row(id, `Your ${role} needs help every day, and you neither give it nor pay for it, for a year or more.`, ['help.given'], needs('none'));
      }
      if (some('paid')) row(id, `You pay for daily help for your ${role} for a year or more.`, ['act.payCare.cost'], needs('paid'));
    }
  }

  const middle = (of: (view: LifeView) => number): [number, number] => [rounded(median(both.map(([b]) => of(end(b)))) ?? 0), rounded(median(both.map(([, a]) => of(end(a)))) ?? 0)];
  return { action, lives: both.length, middle: { left: middle((v) => v.money.left), owned: middle(wealthOf) }, rows };
}
