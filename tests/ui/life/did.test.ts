// The names of several changes of one year, and what the changes of a life are counted as.
import { actionTitles } from '../../../src/life/actions';
import { liveTo } from '../../../src/life/engine';
import type { LifeView } from '../../../src/life/types';
import { doneOf, leadOf, toldOf } from '../../../src/ui/life/Did';
import { person, testContext } from '../../life/testNumbers';

const ctx = testContext('managed');
const life = { character: person({ parents: { mother: 84, father: 86 }, savings: 60_000 }), seed: 'x' };
const [first] = liveTo(life, ctx, {}, 2026);
const view: LifeView = { ...first.view, people: first.view.people.map((p) => (p.role === 'mother' || p.role === 'father' ? { ...p, needsHelp: 'none' } : p)) };

it('two parents who both need help: the second change names the other one', () => {
  const [one, two] = actionTitles([{ id: 'care' }, { id: 'payCare' }], view);
  expect([one, two].map((t) => /mother|father/.exec(t)![0]).sort()).toEqual(['father', 'mother']);
  // One that was not possible helped nobody.
  const same = actionTitles([{ id: 'care', no: true }, { id: 'payCare' }], view).map((t) => /mother|father/.exec(t)![0]);
  expect(same[0]).toBe(same[1]);
});

it('every change of a record, in its order, with what became of it', () => {
  const records = liveTo(life, ctx, { 2026: ['check', 'sell', 'insulate'] }, 2027);
  expect(doneOf(records[1]).map((d) => d.id)).toEqual(['check', 'sell', 'insulate']);
  const told = toldOf(records[1], records[0].view);
  expect(told.map((t) => t.result)[1]).toBe('Not possible');
  expect(leadOf(told, 2026)).toBe('Your changes in 2026: ');
  expect(leadOf(told.slice(0, 1), 2026)).toBe('Your change in 2026: ');
  expect(toldOf(records[0], undefined)).toEqual([]);
  expect(toldOf(undefined, records[0].view)).toEqual([]);
});
