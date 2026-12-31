// @vitest-environment node
// What whole played lives showed to be wrong in the rules and sentences: the parents' home, a partner's work, a month that goes short, free time, grown children, pensions.
import { describe, expect, it } from 'vitest';
import { actionCosts, actionWhy, optionsIn } from '../../src/life/actions';
import { liveTo } from '../../src/life/engine';
import { newRun } from '../../src/life/engine/state';
import { moneyOf, savingsAfter } from '../../src/life/engine/money';
import { start } from '../../src/life/engine/view';
import { describe as inWords } from '../../src/life/meters';
import { shortCosts } from '../../src/life/shortCosts';
import type { Character, Choices, LifeContext, YearRecord } from '../../src/life/types';
import { eur } from '../../src/life/words';
import { inShort, sinceStart, whoYouAre } from '../../src/ui/life/lifeWords';
import { meterRefs } from '../../src/ui/life/meterRefs';
import { CALM, flatContext, person } from './testNumbers';

type Over = Parameters<typeof flatContext>[0];
const calm = (over: Over = {}) => flatContext({ ...CALM, ...over });
const live = (c: Partial<Character>, ctx: LifeContext, choices: Choices = {}, year = 2040, seed = 'x') => liveTo({ character: person(c), seed }, ctx, choices, year);
const texts = (r: YearRecord) => r.events.map((e) => e.text);
const all = (years: YearRecord[]) => years.flatMap((r) => r.events.map((e) => `${r.view.year} ${e.text}`));
const COSTS = { 'cost.withParents': 200, 'cost.adult': 400, 'cost.secondAdult': 50, 'cost.ownHome': 70, 'cost.energy': 80 } satisfies Over;
/** Someone of 104 does not live to 110; nobody else dies. */
const old = { home: 'parents', parents: { mother: 106 } } as const;

describe("the parents' home after both have died", () => {
  const years = live({ ...old, age: 50, pay: 1500 }, calm(COSTS));
  const dies = years.findIndex((r) => r.events.some((e) => e.kind === 'parentDied'));
  const [before, year] = [years[dies - 1], years[dies]];

  it('they go on living there, pay what running it costs, and are told so in that year', () => {
    expect([before.view.money.home, before.view.money.energy, before.view.money.living]).toEqual([0, 0, 200]);
    expect([year.view.money.home, year.view.money.energy, year.view.money.living]).toEqual([70, 80, 400]);
    expect(texts(year).slice(0, 2)).toEqual(['Your mother dies.', "You go on living in the home that was your parents', and your costs go up by about €350 a month."]);
    expect(year.events[1].who).toBeUndefined();
    expect(years.at(-1)!.view.home).toMatchObject({ tenure: 'parents', wasParents: true, cost: 70 });
    expect(before.view.home.wasParents).toBeUndefined();
  });

  it('it is not counted as theirs', () => {
    expect(year.view.home.owned).toBe(0);
    expect(year.view.home.worth).toBeUndefined();
  });

  it('no words say that they live with their parents', () => {
    const { view } = year;
    expect(whoYouAre(view)).toBe("You are 54, work in an office, and live in Titan on your own, in the home that was your parents'.");
    expect(whoYouAre(before.view)).toBe('You are 53, work in an office, and live with your mother in Titan.');
    expect(inWords('home', view)).toEqual({ main: "You live in the home that was your parents'", detail: 'Housing takes 10% of what comes in' });
    expect(inShort('home', view)).toBe("Home that was your parents'");
    expect(sinceStart('home', view, years[0].view)).toBe('In 2026 you lived with your mother');
    expect(sinceStart('home', years.at(-1)!.view, view)).toBe('As in 2026');
    const refs = meterRefs('home', years.slice(0, dies + 1).map((r) => r.view), person({ ...old, age: 50 })).refs;
    expect(refs).toEqual(expect.arrayContaining([{ number: 'cost.ownHome' }, { number: 'cost.energy' }]));
    expect(refs).not.toContainEqual({ number: 'cost.withParents' });
    expect(actionWhy('moveOut', view, calm(COSTS), view.year).text).toBe("Living in the home that was your parents' costs you about €550 a month.");
  });

  it('they can still move out, and are told what they leave', () => {
    const life = { character: person({ ...old, age: 50, pay: 1500 }), seed: 'x' };
    expect(optionsIn(life, calm(COSTS), {}, 2032).find((o) => o.id === 'moveOut')!.possible).toBe(true);
    expect(optionsIn(life, calm(COSTS), {}, 2032).find((o) => o.id === 'move-obor')!.reason).toBe("You live in the home that was your parents': move out first, then choose a neighbourhood.");
    expect(texts(live(life.character, calm(COSTS), { 2032: 'moveOut' }, 2033).at(-1)!)[0]).toMatch(/^You move out of the home that was your parents' and rent a flat for about €\d+ a month\.$/);
  });

  it('two who live there both pay for it', () => {
    const run = newRun(person({ ...old, parents: {}, partner: true, partnerPay: 900 }), calm(COSTS), 'x', false);
    const m = moneyOf(run, start(run), 0);
    expect([m.home, m.energy, m.living]).toEqual([70, 80, 600]);
  });

  it('a student whom the parents paid for no longer gets that', () => {
    const students = live({ ...old, age: 20, work: 'student', pay: 100, savings: 0 }, calm({ ...COSTS, 'student.finishAge': 30 }), {}, 2030);
    const [was, now] = students.slice(-2);
    expect(was.view.money).toMatchObject({ parentsHelp: 100, left: 0 });
    expect(now.view.money.parentsHelp).toBeUndefined();
    expect(now.view.money.left).toBe(100 - 550);
    expect(texts(now).slice(0, 2)).toEqual(['Your mother dies.', "You go on living in the home that was your parents', your costs go up by about €350 a month, and the €100 a month that they paid towards your costs ends."]);
  });

  it('the same from 2026 on when neither was living then; parents who were not told about stay as they were', () => {
    expect(live({ home: 'parents', parents: {} }, calm(COSTS), {}, 2027).map((r) => [r.view.money.home, r.view.money.living, r.view.home.wasParents])).toEqual([[70, 400, true], [70, 400, true]]);
    expect(live({ home: 'parents' }, calm(COSTS), {}, 2027).map((r) => [r.view.money.home, r.view.money.living, r.view.home.wasParents])).toEqual([[0, 200, undefined], [0, 200, undefined]]);
  });

  it('one parent who lives on keeps everything as it was', () => {
    const one = live({ ...old, age: 50, parents: { mother: 106, father: 80 } }, calm(COSTS), {}, 2031);
    expect(all(one).filter((t) => /go on living/.test(t))).toEqual([]);
    expect(one.at(-1)!.view.money.living).toBe(200);
  });
});

describe('a partner who moves in', () => {
  const met = { ...CALM, ...COSTS, 'ordinary.partnerUnder40': 100, 'act.smaller.cost': 500 } satisfies Over;
  const home = { age: 25, home: 'parents', parents: { mother: 55 } } as const;
  const first = (c: Partial<Character>, over: Over = {}) => live(c, flatContext({ ...met, ...over }), {}, 2027)[1];

  it('moves the couple into a rented flat when they pass the test of moving out', () => {
    const r = first({ ...home, pay: 2500, savings: 20_000 });
    expect(r.view.home.tenure).toBe('rent');
    expect(texts(r)[0]).toMatch(/^You meet someone and move in together in a rented flat; /);
  });

  it("comes to live in the parents' home when they would be short with the rent", () => {
    const r = first({ ...home, pay: 300, savings: 0 }, { 'ordinary.partnerWorks': 0, 'pay.minimum': 100 });
    expect(r.view.home.tenure).toBe('parents');
    expect(r.view.money.living).toBe(400);
    expect(texts(r)[0]).toBe("You meet someone, and they move in with you in your parents' home; they have no paid work today.");
    expect(r.view.people.map((p) => `${p.id} ${p.lives}`)).toEqual(['partner1 withYou', 'mother withYou']);
    expect(whoYouAre(r.view)).toContain('live with your mother and your partner in Titan');
  });

  it("stays in the home that was the parents' when nobody else lives there", () => {
    const r = first({ ...home, parents: {}, pay: 2500, savings: 20_000 });
    expect(r.view.home).toMatchObject({ tenure: 'parents', wasParents: true });
    expect(texts(r)[0]).toMatch(/^You meet someone, and they move in with you in the home that was your parents'; /);
  });

  it('a student there keeps what the parents pay for their own costs, and gets nothing for the partner', () => {
    const r = first({ ...home, age: 20, work: 'student', pay: 50, savings: 0 }, { 'ordinary.partnerWorks': 0, 'student.finishAge': 30 });
    expect(r.view.home.tenure).toBe('parents');
    expect(r.view.money.parentsHelp).toBe(150);
    expect(r.view.money.left).toBe(-200);
  });
});

describe("a partner's work", () => {
  const family = { partner: true, partnerPay: 900, savings: 60_000 } as const;
  const there = (job: number, find: number): Over => ({ 'act.abroad.job': job, 'jobFind.year': find, 'jobFind.later': 0, 'little.money': 1e6 });
  const about = (years: YearRecord[]) => years.flatMap((r) => r.events.filter((e) => e.who?.includes('partner1')).map((e) => `${r.view.year} ${e.text}`));

  it('ends here and begins there, and the reader is told', () => {
    const years = live(family, calm(there(100, 0)), { 2026: 'abroad' }, 2027);
    expect(about(years)).toEqual([`2027 Your partner leaves their job here and starts work there, for about ${eur(years[1].view.household.partnerPay)} a month.`]);
  });

  it('is told each year in which they look for work and find none, there and back home', () => {
    const years = live(family, calm({ ...there(100, 0), 'jobFind.unemploymentPass': 0 }), { 2026: 'abroad', 2028: 'back' }, 2031);
    expect(about(years).slice(1)).toEqual([
      '2029 Your partner leaves their job there and looks for work here.',
      '2029 Your partner looks for work and has not found any yet; about 0 of 100 people in their place find it within a year.',
      '2030 Your partner is still looking for work; about 0 of 100 people in their place find it within a year.',
      '2031 Your partner is still looking for work; about 0 of 100 people in their place find it within a year.',
    ]);
    expect(about(live(family, calm(there(0, 0)), { 2026: 'abroad' }, 2027))[0]).toBe('2027 Your partner leaves their job here and looks for work there.');
  });

  it('they find work as often as a reader without it', () => {
    const over = { 'jobFind.year': 50, 'jobFind.later': 20 } satisfies Over;
    const out = (who: 'reader' | 'partner') =>
      [1, 2, 4].map((n) => Array.from({ length: 1000 }, (_, k) => live({ ...family, age: 40, partnerAge: 40 }, calm({ ...over, 'act.back.pay': 0 }), { 2026: 'abroad', 2027: 'back' }, 2027 + n, `s${k}`).at(-1)!.view)
        .filter((v) => (who === 'reader' ? v.work.status === 'out' : v.people[0].does === 'out')).length / 1000);
    out('partner').forEach((v, k) => expect(Math.abs(v - 0.5 * 0.8 ** [0, 1, 3][k])).toBeLessThan(0.065));
    out('reader').forEach((v, k) => expect(Math.abs(v - 0.5 * 0.8 ** [0, 1, 3][k])).toBeLessThan(0.065));
  });

  it('is part of what a move costs', () => {
    const [{ view }] = live(family, calm(), {}, 2026);
    const [{ view: retired }] = live({ ...family, age: 70, work: 'retired', partnerAge: 50 }, calm(), {}, 2026);
    const [{ view: alone }] = live({}, calm(), {}, 2026);
    const [{ view: home }] = live({ ...family, partnerPay: 0 }, calm(), {}, 2026);
    expect(actionCosts('abroad', view, calm()).text).toContain("to move, your job and your partner's here, and distance");
    expect(actionCosts('abroad', retired, calm()).text).toContain("to move, your partner's job here, and distance");
    expect(actionCosts('abroad', retired, calm()).text).toContain('have work there within the first months');
    expect(actionCosts('abroad', alone, calm()).text).toContain('to move, your job here, and distance');
    expect(actionCosts('abroad', home, calm()).text).toContain('to move, your job here, and distance');
    expect(shortCosts('abroad', view, calm())).toContain(", your job here and your partner's, ");
    const abroad = live(family, calm({ 'act.abroad.job': 100 }), { 2026: 'abroad' }, 2027)[1].view;
    expect(actionCosts('back', abroad, calm()).text).toMatch(/, and your job and your partner's there\.$/);
    expect(shortCosts('back', abroad, calm())).toMatch(/, your job there and your partner's$/);
  });

  it('retirement age is told with a pension and without one', () => {
    const at = (partnerPay: number) => live({ ...family, age: 40, partnerAge: 62, partnerPay }, calm({ 'retire.ageMan': 65, 'retire.ageWoman2026': 65, 'retire.ageWoman2035': 65 })).flatMap((r) => r.events.filter((e) => e.kind === 'partnerRetired').map((e) => `${r.view.year} ${e.text}`));
    expect(at(0)).toEqual(['2029 Your partner reaches retirement age, and has no pension, because they had no income of their own.']);
    expect(at(900)[0]).toMatch(/^2029 Your partner reaches retirement age, and their pension is about €\d+ a month\.$/);
  });
});

describe('a month that goes from money left to short, or back', () => {
  it('is told in the year it shows, beside its cause', () => {
    const years = live({ age: 62, pay: 700, savings: 0, homePay: 150 }, calm({ 'retire.ageWoman2026': 65, 'retire.ageWoman2035': 65, 'pay.pensionShare': 40, 'pay.minimum': 100 }), {}, 2031);
    const n = years.findIndex((r) => r.events.some((e) => e.kind === 'retired'));
    expect(years[n - 1].view.money.left).toBeGreaterThan(0);
    const { left } = years[n].view.money;
    expect(left).toBeLessThan(-200);
    expect(texts(years[n])).toEqual([expect.stringMatching(/^You reach retirement age/), `You are now about ${eur(left)} short each month.`]);
    // What came of it is about the year that followed, and says so.
    expect(texts(years[n + 1])[0]).toMatch(/^Over the last year your savings ran out: you lived on about €\d+ a month less than basic costs, and you now owe about €[\d,]+\.$/);
    expect(years[n].events[1]).toMatchObject({ kind: 'balance', turning: true });
  });

  it('is one sentence with its cause in a year without other news, both ways', () => {
    const drop = live({ pay: 800, savings: 5000, homePay: 230 }, calm({ 'pay.growth30to44': -4, 'pay.minimum': 100 }), {}, 2030);
    const n = drop.findIndex((r) => r.view.money.left < -2.5);
    expect(n).toBeGreaterThan(1);
    expect(drop[n].events).toHaveLength(1);
    expect(texts(drop[n])[0]).toMatch(/^Your own income goes down by about €\d+ a month, and you are about €\d+ short each month\.$/);
    const rise = live({ pay: 700, savings: 50_000, homePay: 230 }, calm({ 'pay.growth30to44': 4, 'pay.minimum': 100 }), {}, 2032);
    const m = rise.findIndex((r) => r.view.money.left > 2.5);
    expect(rise[m].events.map((e) => e.kind)).toEqual(['balance']);
    expect(texts(rise[m])[0]).toMatch(/^Your own income goes up by about €\d+ a month, and you have about €\d+ left each month\.$/);
  });
});

it('a side business that costs money where nothing else comes in leaves no savings that nobody had', () => {
  const run = newRun(person(), calm(), 'x', false);
  expect(savingsAfter(run, 1000, -6000, 0, 2000, -300).savings).toBeLessThanOrEqual(0);
});

describe('children', () => {
  const hours = { 'child.hoursWoman': 20, 'child.olderShare': 40 } satisfies Over;
  const told = (children: number[], over: Over = {}, year = 2040) => live({ children, pay: 2500 }, calm({ ...hours, ...over }), {}, year);

  it('the hours that the youngest no longer takes are told at 7 and at 18', () => {
    const years = told([6]);
    expect(texts(years[1])).toEqual(['Your child turns 7, and you have about 12 more free hours a week, because children take less care from that age on.']);
    expect(years[1].view.free - years[0].view.free).toBeCloseTo(12, 8);
    expect(years[1].events[0]).toMatchObject({ kind: 'schoolStage', who: ['child1'] });
    expect(texts(years[12])).toEqual(['Your child turns 18, and you have about 8 more free hours a week, because no hours of care are counted from that age on.']);
  });

  it('only when it is the youngest at home, and once for two of the same age', () => {
    expect(all(told([6, 3], {}, 2027)).join()).not.toMatch(/turns 7/);
    expect(all(told([12, 6], {}, 2027)).join()).toMatch(/Your youngest child turns 7,/);
    expect(all(told([6, 6], {}, 2027)).join()).toMatch(/Your children turn 7,/);
    const three = told([12, 6, 6], {}, 2027)[1];
    expect(texts(three)[0]).toMatch(/^Your two youngest children turn 7,/);
    expect(three.events[0].who).toEqual(['child2', 'child3']);
  });

  it('two of the same age who do the same are told in one sentence, with both amounts together', () => {
    const over = { 'grown.study': 100, 'grown.studyYears': 1, 'grown.work19to24': 100, 'grown.work25to29': 100, 'cost.adult': 400, 'cost.child15to18': 30, 'grown.studyCost': 80, 'grown.homeCost': -20, 'grown.leave19to24': 0 } satisfies Over;
    const years = told([18, 18], over, 2028);
    expect(texts(years[1])).toContain('Your two children of 19 go on to study, and your costs go up by about €400 a month.');
    expect(years[1].events.find((e) => e.kind === 'childStudies')!.who).toEqual(['child1', 'child2']);
    expect(texts(years[2])).toContain('Your two children of 20 end their studies and start work, and your costs go down by about €800 a month.');
    expect(texts(told([18, 18, 18, 9], over, 2027)[1])).toContain('Your three children of 19 go on to study, and your costs go up by about €600 a month.');
  });

  it('one who paid in more than they cost says why it gets dearer when they leave', () => {
    const over = { 'grown.study': 0, 'grown.work19to24': 100, 'grown.work25to29': 100, 'grown.leave19to24': 100, 'grown.leave25to29': 100, 'cost.adult': 400, 'grown.homeCost': -30, 'rent.family': 0 } satisfies Over;
    expect(texts(told([22], over, 2027)[1])).toEqual(['Your child moves into a home of their own, and your costs go up by about €120 a month, because they paid in more than they cost.']);
    expect(texts(told([22], { ...over, 'grown.homeCost': 30 }, 2027)[1])).toEqual(['Your child moves into a home of their own, and your costs go down by about €120 a month.']);
  });
});

describe('a year in which pensions are not raised', () => {
  const frozen = calm({ 'pay.pensionFrozen': 100, 'cost.inflation': 5, 'little.money': 20 });
  const told = (c: Partial<Character>) => texts(live(c, frozen, {}, 2028)[2]);
  const retired = { age: 72, work: 'retired', savings: 50_000 } as const;

  it('says what the pension buys less, once', () => {
    expect(told({ ...retired, pay: 1050 })).toEqual(['Pensions are not raised this year, so after inflation yours buys about €50 a month less.']);
    expect(told({ ...retired, pay: 1050, partner: true, partnerAge: 72, partnerPay: 630 })).toEqual(["Pensions are not raised this year, so after inflation yours and your partner's together buy about €80 a month less."]);
    expect(told({ partner: true, partnerAge: 72, partnerPay: 630, pay: 1000 })).toEqual(["Pensions are not raised this year, so after inflation your partner's buys about €30 a month less."]);
  });

  it('says nothing when it touches neither of them', () => {
    expect(told({ ...retired, pay: 0 }).join()).not.toMatch(/Pensions/);
    expect(told({ pay: 1000 }).join()).not.toMatch(/Pensions/);
  });
});

describe('the daily help ends with the parent who had it', () => {
  /** Needs help from the start, and dies in the third year. */
  const needy = { ...CALM, ...COSTS, 'help.now85plus': 100, 'act.payCare.cost': 540, 'act.care.hoursNoJob': 9, 'act.care.hoursJob': 9, 'act.care.stopsWork': 0 } satisfies Over;
  const died = (c: Partial<Character>, choice: 'care' | 'payCare') => {
    const years = live({ age: 50, pay: 1500, savings: 60_000, parents: { mother: 106 }, ...c }, flatContext(needy), { 2026: choice });
    return years.find((r) => r.events.some((e) => e.kind === 'parentDied'))!;
  };

  it('paid for: the bill that ends is told, beside any home', () => {
    const year = died({}, 'payCare');
    expect(texts(year).slice(0, 2)).toEqual(['Your mother dies.', 'The daily help you paid for, about €540 a month, ends.']);
    expect(year.events[1].who).toEqual(['mother']);
  });

  it("in the parents' home the bill is not taken for a cost of the home, which goes up", () => {
    expect(texts(died({ home: 'parents' }, 'payCare')).slice(0, 3)).toEqual([
      'Your mother dies.',
      'The daily help you paid for, about €540 a month, ends.',
      "You go on living in the home that was your parents', and your costs go up by about €350 a month.",
    ]);
  });

  it('given: the hours that come free are told', () => {
    expect(texts(died({}, 'care')).slice(0, 2)).toEqual(['Your mother dies.', 'You no longer give daily help, and you have about 9 more free hours a week.']);
  });
});

describe('living with one parent', () => {
  it('they are told they live with that one, and with their parents when both live or nothing was said', () => {
    const who = (parents: Character['parents']) => {
      const [{ view }] = live({ age: 50, home: 'parents', parents }, calm(COSTS), {}, 2026);
      return [whoYouAre(view), inShort('home', view), actionWhy('moveOut', view, calm(COSTS), 2026).text].join(' ');
    };
    expect(who({ mother: 78 })).toBe('You are 50, work in an office, and live with your mother in Titan. With your mother Living with your mother costs you about €200 a month.');
    expect(who({ father: 'unknown' })).toContain('live with your father in Titan. With your father');
    for (const parents of [{ mother: 78, father: 80 }, undefined]) expect(who(parents)).toBe('You are 50, work in an office, and live with your parents in Titan. With parents Living with your parents costs you about €200 a month.');
  });
});

describe('the search for work after a move', () => {
  it('how long it took is told, for them and for their partner', () => {
    const slow = calm({ 'act.abroad.job': 0, 'jobFind.year': 90 });
    const back = ['s1', 's2', 's3', 's4', 's5', 's6'].flatMap((seed) => live({ age: 40, partner: true, partnerPay: 1000, savings: 90_000 }, slow, { 2027: 'abroad', 2030: 'back' }, 2031, seed).filter((r) => r.view.year === 2031));
    const said = back.flatMap(texts);
    expect(said.some((t) => /^You find work in .* after about (a month|\d+ months), for about /.test(t))).toBe(true);
    expect(said.some((t) => /^Your partner finds work after about (a month|\d+ months), for about /.test(t))).toBe(true);
  });
});
