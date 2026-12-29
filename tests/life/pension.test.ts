// @vitest-environment node
// A pension from two countries: one part for the years worked here, one for the years worked abroad.
import { describe, expect, it } from 'vitest';
import type { Year } from '../../src/data/schema';
import { liveTo } from '../../src/life/engine';
import type { Character, Choices, LifeContext, YearRecord } from '../../src/life/types';
import { CALM, TEST_VALUES, flatContext, person } from './testNumbers';

const mid = (id: keyof typeof TEST_VALUES) => TEST_VALUES[id][1];
/** Everyone finds work there, and work after coming back pays what it did before. */
const ABROAD = { ...CALM, 'act.abroad.job': 100, 'act.back.pay': 0 };
const calm = (over: Parameters<typeof flatContext>[0] = {}) => flatContext({ ...ABROAD, ...over });
/** A man retires at 65, so at the end of 2032 here. */
const him: Partial<Character> = { gender: 'man', age: 59, pay: 1500, savings: 60000 };
const live = (c: Partial<Character>, ctx: LifeContext, choices: Choices = {}, year: Year = 2040) => liveTo({ character: person(c), seed: 'x' }, ctx, choices, year);
const retired = (years: YearRecord[]) => years.find((r) => r.view.work.status === 'retired')!;
const share = mid('pay.pensionShare') / 100;
const each = mid('pay.pensionYearAbroad') / 100;
const full = mid('pay.pensionYears');
const told = (r: YearRecord) => r.events.find((e) => e.kind === 'retired')!;

describe('a pension from two countries', () => {
  it('never abroad: the share of the last pay, nothing taken off, also after years without work', () => {
    const stayed = retired(live(him, calm()));
    expect(stayed.view.work.pay).toBeCloseTo(1500 * share, 6);
    expect(told(stayed).text).not.toContain('abroad');
    const out = retired(live({ ...him, work: 'looking', pay: 0 }, calm({ 'jobFind.year': 0, 'jobFind.over50': 0 })));
    const same = retired(live({ ...him, work: 'looking', pay: 0 }, calm({ 'jobFind.year': 0, 'jobFind.over50': 0, 'pay.pensionYears': 10 })));
    expect(same.view.work.pay).toBeCloseTo(out.view.work.pay, 8);
  });

  it('three years of work there take three years off here and add their own part', () => {
    const years = live(him, calm(), { 2026: 'abroad', 2029: 'back' });
    const there = years.slice(1, 4).map((r) => r.view.work.pay);
    expect(years.slice(1, 4).every((r) => r.view.abroad && r.view.work.status === 'working')).toBe(true);
    const r = retired(years);
    const foreign = there.reduce((sum, pay) => sum + pay * each, 0);
    expect(r.view.work.pay).toBeCloseTo((1500 * share * (full - 3)) / full + foreign, 6);
    const { text, refs } = told(r);
    expect(text).toContain(`€${Math.round(foreign / 10) * 10} of it from work abroad`);
    for (const number of ['pay.pensionYears', 'pay.pensionYearAbroad', 'act.abroad.typicalPay']) expect(refs).toContainEqual({ number });
  });

  it('whoever retires abroad gets both parts as well', () => {
    const years = live(him, calm(), { 2030: 'abroad' });
    const r = retired(years);
    expect(r.view.abroad).toBe(true);
    // Worked from the year of the move to the one they retire in.
    const n = years.indexOf(r) - 4;
    expect(n).toBeGreaterThan(1);
    const pay = years[5].view.work.pay;
    // The Romanian part goes by the last pay here, not by the higher one there.
    expect(r.view.work.pay).toBeCloseTo((1500 * share * (full - n)) / full + n * pay * each, 6);
  });

  it('years abroad without work bring nothing and take nothing', () => {
    const jobless = calm({ 'act.abroad.job': 0, 'jobFind.year': 0, 'jobFind.over50': 0, 'jobFind.later': 0 });
    const years = live(him, jobless, { 2028: 'abroad' });
    expect(years.slice(3, 6).every((r) => r.view.abroad && r.view.work.status === 'out')).toBe(true);
    const r = retired(years);
    expect(r.view.work.pay).toBeCloseTo(1500 * share, 6);
    expect(told(r).text).not.toContain('from work abroad');
  });

  it('stopping work because of an illness: the Romanian part starts then, the part from abroad at retirement age', () => {
    const after = live({ ...him, age: 57 }, calm({ 'illness.60plus': 100, 'illness.stopWork': 100, 'illness.women': 1, 'illness.airPass': 0 }), { 2026: 'abroad' });
    const stop = after.find((r) => r.events.some((e) => e.kind === 'stoppedWork'))!;
    const n = after.indexOf(stop);
    expect(n).toBeGreaterThan(1);
    const here = (1500 * share * (full - n)) / full;
    expect(stop.view.work.pay).toBeCloseTo(here, 6);
    expect(stop.events.find((e) => e.kind === 'stoppedWork')!.text).toBe(`You stop working because of your illness, and get about €${Math.round(here / 10) * 10} a month.`);
    expect(retired(after).view.work.pay).toBeCloseTo(here + n * after[1].view.work.pay * each, 6);
    expect(told(retired(after)).text).toContain('of it from work abroad');
  });

  it('more years there than a career here leave no Romanian part, never less than none', () => {
    const years = live(him, calm({ 'pay.pensionYears': 2 }), { 2026: 'abroad' });
    const pay = years[1].view.work.pay;
    const n = years.indexOf(retired(years));
    expect(retired(years).view.work.pay).toBeCloseTo(n * pay * each, 6);
  });

  it('a pension someone already has is not changed by moving', () => {
    const c: Partial<Character> = { age: 70, work: 'retired', pay: 800, savings: 60000 };
    for (const r of live(c, calm(), { 2026: 'abroad', 2031: 'back' })) expect(r.view.work.pay).toBeCloseTo(800, 8);
  });

  it('a year without a rise in Romania makes only the Romanian part smaller', () => {
    const over = { 'pay.pensionFrozen': 100, 'cost.inflation': 5 };
    const years = live(him, calm(over), { 2026: 'abroad', 2029: 'back' });
    const foreign = years.slice(1, 4).reduce((sum, r) => sum + r.view.work.pay * each, 0);
    const pensions = years.filter((r) => r.view.work.status === 'retired').map((r) => r.view.work.pay - foreign);
    expect(pensions.length).toBeGreaterThan(3);
    pensions.slice(1).forEach((p, k) => expect(p).toBeCloseTo(pensions[k] / 1.05, 6));
  });

  it("the partner's years abroad count the same way", () => {
    const c: Partial<Character> = { gender: 'woman', age: 57, partner: true, partnerPay: 1500, savings: 60000 };
    const at = (choices: Choices) => live(c, calm(), choices)[14].view.household.partnerPay;
    const years = live(c, calm(), { 2026: 'abroad', 2028: 'back' });
    const there = years.slice(1, 3).map((r) => r.view.household.partnerPay);
    expect(at({})).toBeCloseTo(1500 * share, 6);
    expect(at({ 2026: 'abroad', 2028: 'back' })).toBeCloseTo((1500 * share * (full - 2)) / full + (there[0] + there[1]) * each, 6);
  });
});
