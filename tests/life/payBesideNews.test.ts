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
});
