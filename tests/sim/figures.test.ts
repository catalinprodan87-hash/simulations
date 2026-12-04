import { describe, expect, it } from 'vitest';
import type { PopulationMix } from '../../src/data/schema';
import { LEVEL_BOUNDS, drift, figureCount, generateFigures } from '../../src/sim/figures';

const shares = {
  ageBands: { '0-17': 20, '18-29': 15, '30-44': 25, '45-59': 20, '60+': 20 },
  jobFamilies: { child: 20, student: 5, retired: 20, office: 25, trades: 30 },
  moods: { low: 30, ok: 50, good: 20 },
};
const mix: PopulationMix[] = (['world', 'romania', 'bucharest'] as const).map((level) => ({
  level,
  years: { '2030': shares, '2031': { ...shares, moods: { low: 10, ok: 40, good: 50 } } },
}));

describe('figureCount', () => {
  it('caps phones at 2,000 and gives desktops 3,500', () => {
    expect(figureCount(390)).toBe(2000);
    expect(figureCount(767)).toBe(2000);
    expect(figureCount(768)).toBe(3500);
    expect(figureCount(1280)).toBe(3500);
  });
});

describe('generateFigures', () => {
  it('is deterministic for the same seed', () => {
    expect(generateFigures(mix, 'romania', 2030, 500, 7)).toEqual(generateFigures(mix, 'romania', 2030, 500, 7));
  });

  it('matches the age-band shares within 2 percentage points', () => {
    const figs = generateFigures(mix, 'world', 2030, 2000, 1);
    expect(figs).toHaveLength(2000);
    for (const [band, share] of Object.entries(shares.ageBands)) {
      const pct = (figs.filter((f) => f.ageBand === band).length / figs.length) * 100;
      expect(Math.abs(pct - share)).toBeLessThanOrEqual(2);
    }
  });

  it('puts every figure inside its level bounding box', () => {
    for (const level of ['world', 'romania', 'bucharest'] as const) {
      const [[w, s], [e, n]] = LEVEL_BOUNDS[level];
      for (const f of generateFigures(mix, level, 2030, 1000, 3)) {
        expect(f.lngLat[0]).toBeGreaterThanOrEqual(w);
        expect(f.lngLat[0]).toBeLessThanOrEqual(e);
        expect(f.lngLat[1]).toBeGreaterThanOrEqual(s);
        expect(f.lngLat[1]).toBeLessThanOrEqual(n);
      }
    }
  });

  it('gives children the "child" job and never gives adults that job', () => {
    for (const f of generateFigures(mix, 'bucharest', 2030, 1000, 5)) {
      expect(f.jobFamily === 'child').toBe(f.ageBand === '0-17');
      if (f.ageBand === '18-29' || f.ageBand === '30-44') expect(f.jobFamily).not.toBe('retired');
    }
  });

  it('matches the job shares within 2 points, giving "retired" to the oldest and "student" to the youngest first', () => {
    const real = {
      ageBands: { '0-17': 18, '18-29': 11.5, '30-44': 19, '45-59': 22, '60+': 29.5 },
      jobFamilies: { child: 18, student: 5, unemployed: 3, retired: 27.5, home: 7, trades: 13, office: 12.5, care: 14 },
      moods: { ok: 100 },
    };
    const figs = generateFigures([{ level: 'romania', years: { '2030': real } }], 'romania', 2030, 3500, 4);
    for (const [job, share] of Object.entries(real.jobFamilies)) {
      const pct = (figs.filter((f) => f.jobFamily === job).length / figs.length) * 100;
      expect(Math.abs(pct - share), job).toBeLessThanOrEqual(2);
    }
    const retired = figs.filter((f) => f.jobFamily === 'retired');
    expect(retired.every((f) => f.ageBand === '60+' || f.ageBand === '45-59')).toBe(true);
    expect(retired.filter((f) => f.ageBand === '60+').length / retired.length).toBeGreaterThan(0.9);
    const students = figs.filter((f) => f.jobFamily === 'student');
    expect(students.every((f) => f.ageBand === '18-29')).toBe(true);
  });

  it('keeps the crowd in place across years while its mood changes', () => {
    const a = generateFigures(mix, 'romania', 2030, 800, 9);
    const b = generateFigures(mix, 'romania', 2031, 800, 9);
    expect(b.map((f) => f.lngLat)).toEqual(a.map((f) => f.lngLat));
    const good = (fs: typeof a) => fs.filter((f) => f.mood === 'good').length / fs.length;
    expect(good(b)).toBeGreaterThan(good(a) + 0.15);
  });

  it('returns no figures when the level or year has no mix', () => {
    expect(generateFigures(mix, 'world', 2039, 100, 1)).toEqual([]);
    expect(generateFigures([], 'world', 2030, 100, 1)).toEqual([]);
  });
});

describe('drift', () => {
  it('moves a point gently, never further than the amplitude', () => {
    const p: [number, number] = [26.1, 44.4];
    for (const t of [0, 500, 1234, 9999]) {
      const [x, y] = drift(p, 17, t, 0.01);
      expect(Math.abs(x - p[0])).toBeLessThanOrEqual(0.01);
      expect(Math.abs(y - p[1])).toBeLessThanOrEqual(0.01);
    }
    expect(drift(p, 17, 1000, 0.01)).not.toEqual(drift(p, 17, 3000, 0.01));
  });
});
