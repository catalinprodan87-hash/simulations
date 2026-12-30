// @vitest-environment node
// A year's pay rise is told beside other news too, so that nobody takes it for the effect of that news.
import { describe, expect, it } from 'vitest';
import { liveTo } from '../../src/life/engine';
import type { ActionId } from '../../src/life/numbers';
import type { Character } from '../../src/life/types';
import { CALM, flatContext, person } from './testNumbers';

/** Pay grows by 10% a year for both, and a change counts from €85 a month. */
const grows = flatContext({ ...CALM, 'pay.growth30to44': 10, 'pay.growth45plus': 10, 'little.money': 85, 'act.save.keepsUp': 100, 'act.save.cut': -4, 'act.fourday.works': 100, 'act.abroad.job': 100 });
const events = (id: ActionId | undefined, over: Partial<Character> = {}) =>
  liveTo({ character: person({ age: 36, pay: 2000, partner: true, partnerPay: 1000, home: 'rent', savings: 20_000, ...over }), seed: 'x' }, grows, id ? { 2026: id } : {}, 2027)[1].events;

describe('an income that changes in a year with other news', () => {
  it('is told beside a budget, for each of the two', () => {
    const told = events('save');
    expect(told.map((e) => [e.kind, e.text])).toEqual([
      ['action', 'You keep a budget, and basic costs are about 4% lower.'],
      ['income', 'Your own income goes up by about €200 a month.'],
      ['income', "Your partner's income goes up by about €100 a month."],
    ]);
    expect(told.every((e) => !e.turning && e.refs.length > 0)).toBe(true);
  });

  it('is left out when it is less than what counts', () => {
    expect(events('save', { pay: 800, partnerPay: 700 }).map((e) => e.kind)).toEqual(['action']);
  });

  it('is not told twice when the news says what the income is', () => {
    const texts = events('fourday').map((e) => e.text);
    expect(texts[0]).toMatch(/^You work four days a week/);
    expect(texts.slice(1)).toEqual(["Your partner's income goes up by about €100 a month."]);
    expect(events('abroad').some((e) => e.kind === 'income')).toBe(false);
  });

  it('stays the one sentence of a year without news', () => {
    expect(events(undefined).map((e) => e.kind)).toEqual(['quiet']);
  });

  const about = (text: string) => Number(/€([\d,]+)/.exec(text)![1].replaceAll(',', ''));
  const ill = (payGrowth: number, loss: number, over: Partial<Character> = {}) => {
    const ctx = flatContext({ ...CALM, 'illness.30to44': 100, 'illness.payLoss': -loss, 'illness.stopWork': 0, 'jobFind.year': 0, 'jobFind.later': 0, 'pay.growth30to44': payGrowth, 'little.money': 85 });
    return liveTo({ character: person({ age: 36, pay: 2000, savings: 20_000, ...over }), seed: 'x' }, ctx, {}, 2027);
  };

  it('an illness is told by what it takes off the pay, also when the pay still rises', () => {
    const [before, after] = ill(10, 5);
    // 10% more, then 5% less: more than the year before, so nothing may say that it goes down.
    expect(after.view.work.pay).toBeCloseTo(2090, 6);
    expect(after.view.work.pay).toBeGreaterThan(before.view.work.pay);
    expect(after.events.map((e) => e.text)).toEqual([
      'You fall ill with a long-lasting illness that limits daily life, which takes about €110 a month off your pay.',
      'In all, your own income goes up by about €90 a month.',
    ]);
    expect(after.events[1].refs).toEqual(expect.arrayContaining([{ number: 'illness.payLoss' }, { number: 'pay.growthPass' }]));
    // One in ten loses no pay at all.
    expect(ill(0, 0)[1].events.map((e) => e.text)).toEqual(['You fall ill with a long-lasting illness that limits daily life.']);
    expect(ill(0, 5, { work: 'looking', pay: 0 })[1].events.find((e) => e.kind === 'ill')!.text).not.toContain('pay');
  });

  it("names what really moves a partner's income: a benefit that ends, a birth, life abroad", () => {
    const partner = (over: Parameters<typeof flatContext>[0], choice: ActionId | undefined, year: 2027 | 2028, who: Partial<Character> = {}) => {
      const years = liveTo({ character: person({ age: 30, pay: 2000, partner: true, partnerPay: 1500, savings: 30_000, ...who }), seed: 'x' }, flatContext({ ...CALM, 'little.money': 85, ...over }), choice ? { [year - 1]: choice } : {}, year);
      const [a, b] = years.slice(-2).map((r) => r.view.household.partnerPay);
      const said = years.at(-1)!.events.find((e) => e.text.startsWith("Your partner's income"))!;
      expect(about(said.text)).toBeCloseTo(Math.abs(b - a), -1);
      return { said, by: b - a, refs: said.refs.flatMap((r) => ('number' in r ? [r.number] : [])) };
    };
    // They lose the job in the first year and find none; the benefit stops in the second.
    const ended = partner({ 'jobLoss.base': 100, 'jobFind.year': 0, 'jobFind.later': 0, 'pay.benefitMonths': 12 }, undefined, 2028, { work: 'retired', age: 60, pay: 900 });
    expect(ended.by).toBeLessThan(-85);
    expect(ended.refs).toEqual(expect.arrayContaining(['pay.benefit', 'pay.benefitMonths']));
    expect(ended.refs).not.toContain('pay.growthPass');
    // The mother's pay falls after a birth; here she is the partner.
    const born = partner({ 'conceive.30to34': 100, 'child.payWoman': -20, 'child.payMan': 0 }, 'child', 2027, { gender: 'man' });
    expect(born.by).toBeCloseTo(-300, 6);
    expect(born.refs).toContain('child.payWoman');
    expect(born.refs).not.toContain('child.payMan');
    // Pay in western Europe grows by its own number.
    const abroad = liveTo({ character: person({ age: 36, pay: 2000, savings: 30_000 }), seed: 'x' }, flatContext({ ...CALM, 'act.abroad.job': 100, 'act.abroad.payGrowth': 10 }), { 2026: 'abroad' }, 2028).at(-1)!;
    const own = abroad.events.find((e) => e.text.startsWith('Your own income goes up'))!;
    expect(own.refs).toEqual(expect.arrayContaining([{ number: 'act.abroad.payGrowth' }, { number: 'act.abroad.payPass' }]));
  });
});
