import { describe, expect, it } from 'vitest';
import { CHANCES, FACTORS, oddsId, type Chance } from '../../../src/life/factors';
import { MOMENTS, type MomentId } from '../../../src/life/moments';
import type { Ask, LifeView, Person, YearRecord } from '../../../src/life/types';
import { FOUND, answerIn, answerWhere, askLines, askTitle, decidedIn, keptAnswers, knownOf, stillOpen, takes, tellAsk, toDecide, withoutAnswer } from '../../../src/ui/life/turningWords';
import { anyone } from '../../life/anyone';
import { liveTo } from '../../../src/life/engine';
import { memoryWords, moodWords } from '../../../src/ui/life/memoryWords';
import { realContext } from './realNumbers';

const ctx = realContext();
const ASKING = MOMENTS.filter((m) => m.asks);
const people = [{ id: 'partner1', role: 'partner', age: 40, lives: 'withYou', pay: 900 }, { id: 'child1', role: 'child', age: 15, lives: 'withYou' }, { id: 'child2', role: 'child', age: 14, lives: 'withYou' }] as Person[];
const view = { year: 2031, age: 41, people, home: { tenure: 'rent', place: 'titan' }, money: { savings: 5000, left: 200 }, household: { children: [15, 14] }, work: {} } as unknown as LifeView;
const whoOf = (id: MomentId) => (MOMENTS.find((m) => m.id === id)!.about === 'child' ? 'child2' : 'partner1') as Ask['who'];
const askOf = (id: MomentId, not?: Ask['not']): Ask => ({ key: whoOf(id) === 'child2' ? `${id}/child2` : id, moment: id, who: whoOf(id), ...(not ? { not } : {}) });
const recordOf = (...asks: Ask[]): YearRecord => ({ view, asks, events: asks.map((a) => ({ kind: 'moment', moment: a.moment, text: `Something about ${a.key}.`, turning: true, refs: [], who: [a.who!] })) });

describe.each(ASKING.map((m) => [m.id, m] as const))('%s', (id, m) => {
  const told = tellAsk(askOf(id), recordOf(askOf(id)), ctx);
  it('has every answer in the order of the data, with what it takes, one sentence of what is known, and a source or a plain word that nothing is counted', () => {
    expect(told.answers.map((a) => a.answer.id)).toEqual(m.asks!.answers.map((a) => a.id));
    for (const { answer, takes: cost, known } of told.answers) {
      expect(cost).toMatch(/^Takes: [^{}]+\.$/);
      expect(known, answer.id).toMatch(/^[A-Z][^.{}]*(\d\.\d[^.{}]*)*\.$/);
      expect(`${cost} ${known}`).not.toMatch(/undefined|NaN/);
      const { refs, lines } = answerWhere(id, answer, view, ctx);
      expect(lines.length).toBeGreaterThan(0);
      for (const r of refs) expect('number' in r && ctx.numbers[r.number], JSON.stringify(r)).toBeTruthy();
      if (refs.length === 0) expect(known).toContain('no chance in the game');
    }
  });
  it('says what is so without an answer, and calls nothing right, wrong, good or bad', () => {
    expect(withoutAnswer(id)).toMatch(/^Without an answer, /);
    const words = askLines(told).join(' ');
    expect(words).not.toMatch(/\b(he|she|his|her|him|should|must|fault|blame|best|right (answer|choice|thing)|wrong (answer|choice|thing)|recommend\w*|better to|sadly|unfortunately|luckily|poor|victim|addict\w*|depress\w*|suicid\w*|self-harm|cannabis)\b/i);
  });
  it('names what it is about, also inside a sentence', () => {
    expect(askTitle(askOf(id), people)).toMatch(/^[A-Z][^{}]+$/);
    expect(stillOpen(recordOf(askOf(id)), undefined)).toMatch(/^You have not decided about [^{}]+\.( Without an answer, you marry\.)?$/);
  });
});

describe('what studies found', () => {
  /* The sentence and the number behind it say the same: none, little, or some. */
  it.each(Object.keys(FOUND) as MomentId[])('%s: the words fit the numbers the game uses', (id) => {
    const { factor } = MOMENTS.find((m) => m.id === id)!.asks!;
    const chances = (Object.keys(CHANCES) as Chance[]).filter((c) => (CHANCES[c].factors as readonly string[]).includes(factor!));
    expect(Object.keys(FOUND[id]!).sort()).toEqual([...FACTORS[factor!].levels.slice(1)].sort());
    for (const [answer, { finds, text }] of Object.entries(FOUND[id]!)) {
      const most = Math.max(...chances.map((c) => Math.abs(Math.log(ctx.numbers[oddsId(c, factor!, answer)].mid))));
      const size = most === 0 ? 'none' : most < Math.log(1.16) ? 'little' : 'some';
      expect(`${answer} ${finds}`).toBe(`${answer} ${size}`);
      if (finds === 'none') expect(text).toMatch(/No study was found|no clear effect|point both ways/);
    }
  });
  it('the first answer says what becomes of it over everybody, with the number of the model', () => {
    expect(knownOf('argueMore', 'letBe', ctx).text).toContain(`about ${ctx.numbers['ends.tense'].mid} get on better`);
    expect(knownOf('marksFall', 'letBe', ctx).refs).toEqual([{ number: 'ends.marks' }]);
  });
});

describe('what an answer takes', () => {
  const of = (moment: MomentId, id: string) => takes(MOMENTS.find((m) => m.id === moment)!.asks!.answers.find((a) => a.id === id)!, view, ctx).text;
  it('is told in hours a week and euros, once or each month', () => {
    expect(of('argueMore', 'time')).toMatch(/^about \d+(\.\d)? hours a week for a year$/);
    expect(of('argueMore', 'counsel')).toMatch(/^about \d+ minutes a week for a year and about €[\d,]+, paid once$/);
    expect(of('marksFall', 'lessons')).toMatch(/^about €[\d,]+ a month for a year$/);
    expect(of('argueMore', 'talk')).toBe('no hours or money in the game');
    expect(of('argueMore', 'leave')).toContain('half of what you have together');
  });
  it('is the wedding they can pay for, and what it changes is what the game counts', () => {
    const marry = MOMENTS.find((m) => m.id === 'wedding')!.asks!.answers.find((a) => a.id === 'marry')!;
    expect(takes(marry, { ...view, wedding: 'townHall' }, ctx).text).toMatch(/^€[\d,]+ for a small wedding at the town hall$/);
    expect(takes(marry, { ...view, wedding: undefined }, ctx).text).not.toContain('town hall');
    const { text, refs } = knownOf('wedding', 'marry', ctx);
    const n = (id: 'act.marry.effect' | 'odds.separate.married.no') => ctx.numbers[id].mid;
    expect(text).toContain(`separate about ${n('odds.separate.married.no')} times as often`);
    expect(text).toContain(`about ${n('act.marry.effect')} times of that down to marrying itself, and the rest to who marries`);
    expect(knownOf('wedding', 'letBe', ctx).text).toMatch(/^This changes no chance in the game/);
    expect(refs).toContainEqual({ number: 'act.marry.effect' });
    const none = { ...ctx, numbers: { ...ctx.numbers, 'act.marry.effect': { ...ctx.numbers['act.marry.effect'], mid: 1 } } };
    expect(knownOf('wedding', 'marry', none).text).toMatch(/down to who marries, not to marrying\.$/);
  });
});

describe('an answer', () => {
  const marks = askOf('marksFall');
  const school = askOf('whichSchool', { theory: 'Its places go by the marks.' });
  it('counts only where the year asked and it was possible', () => {
    expect(answerIn(marks, { 'marksFall/child2': 'lessons' })?.title).toBe('Pay for private lessons');
    expect(answerIn(marks, { 'marksFall/child1': 'lessons' })).toBeUndefined();
    expect(answerIn(school, { 'whichSchool/child2': 'theory' })).toBeUndefined();
  });
  it('is told later with what it was about, and never with what came of it', () => {
    const answers = { 'marksFall/child2': 'lessons', 'argueMore': 'talk' } as const;
    expect(decidedIn(recordOf(marks, school), answers)).toEqual([{ key: 'marksFall/child2', about: 'the marks of your child of 14', title: 'Pay for private lessons' }]);
    expect(keptAnswers(answers, view)).toEqual(['about the marks of your child of 14: “Pay for private lessons”', 'about how you and your partner get on: “Talk it through”']);
  });
  it('that is missing is said before the year is left, and what then happens to a wedding', () => {
    const record = recordOf(marks, askOf('wedding'));
    expect(stillOpen(record, undefined)).toBe('You have not decided about the marks of your child of 14 and getting married. Without an answer, you marry.');
    expect(stillOpen(record, { wedding: 'letBe' })).toBe('You have not decided about the marks of your child of 14.');
    expect(stillOpen(record, { wedding: 'letBe', 'marksFall/child2': 'letBe' })).toBe('');
    expect(toDecide(record)).toEqual(['To decide this year: the marks of your child of 14 and getting married.']);
    expect(toDecide({ ...record, asks: undefined })).toEqual([]);
  });
  it('that is not possible is read with its reason instead of what it takes', () => {
    const lines = askLines(tellAsk(school, recordOf(school), ctx), { child2: 'Ana' });
    expect(lines.slice(0, 5)).toEqual(['The high school for your child of 14.', 'Ana.', 'Something about whichSchool/child2.', 'Which school do you support?', 'One that leads to university.']);
    expect(lines).toContain('Not possible: Its places go by the marks.');
  });
});

it('over many lives with the numbers of the app, every sentence is whole, and no year asks more than two things', () => {
  const said = new Set<string>();
  let asked = 0;
  for (let k = 0; k < 250; k++) {
    const records = liveTo({ character: anyone(`w${k}`), seed: `w${k}` }, ctx, {}, 2040);
    records.forEach((r, i) => {
      const so = records.slice(0, i + 1);
      for (const p of r.view.people) for (const m of memoryWords(p.id, so)) said.add(m.text);
      const mood = moodWords(so);
      if (mood) said.add(mood.text);
      for (const ask of r.asks ?? []) {
        asked++;
        expect(tellAsk(ask, r, ctx).event, `${ask.key} in ${r.view.year}`).toBeDefined();
        for (const line of askLines(tellAsk(ask, r, ctx))) said.add(line);
      }
      if (r.asks) said.add(stillOpen(r, undefined));
      expect(r.asks?.length ?? 0).toBeLessThan(3);
    });
  }
  expect(asked).toBeGreaterThan(50);
  for (const text of said) expect(text).toMatch(/^[A-Z][^{}]*$/);
  for (const text of said) expect(text).not.toMatch(/undefined|NaN|  |\.\.|suicid|self-harm/i);
}, 120_000);
