import { biggestDifferences } from '../../src/sim/compare';
import { FUTURE_IDS } from '../../src/data/schema';
import { makeData } from '../ui/makeData';

describe('biggestDifferences', () => {
  it('sorts by spread, descending, and skips indicators missing in any future', () => {
    const d = makeData();
    // gdp is absent in managed; jobs is identical in all futures.
    const r = biggestDifferences(d, 'world', 2030, 10);
    expect(r.map((x) => x.indicator)).toEqual(['happiness', 'jobs']);
    expect(r[0].spread).toBeCloseTo(2 / 7.4, 6);
    expect(r[1].spread).toBe(0);
  });

  it('respects n', () => {
    const d = makeData();
    expect(biggestDifferences(d, 'world', 2030, 1)).toHaveLength(1);
    expect(biggestDifferences(d, 'world', 2030, 0)).toEqual([]);
  });

  it('skips an indicator that is zero in every future, and levels without data', () => {
    const d = makeData();
    for (const f of FUTURE_IDS) {
      d.futures[f].indicators.find((s) => s.indicator === 'happiness')!.values['2031'] = { value: 0, confidence: 'projection' };
    }
    expect(biggestDifferences(d, 'world', 2031, 10).map((x) => x.indicator)).not.toContain('happiness');
    expect(biggestDifferences(d, 'bucharest', 2030, 10).map((x) => x.indicator)).toEqual(['metro']);
    expect(biggestDifferences(d, 'romania', 2030, 10)).toEqual([]);
  });

  it('uses the largest absolute value as the denominator, so values straddling zero do not blow up', () => {
    const d = makeData();
    const set = (ind: string, vals: number[]) =>
      FUTURE_IDS.forEach((f, i) => {
        d.futures[f].indicators.find((s) => s.indicator === ind)!.values['2030'].value = vals[i];
      });
    set('happiness', [-10000, 0, 10500]); // mean 167 would give ~123; max|v| gives 20500 / 10500
    set('jobs', [100, 115, 130]); // about 30% different: 30 / 130
    const r = biggestDifferences(d, 'world', 2030, 2);
    expect(r.map((x) => x.indicator)).toEqual(['happiness', 'jobs']);
    expect(r[0].spread).toBeCloseTo(20500 / 10500, 9);
    expect(r[1].spread).toBeCloseTo(30 / 130, 9);
    expect(r[0].spread / r[1].spread).toBeLessThan(10);
    expect(r[0].spread).toBeLessThanOrEqual(2);
  });

  it('sorts a larger spread first', () => {
    const d = makeData();
    d.futures['ai-boom'].indicators.find((s) => s.indicator === 'jobs')!.values['2030'].value = 190;
    expect(biggestDifferences(d, 'world', 2030, 2).map((x) => x.indicator)).toEqual(['jobs', 'happiness']);
  });
});
