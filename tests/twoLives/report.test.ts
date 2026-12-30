// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LOOK_AGAIN, measureAnswers, measureLives, writeReport } from '../../scripts/two-lives-report';
import { MOMENTS } from '../../src/twoLives/schema';
import { makeTwoLives } from './makeTwoLives';

const LIVES = 20; // for each of the 2,048 combinations of answers

describe('the evidence report', () => {
  const data = makeTwoLives();
  const report = measureLives(data, LIVES);

  it('equal data: both places tie and nothing stands out', () => {
    expect(report).toMatchObject({ villageBetter: 0, bucharestBetter: 0, lookAgain: [] });
    expect(report.meanAverage.village).toBeCloseTo(report.meanAverage.bucharest, 10);
    expect(report.answers).toHaveLength(MOMENTS.length * 2 * 2);
    expect(report.bySetting).toHaveLength(4);
  });

  it('counts how often an answer goes badly and well by its chances', () => {
    for (const row of measureAnswers(data)) {
      expect(Math.abs(row.badly - 50)).toBeLessThan(2);
      expect(Math.abs(row.well - 50)).toBeLessThan(2);
      expect(Math.abs(row.betterThanOther - 25)).toBeLessThan(2); // high while the other is low; otherwise a tie
      expect(row.meanEffect).toBeCloseTo((row.well * 18 - row.badly * 12) / 100 / 3, 1); // the mean of the three measures
    }
  });

  it('tells a clear difference from a hair', () => {
    const rows = measureAnswers(makeTwoLives((d) => d.moments[2].options[0].village.outcomes.forEach((o) => (o.effects = [o.effects[0] + 0.5, o.effects[1], o.effects[2]]))));
    const tell = rows.find((a) => a.id === 'sad' && a.place === 'village' && a.option === 0)!;
    expect(Math.abs(tell.betterThanOther - 75)).toBeLessThan(2); // a sixth of a point settles every tie
    expect(Math.abs(tell.clearlyBetter - 25)).toBeLessThan(2);
  });

  it('shows how the places compare from other starting levels', () => {
    expect(report.otherStarts.map((s) => s.name)).toEqual(['As in the game', 'As measured, without equal income', 'Without closer neighbours in the village']);
    expect(report.otherStarts[1].bucharestBetter).toBe(100);
  });

  it('names a place that wins far more often', () => {
    const r = measureLives(makeTwoLives((d) => void (d.start.bucharest.levels = [40, 40, 40])), LIVES);
    expect(r.villageBetter).toBe(100);
    expect(r.lookAgain.join('\n')).toMatch(/village/i);
  });

  it('names an answer that wins far more often', () => {
    const r = measureLives(makeTwoLives((d) => d.moments[2].options[1].village.outcomes.forEach((o) => (o.effects = [9, 9, 9]))), LIVES);
    expect(r.lookAgain.join('\n')).toContain('sad answer 2');
    expect(r.answers.find((a) => a.id === 'sad' && a.option === 1 && a.place === 'village')!.betterThanOther).toBeGreaterThan(LOOK_AGAIN);
  });

  it('writes both percentages for every unsaid moment, for saying it and for staying silent', () => {
    const text = writeReport(report, data);
    for (const m of data.moments.filter((x) => x.kind === 'unsaid'))
      m.options.forEach((option, i) => {
        const row = report.answers.find((a) => a.id === m.id && a.option === i && a.place === 'village')!;
        expect(text).toContain(`| ${m.age} | ${option.label} | ${m.says === i ? 'says it' : 'stays silent'} | ${row.badly}% | ${row.well}% |`);
      });
  });
});
