import { biggestDifferences } from '../../src/sim/compare';
import { FUTURE_IDS } from '../../src/data/schema';
import { makeData } from '../ui/makeData';

describe('biggestDifferences', () => {
  it('sorts by spread, descending, and skips indicators missing in any future', () => {
    const d = makeData();
    // gdp is absent in managed; jobs is identical in all futures.
    const r = biggestDifferences(d, 'world', 2030, 10);
    expect(r.map((x) => x.indicator)).toEqual(['happiness', 'jobs']);
    expect(r[0].spread).toBeCloseTo(2 / 6.4, 6);
    expect(r[1].spread).toBe(0);
  });

  it('respects n', () => {
    const d = makeData();
    expect(biggestDifferences(d, 'world', 2030, 1)).toHaveLength(1);
    expect(biggestDifferences(d, 'world', 2030, 0)).toEqual([]);
  });

  it('skips a year where a value is missing, and an indicator whose mean is zero', () => {
    const d = makeData();
    // gdp: give managed a series too, then 2030 is missing in ai-boom only.
    for (const f of FUTURE_IDS) {
      const h = d.futures[f].indicators.find((s) => s.indicator === 'happiness')!;
      h.values['2031'] = { value: f === 'ai-boom' ? -1 : f === 'fractured' ? 0 : 1, confidence: 'projection' };
    }
    expect(biggestDifferences(d, 'world', 2031, 10).map((x) => x.indicator)).not.toContain('happiness');
    expect(biggestDifferences(d, 'bucharest', 2030, 10).map((x) => x.indicator)).toEqual(['metro']);
    expect(biggestDifferences(d, 'romania', 2030, 10)).toEqual([]);
  });

  it('sorts a larger spread first', () => {
    const d = makeData();
    d.futures['ai-boom'].indicators.find((s) => s.indicator === 'jobs')!.values['2030'].value = 190;
    expect(biggestDifferences(d, 'world', 2030, 2).map((x) => x.indicator)).toEqual(['jobs', 'happiness']);
  });
});
