// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aroundAverage, drawn, luck, luckOf, newSeed, quantile } from '../../src/life/luck';
import type { LifeNumber } from '../../src/data/schema';
import { FUTURE_IDS } from '../../src/data/schema';
import { cityWorld, lifeContext } from '../../src/life/world';
import { testLifeData, testSim } from './testNumbers';

const n = (low: number, mid: number, high: number) => ({ id: 'cost.savedShare', low, mid, high, confidence: 'estimate', note: 'x' }) as LifeNumber;
const N = 20000;

describe('luck', () => {
  it('gives the same number for the same seed, event and year, and only then', () => {
    expect(luck('a', 'ill', 2030)).toBe(luck('a', 'ill', 2030));
    expect(luckOf('a')('ill', 2030)).toBe(luck('a', 'ill', 2030));
    const others = [luck('b', 'ill', 2030), luck('a', 'job', 2030), luck('a', 'ill', 2031)];
    others.forEach((o) => expect(o).not.toBe(luck('a', 'ill', 2030)));
  });

  it('is spread evenly over seeds and years, and one event says nothing about another', () => {
    const tenths = Array(10).fill(0);
    let both = 0;
    for (let k = 0; k < N; k++) {
      const a = luck(`h${k % 1000}`, 'jobLoss', 2027 + Math.floor(k / 1000));
      const b = luck(`h${k % 1000}`, 'illness', 2027 + Math.floor(k / 1000));
      tenths[Math.floor(a * 10)]++;
      if (a < 0.2 && b < 0.2) both++;
    }
    tenths.forEach((t) => expect(Math.abs(t / N - 0.1)).toBeLessThan(4 * Math.sqrt((0.1 * 0.9) / N)));
    expect(Math.abs(both / N - 0.04)).toBeLessThan(4 * Math.sqrt((0.04 * 0.96) / N));
  });

  it('puts 10% of people below low, half below the middle and 90% below high', () => {
    const v = n(10, 35, 80);
    [[0.1, 10], [0.5, 35], [0.9, 80]].forEach(([u, x]) => expect(quantile(v, u)).toBeCloseTo(x, 4));
    expect(quantile(v, 0)).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(quantile(v, 1))).toBe(true);
    expect(quantile(n(-10, -5, -1), 0.9999)).toBeLessThanOrEqual(0);
  });

  it('a spread around the average has an average of zero, however lopsided', () => {
    let sum = 0;
    for (let k = 0; k < N; k++) sum += aroundAverage(n(-6, 0, 20), (k + 0.5) / N);
    expect(Math.abs(sum / N)).toBeLessThan(0.1);
  });

  it('draws only the numbers that differ between people', () => {
    const v = n(10, 35, 80);
    expect(drawn(v, 'jobLoss.base', 'a')).toBe(35);
    expect(drawn(v, 'cost.savedShare', 'a')).not.toBe(drawn(v, 'cost.savedShare', 'b'));
    expect(newSeed()).not.toBe(newSeed());
  });
});

describe('what a future gives the model', () => {
  it('reads 15 values of every city number in all futures', () => {
    FUTURE_IDS.forEach((f) => {
      const { future, ...rest } = cityWorld(testSim, f);
      expect(future).toBe(f);
      Object.values(rest).forEach((s) => expect(s).toHaveLength(15));
    });
  });

  it('names a missing indicator and a missing number', () => {
    const sim = structuredClone(testSim);
    sim.futures.managed.indicators = sim.futures.managed.indicators.filter((s) => s.indicator !== 'avgRentEur');
    expect(() => cityWorld(sim, 'managed')).toThrow(/avgRentEur/);
    const life = testLifeData();
    life.numbers = life.numbers.filter((x) => x.id !== 'pay.office' && x.id !== 'act.course.pay');
    expect(() => lifeContext(testSim, life, 'managed')).toThrow('life numbers missing: pay.office, act.course.pay');
    life.droppedActions = [{ id: 'course', reason: 'No data.' }];
    expect(() => lifeContext(testSim, life, 'managed')).toThrow('life numbers missing: pay.office');
  });
});
