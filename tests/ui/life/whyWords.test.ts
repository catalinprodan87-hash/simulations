// "Why?" in words: the numbers shown must be honest on their own and fit each other after rounding.
import { liveTo, oddsNow } from '../../../src/life/engine';
import type { Why, WhyStep } from '../../../src/life/types';
import { aboutEvent, aboutOdds, barOf, countsOf, largestOf, shareWords, stepWords, tellWhy, timesOf } from '../../../src/ui/life/whyWords';
import { anyone, choicesOf } from '../../life/anyone';
import { realContext } from './realNumbers';

const step = (what: string, times: number, from: WhyStep['from'] = 'you'): WhyStep => ({ what, times, from, refs: [{ number: 'jobLoss.base' }] });
const why = (usual: number, steps: WhyStep[] = [], over: Partial<Why> = {}): Why => ({ usual, who: 'employees of 30 to 49', refs: [], steps, chance: steps.reduce((p, s) => p * s.times, usual), ...over });
const job = aboutOdds('loseJob');

describe('counted in people', () => {
  it('of 100 where that says enough, else of more', () => {
    expect(countsOf(1, 2.04)).toEqual({ of: 100, counts: [1, 2] });
    expect(countsOf(55, 48.3)).toEqual({ of: 100, counts: [55, 48] });
    expect(countsOf(0.3, 0.6)).toEqual({ of: 1000, counts: [3, 6] });
    // Of 100 these would read as twice as likely, and it is 1.3 times.
    expect(countsOf(1.2, 1.56)).toEqual({ of: 1000, counts: [12, 16] });
    expect(countsOf(0.072, 0.078)).toEqual({ of: 10_000, counts: [7, 8] });
  });
  it('never 0, and never everybody unless it is', () => {
    expect(countsOf(0.004)).toEqual({ of: 100_000, counts: [4] });
    expect(countsOf(99.7).counts[0]).toBeLessThan(countsOf(99.7).of);
    expect(countsOf(100)).toEqual({ of: 100, counts: [100] });
  });
});

describe('words for a share', () => {
  it('of 100 from 2%, and "1 in" or "in" below it', () => {
    expect(shareWords(2)).toEqual(['2 of 100']);
    expect(shareWords(1.99)).toEqual(['1 in 50']);
    expect(shareWords(1)).toEqual(['1 in 100']);
    expect(shareWords(0.5)).toEqual(['1 in 200']);
    expect(shareWords(0.3)).toEqual(['3 in 1,000']);
    expect(shareWords(0.004)).toEqual(['1 in 25,000']);
    // Where "in 1,000" would be off by more than a tenth: "1 in" a round number.
    expect(shareWords(0.17)).toEqual(['1 in 590']);
    expect(shareWords(0.072)).toEqual(['1 in 1,400']);
    expect(shareWords(0)).toEqual(['0 of 100']);
  });
  it('shares told together are told the same way', () => {
    expect(shareWords(0.5, 1)).toEqual(['1 in 200', '1 in 100']);
    expect(shareWords(0.5, 0.6)).toEqual(['5 in 1,000', '6 in 1,000']);
    expect(shareWords(1, 40)).toEqual(['1 in 100', '40 of 100']);
    expect(shareWords(1, 2.4)).toEqual(['10 in 1,000', '24 in 1,000']);
    expect(shareWords(0.17, 0.51)).toEqual(['1 in 590', '1 in 200']);
    expect(shareWords(3, 6)).toEqual(['3 of 100', '6 of 100']);
  });
  it('about a third where it is near one', () => {
    expect([31.4, 31.6, 100 / 3, 34.4, 34.6].map((v) => shareWords(v)[0])).toEqual(['31 of 100', 'a third', 'a third', 'a third', '35 of 100']);
    expect(tellWhy(why(33, [step('a', 1.5)]), job, 'in 2031').usual).toBe('Usually about a third of employees of 30 to 49 in a year.');
    expect(tellWhy(why(33, [step('a', 1.01)]), job, 'in 2031').own).toBe('For people like you in 2031: also about a third.');
  });
});

describe('of many steps', () => {
  it('the five that change the chance most, up or down', () => {
    const steps = [1.1, 3, 0.9, 0.25, 1.5, 1.2, 0.5].map((times) => ({ times }));
    expect([...largestOf(steps)].map((s) => s.times)).toEqual([0.25, 3, 0.5, 1.5, 1.2]);
    expect(largestOf(steps.slice(0, 3)).size).toBe(3);
  });
});

describe('a step', () => {
  it('says up or down in words, with its number', () => {
    expect(stepWords(2.419)).toBe('More likely: 2.4 times');
    expect(stepWords(0.668)).toBe('Less likely: 0.67 times');
    expect(stepWords(1.04)).toBe('A little more likely: 1.04 times');
    expect(stepWords(0.98)).toBe('A little less likely: 0.98 times');
    expect([1.999, 2.004, 12.3, 0.05].map(timesOf)).toEqual(['2', '2', '12', '0.05']);
  });
  it('twice and half as likely are bars of one length, and the largest one fits', () => {
    expect(barOf(2, [2])).toBeCloseTo(barOf(0.5, [0.5]), 9);
    expect(barOf(4, [4])).toBeCloseTo(100, 9);
    expect(barOf(8, [8, 2])).toBeCloseTo(100, 9);
    expect(barOf(2, [8, 2])).toBeCloseTo(100 / 3, 9);
  });
});

describe('told', () => {
  it('usual, own, the steps by where they come from, and all of them together', () => {
    const told = tellWhy(why(1, [step('unemployment this year', 1.2, 'world'), step('often argue', 2.4), step('a course', 0.7, 'choice')]), job, 'in 2031');
    expect(told.usual).toBe('Usually about 1 in 100 employees of 30 to 49 in a year.');
    expect(told.own).toBe('For people like you in 2031: about 1 in 50.');
    expect(told.groups.map((g) => g.from)).toEqual(['you', 'world', 'choice']);
    expect(told.all).toBe('All together: 2 times the usual chance.');
    expect(told.held).toBeUndefined();
  });
  it('nothing told: only the usual rate', () => {
    expect(tellWhy(why(1), job, 'in 2031')).toEqual({ usual: expect.any(String), own: undefined, groups: [] });
  });
  it('steps that round to 1 are not shown, but what they come to together is', () => {
    const told = tellWhy(why(10, [step('a', 1.004), step('b', 1.004), step('c', 1.004), step('d', 2)]), job, 'in 2031');
    expect(told.groups.flatMap((g) => g.steps.map((s) => s.what))).toEqual(['d']);
    expect(timesOf(told.rest!.times)).toBe('1.01');
    expect(told.rest!.refs).toHaveLength(3);
    expect(tellWhy(why(10, [step('a', 1.004), step('d', 2)]), job, 'in 2031').rest).toBeUndefined();
  });
  it('the same number says so, and a chance held at the limit too', () => {
    expect(tellWhy(why(40, [step('a', 1.01)]), job, 'in 2031').own).toBe('For people like you in 2031: also about 40 of 100.');
    expect(tellWhy(why(80, [step('a', 1.5)], { chance: 98 }), job, 'in 2031').held).toBe('The game counts no such chance as sure, so it stops at 98 of 100.');
  });
  it('two at once, and where the model stops', () => {
    expect(tellWhy(why(0.03, [], { who: 'a mother and a father of these ages, both in one year' }), aboutEvent({ kind: 'parentDied', who: ['mother', 'father'] }), 'in 2031').usual)
      .toBe('Usually about 1 in 3,300, for a mother and a father of these ages, both in one year.');
    expect(tellWhy(why(100, [], { who: 'people of 109, because no life here goes on past 109' }), aboutEvent({ kind: 'parentDied', who: ['mother'] }), 'in 2031')).toEqual({ usual: 'No life here goes on past 109.', groups: [] });
  });
});

describe('over many real lives', () => {
  it('every number fits the others, every chance has its own words, and none is said of a person', () => {
    const ctx = realContext('fractured');
    let seen = 0;
    const check = (w: Why, about: ReturnType<typeof aboutOdds>, at: string) => {
      const told = tellWhy(w, about, 'in 2031');
      const all = [told.usual, told.own ?? '', told.all ?? '', told.held ?? ''].join(' ');
      expect(all, at).not.toMatch(/undefined|NaN|you will|\b0 of|you are|risk/i);
      expect(about.what, at).not.toBe('this');
      seen++;
      if (told.held || !told.own) return;
      const { counts: [a, b] } = countsOf(w.usual, w.chance);
      const shown = told.groups.flatMap((g) => g.steps).reduce((p, s) => p * Number(timesOf(s.times)), told.rest ? Number(timesOf(told.rest.times)) : 1);
      expect(Math.abs((a * shown) / b - 1), `${at}: ${all} ${shown}`).toBeLessThan(0.2);
      if (!told.all || told.all.includes('the same')) return;
      // A low mood goes by nine circumstances: then the rounding of all of them, and of what they come to, may be more.
      const together = Number(/together: ([\d.]+)/.exec(told.all)![1]);
      const rounding = [together, ...told.groups.flatMap((g) => g.steps.map((s) => s.times))].reduce((sum, t) => sum + (t >= 10 ? 0.5 : t >= 2 ? 0.05 : 0.005) / t, 0);
      expect(Math.abs(shown / together - 1), at).toBeLessThan(Math.max(0.04, rounding));
    };
    for (let k = 0; k < 150; k++) {
      const life = { character: anyone(`w${k}`), seed: `w${k}` };
      const choices = choicesOf(life, ctx);
      for (const r of liveTo(life, ctx, choices, 2040)) for (const e of r.events) if (e.why) check(e.why, aboutEvent(e), `w${k} ${r.view.year} ${e.text}`);
      for (const y of [2026, 2032]) for (const o of oddsNow(life, ctx, choices, y)) check(o.why, aboutOdds(o.id), `w${k} ${y} ${o.id}`);
    }
    expect(seen).toBeGreaterThan(1000);
  });
});
