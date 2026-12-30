// @vitest-environment node
// Daily help for a parent: who gives it, for how long, what it does to work, time and money, and what is said about it.
import { describe, expect, it, vi } from 'vitest';
import { actionCosts, actionTitle, optionsIn } from '../../src/life/actions';
import { ahead, aheadOf, liveTo, tryAction, withoutAction } from '../../src/life/engine';
import { whyNot } from '../../src/life/engine/act';
import { careCost, careHours, freeHours, moneyOf, partnerIncome, usedFree } from '../../src/life/engine/money';
import { newRun } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start, viewOf } from '../../src/life/engine/view';
import { describe as inWords, score } from '../../src/life/meters';
import { shortCosts } from '../../src/life/shortCosts';
import type { Character, Choices, LifeContext, LifeEvent, YearRecord } from '../../src/life/types';
import { plain } from '../../src/life/words';
import { CALM, flatContext, person, testContext } from './testNumbers';

vi.setConfig({ testTimeout: 60_000 });

const NEED = { 'help.now65to74': 100, 'help.now75to84': 100, 'help.now85plus': 100, 'act.care.stopsWork': 0, 'act.care.hoursJob': 10, 'act.care.hoursNoJob': 30, 'act.payCare.cost': 300 } as const;
const calm = (over: Parameters<typeof flatContext>[0] = {}) => flatContext({ ...CALM, ...NEED, ...over });
const live = (c: Partial<Character>, ctx: LifeContext, choices: Choices = {}, year = 2040, seed = 'x') => liveTo({ character: person(c), seed }, ctx, choices, year);
const texts = (r: YearRecord) => r.events.map((e) => e.text);
const at = (c: Partial<Character>, ctx: LifeContext, seed = 'x') => {
  const run = newRun(person(c), ctx, seed, false);
  return { run, s: start(run) };
};
const mother70 = { age: 45, parents: { mother: 70 } } as const;
const both = { age: 45, savings: 90_000, parents: { mother: 70, father: 72 } } as const;

describe('a parent the reader has left without help', () => {
  const c = person({ age: 55, matters: ['time'], parents: { mother: 86 }, savings: 60_000, pay: 2500 });

  it('stays without it in the 100 lives, with and without a change: paying for help brings nobody free time', () => {
    const ctx = testContext('managed');
    let asked = 0;
    for (let k = 0; k < 60 && asked < 4; k++) {
      const life = { character: c, seed: `z${k}` };
      if (liveTo(life, ctx, {}, 2030).at(-1)!.view.people.find((p) => p.id === 'mother')?.needsHelp !== 'none') continue;
      asked++;
      const { without } = withoutAction(life, ctx, {}, 2030);
      expect(without.flat().every((v) => v.people.every((p) => p.needsHelp === undefined || p.needsHelp === 'none'))).toBe(true);
      expect(tryAction(life, ctx, {}, 2030, 'payCare').byMatter.time).toEqual({ helped: 0, little: 100, hurt: 0 });
    }
    expect(asked).toBe(4);
  });

  it('a parent who starts to need help later, or who needs it in the lives from 2026, gets it as often as people give it', () => {
    const ctx = flatContext({ 'help.given': 50, 'help.dies': 1, 'death.woman60to69': 0, 'death.woman70to79': 0, 'death.woman80plus': 0, 'death.woman90plus': 0, 'help.now65to74': 5, 'help.now75to84': 95, 'help.now85plus': 99 });
    const life = { character: person({ age: 40, parents: { mother: 66 } }), seed: 'later' };
    expect(liveTo(life, ctx, {}, 2027).at(-1)!.view.people[0].needsHelp).toBeUndefined();
    const ends = withoutAction(life, ctx, {}, 2027).without.map((views) => views.at(-1)!.people[0]?.needsHelp).filter((x) => x !== undefined);
    expect(ends.length).toBeGreaterThan(60);
    const given = ends.filter((x) => x === 'you').length / ends.length;
    expect(given).toBeGreaterThan(0.35);
    expect(given).toBeLessThan(0.65);
  });

  it('of two parents, only the one who needed it before keeps the situation of the reader', () => {
    const ctx = flatContext({ ...NEED, 'help.given': 100, 'help.dies': 1 });
    const { state } = aheadOf({ character: person(both), seed: 'x' }, ctx, {}, 2026, 0);
    expect([state.parents.mother!.decided, state.parents.father!.decided]).toEqual([true, true]);
    const healthy = aheadOf({ character: person(both), seed: 'x' }, flatContext({ ...CALM }), {}, 2026, 0).state;
    expect([healthy.parents.mother!.decided, healthy.parents.father!.decided]).toEqual([false, false]);
  });
});

describe('leaving work to give the help', () => {
  /** Whoever starts to care stops working, and whoever looks for work finds it at once. */
  const ctx = calm({ 'act.care.stopsWork': 100, 'jobFind.year': 99.9, 'jobFind.later': 99.9 });
  const status = (years: YearRecord[]) => years.map((r) => r.view.work.status);

  it('lasts as long as they give it: no work is found by chance, and none is said to be looked for', () => {
    const years = live(mother70, ctx, { 2026: 'care' }, 2032);
    expect(status(years)).toEqual(['working', ...Array(6).fill('out')]);
    expect(texts(years[1]).slice(0, 2)).toEqual(['You help your mother every week, about 30 hours.', 'You stop working because of the care for your mother, and look for no work while you give it.']);
    expect(years.slice(1).flatMap((r) => r.events).filter((e) => e.kind === 'stillOut' || e.kind === 'jobFound')).toEqual([]);
    for (const { view } of years.slice(1)) {
      expect(view.work.chance).toBeNull();
      expect(score('work', view)).toBe(0);
      expect(inWords('work', view)).toEqual({ main: 'Out of work', detail: 'Not looking, because of the care for a parent' });
    }
  });

  it('the ordinary search begins once the parent has died, and that is said', () => {
    const { run, s } = at(mother70, ctx);
    step(run, s, 'care', undefined);
    step(run, s, undefined, undefined);
    expect(s.status).toBe('out');
    s.parents = { mother: { ...s.parents.mother!, age: 109 } };
    const said: YearRecord['events'] = [];
    step(run, s, undefined, said);
    expect(said.map((e) => e.text)).toEqual(['Your mother dies.', 'You begin to look for work.']);
    expect(s.status).toBe('out');
    expect(viewOf(run, s).work.chance).toBeGreaterThan(90);
    step(run, s, undefined, undefined);
    expect(s.status).toBe('working');
  });

  it('it begins too when others are paid to help, and with a move abroad', () => {
    const { run, s } = at(mother70, ctx);
    step(run, s, 'care', undefined);
    s.parents = { mother: { ...s.parents.mother!, given: 'paid' } };
    step(run, s, undefined, undefined);
    expect(s.status).toBe('working');

    const years = live({ ...mother70, savings: 90_000 }, calm({ 'act.care.stopsWork': 100, 'jobFind.year': 99.9, 'act.abroad.job': 0 }), { 2026: 'care', 2028: 'abroad' }, 2029);
    expect(status(years)).toEqual(['working', 'out', 'out', 'working']);
    expect(texts(years[3])).not.toContain('You begin to look for work.');
  });

  it('with two parents it lasts until they help neither', () => {
    const { run, s } = at(both, ctx);
    step(run, s, 'care', undefined);
    step(run, s, 'care', undefined);
    s.parents = { ...s.parents, mother: undefined };
    step(run, s, undefined, undefined);
    expect(s.status).toBe('out');
    s.parents = {};
    step(run, s, undefined, undefined);
    expect(s.status).toBe('working');
  });

  it('whoever lost a job looks for another one, also while they help', () => {
    const lost = calm({ 'jobLoss.base': 100, 'jobFind.year': 50 });
    const { run, s } = at(mother70, lost, 'y');
    step(run, s, 'care', undefined);
    s.status = 'out';
    expect(viewOf(run, s).work.chance).toBeGreaterThan(0);
  });

  it('they can still choose to look for another kind of work', () => {
    const c = calm({ 'act.care.stopsWork': 100, 'jobFind.year': 99.9, 'jobFind.later': 99.9, 'act.switch.works': 100 });
    expect(optionsIn({ character: person(mother70), seed: 'x' }, c, { 2026: 'care' }, 2028).find((o) => o.id === 'switch')!.possible).toBe(true);
    const years = live(mother70, c, { 2026: 'care', 2028: 'switch' }, 2030);
    expect(status(years)).toEqual(['working', 'out', 'out', 'working', 'working']);
    expect(years[3].view.people[0].needsHelp).toBe('you');
  });

  it('goes on until retirement age, and then there is a pension', () => {
    const years = live({ age: 60, pay: 2000, parents: { mother: 85 } }, ctx, { 2026: 'care' });
    expect(new Set(status(years).slice(1))).toEqual(new Set(['out', 'retired']));
    expect(years.at(-1)!.view.work.pay).toBeGreaterThan(0);
  });

  it('is the same in the 100 lives', () => {
    const { from } = withoutAction({ character: person(mother70), seed: 'x' }, calm({ 'act.care.stopsWork': 100, 'jobFind.year': 99.9, 'jobFind.later': 99.9, 'ordinary.abroadOver40': 0 }), {}, 2026);
    for (let k = 0; k < 20; k++) expect(new Set(ahead(from, k, 'care').slice(0, 5).map((v) => v.work.status)), String(k)).toEqual(new Set(['out']));
  });
});

describe('the hours are those of one person, for everyone they care for', () => {
  it('a second parent adds none, and is told so', () => {
    const ctx = calm();
    const years = live(both, ctx, { 2026: 'care', 2027: 'care' }, 2029);
    const without = live(both, ctx, {}, 2029);
    expect(years.map((r, k) => Math.round(without[k].view.free - r.view.free))).toEqual([0, 10, 10, 10]);
    expect(texts(years[1])[0]).toBe('You help your mother every week, about 10 hours.');
    expect(texts(years[2])[0]).toBe('You help both your mother and your father every week, about 10 hours in all.');
    const second = years[1].view;
    expect(actionTitle('care', second)).toBe('Help your father yourself');
    expect(actionCosts('care', second, ctx).text).toMatch(/^No more hours in this model: people were asked for all their hours of care together\./);
    expect(shortCosts('care', second, ctx)).toBe('no more hours');
  });

  it('nobody is refused the second for lack of hours', () => {
    const ctx = calm({ 'act.care.hoursJob': 40 });
    const { run, s } = at(both, ctx);
    s.parents = { ...s.parents, mother: { ...s.parents.mother!, given: 'you' } };
    s.side = true;
    expect(freeHours(run, s, 0)).toBeLessThan(40);
    step(run, s, 'care', undefined);
    expect(s.parents.father!.given).toBe('you');
  });
});

describe('someone with hardly any free time', () => {
  // Work, two small children, the home and the trip leave 5 hours; the care takes 10.
  const ctx = calm({ 'time.personal': 77, 'time.houseworkWoman': 19, 'child.hoursWoman': 25 });
  const busy = { ...mother70, age: 40, gender: 'woman', children: [2, 5] } as Partial<Character>;
  const now = () => { const { run, s } = at(busy, ctx); return { run, s, free: freeHours(run, s, 0) }; };

  it('is not refused the care, as others in the 100 lives are not; the card says what it takes and what is free', () => {
    const { run, s, free } = now();
    expect(free).toBeGreaterThan(0);
    expect(free).toBeLessThan(10);
    const life = { character: person(busy), seed: 'x' };
    expect(optionsIn(life, ctx, {}, 2026).find((o) => o.id === 'care')).toMatchObject({ possible: true });
    // The check stands for everything else that takes hours.
    expect(whyNot(run, { ...s, sport: true, club: true }, 'side')!.text).toMatch(/^It takes about .* hours a week, and you have .* free besides what you already do\.$/);
    const view = viewOf(run, s);
    const text = actionCosts('care', view, ctx).text;
    expect(text).toContain('About 10 hours a week in the middle');
    expect(text).toContain(`You have ${plain(free)} free hours a week now; where it takes more than that, free time is counted as none.`);
    expect(shortCosts('care', view, ctx)).toBe(`10 hours a week, with ${plain(free)} free now`);
    // With enough of it, only what it takes and what there is.
    const { run: r2, s: s2 } = at(mother70, ctx);
    const calmer = viewOf(r2, s2);
    expect(actionCosts('care', calmer, ctx).text).toMatch(/ You have [\d.]+ free hours a week now\.( |$)/);
    expect(shortCosts('care', calmer, ctx)).toBe('10 free hours a week');
  });

  it('free time falls to none, not below; the meter and the comparison show what was really free', () => {
    const { free } = now();
    const life = { character: person(busy), seed: 'x' };
    const next = liveTo(life, ctx, { 2026: 'care' }, 2027)[1].view;
    const without = liveTo(life, ctx, {}, 2027)[1].view;
    expect(next.people.find((p) => p.id === 'mother')!.needsHelp).toBe('you');
    expect(next.free).toBe(0);
    expect(score('time', next)).toBe(0);
    expect(inWords('time', next).main).toBe('0 free hours a week');
    expect(without.free).toBeCloseTo(free, 1);
    const r = tryAction({ ...life, character: { ...life.character, matters: ['time'] } }, ctx, {}, 2026, 'care');
    expect(r.byMatter.time!.helped).toBe(0);
    expect(r.byMatter.time!.hurt).toBeGreaterThan(90);
  });

  it('habits for which no time is left end, and nothing else that takes hours can begin', () => {
    const { run, s } = now();
    s.sport = true;
    const said: LifeEvent[] = [];
    step(run, s, 'care', said);
    expect(said.map((e) => e.text)).toContain('You stop running or exercising: you have about 0 free hours a week now.');
    expect(usedFree(run, s)).toBe(0);
    expect(whyNot(run, s, 'sport')!.text).toMatch(/, and you have 0 free\.$/);
  });

  it('paying for help still needs the money', () => {
    const { run, s } = at({ ...busy, savings: 0, pay: 500, homePay: 900 }, ctx);
    expect(whyNot(run, s, 'payCare')!.text).toMatch(/^It costs about €300 a month, more than your savings/);
  });
});

describe('what is paid', () => {
  it('each parent has a bill of their own, and the two are added up', () => {
    const ctx = calm({ 'act.payCare.cost': [0, 450, 1000] });
    let differ = 0;
    for (let k = 0; k < 40; k++) {
      const { run, s } = at(both, ctx, `b${k}`);
      s.parents = { mother: { ...s.parents.mother!, needs: true, given: 'paid' }, father: { ...s.parents.father!, needs: true, given: 'paid' } };
      const [mother, father] = [careCost(run, s, 'mother'), careCost(run, s, 'father')];
      expect(moneyOf(run, s, 0).help).toBeCloseTo(mother + father, 6);
      if (Math.abs(mother - father) > 1) differ++;
    }
    expect(differ).toBeGreaterThan(35);
  });

  it('two partners do not earn the same abroad by rule', () => {
    const ctx = calm({ 'act.abroad.paySpread': [-25, 0, 35] });
    const pays = (n: number) => Array.from({ length: 20 }, (_, k) => {
      const { run, s } = at({ partner: true, partnerPay: 900 }, ctx, `p${k}`);
      return partnerIncome(run, { ...s, abroad: true, partnerN: n });
    });
    const [first, second] = [pays(1), pays(2)];
    expect(first.filter((v, k) => Math.abs(v - second[k]) > 1).length).toBeGreaterThan(15);
  });

  it("parents who support a student do not pay the student's bill for a parent's help", () => {
    const { run, s } = at({ age: 20, work: 'student', pay: 100, home: 'parents', parents: { mother: 66 } }, calm());
    const before = moneyOf(run, s, 0);
    s.parents = { mother: { ...s.parents.mother!, needs: true, given: 'paid' } };
    const m = moneyOf(run, s, 0);
    expect(m.help).toBeCloseTo(300, 6);
    expect(m.support).toBeCloseTo(before.support, 6);
    expect(before.left - m.left).toBeCloseTo(300, 6);
  });
});

it('the words say each week, and that the parent needs help every day', () => {
  const years = live(mother70, calm({ 'act.care.hoursJob': 1 }), { 2027: 'care' }, 2028);
  expect(texts(years[1])).toContain('Your mother still needs help every day; none is given or paid for in this life, and no figure was found for what follows from that.');
  expect(texts(years[2])[0]).toBe('You help your mother every week, about 1 hour.');
  expect(actionTitle('care', years[1].view)).toBe('Help your mother yourself');
  expect(careHours(newRun(person(), calm(), 'x', false), true)).toBeCloseTo(10, 6);
});
