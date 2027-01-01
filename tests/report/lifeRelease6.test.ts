/* What the balance report counts of release 6, in lives where only one thing can happen. */
import { describe, expect, it } from 'vitest';
import { context } from '../../scripts/life-measure';
import { QUESTIONS, answersTo, askedOf } from '../../scripts/life-answers';
import { cellsOf, listOf, toCopy } from '../../scripts/life-compared';
import { memoryOf } from '../../scripts/life-memory';
import { byLuck, recessionsOf, verdictOf } from '../../scripts/life-report-release6';
import type { LifeNumberId } from '../../src/life/numbers';
import type { Character, LifeContext } from '../../src/life/types';
import { COMPARED } from '../../src/ui/lifeCompared';

const ctx = context('drawn');
const ids = Object.keys(ctx.numbers) as LifeNumberId[];
const with_ = (values: Partial<Record<LifeNumberId, number>>): LifeContext => ({
  ...ctx,
  numbers: { ...ctx.numbers, ...Object.fromEntries(Object.entries(values).map(([id, v]) => [id, { ...ctx.numbers[id as LifeNumberId], low: v, mid: v, high: v }])) },
});
const none = (test: RegExp) => Object.fromEntries(ids.filter((id) => test.test(id)).map((id) => [id, 0]));
/** Nobody dies, and no couple begins or ends. */
const still = none(/^(death\.(wo)?man|separation\.(under|over)40|ordinary\.(abroad|birth|partner(Under|Over)))/);
const couple: Character = {
  place: 'titan', gender: 'woman', age: 40, work: 'office', pay: 1400, partner: true, partnerAge: 40, partnerPay: 1400, children: [], home: 'own', savings: 9000, ill: false, matters: ['money', 'time', 'family'], parents: {},
  start: { education: 'middle', partnerEducation: 'middle', married: 'no', together: 8, closeness: 'close' },
};

describe('couples, children and moods', () => {
  it('counts nobody who parts where nobody can, and every year of a couple once', () => {
    const { apart, couples } = memoryOf([couple], with_(still), 20, 20);
    const { cases, hits, expected } = apart.all['40 and over'];
    expect([cases, hits, expected]).toEqual([20 * 14, 0, 0]);
    expect(apart.all['under 40'].cases).toBe(0);
    expect(apart.married['40 and over'].cases + apart.unmarried['40 and over'].cases).toBe(cases);
    expect(couples.tense.cases).toBe(cases);
  });

  it('counts those who part as often as the chance that is written beside it', () => {
    const { all } = memoryOf([couple], with_({ ...still, 'separation.over40': 10 }), 400, 0).apart;
    const { cases, hits, expected } = all['40 and over'];
    expect(Math.abs(hits - expected)).toBeLessThan(4 * Math.sqrt(expected));
    expect(hits).toBeGreaterThan(0.04 * cases);
  });

  it('counts a wedding for an unmarried couple only, and only once', () => {
    const { weddings } = memoryOf([couple, { ...couple, start: { ...couple.start, married: 'yes' } }], with_({ ...still, 'moment.wed35to54': 100, 'moment.wed55plus': 100, 'wedding.cost': 0 }), 10, 0);
    expect(weddings['35 to 54']).toMatchObject({ cases: 10, hits: 10 });
    expect(weddings['55 and over'].cases).toBe(0);
  });

  it('counts a child once when they turn 19, by the higher schooling of the two', () => {
    const family = { ...couple, children: [10], start: { ...couple.start, partnerEducation: 'high' as const } };
    const quit = memoryOf([family], with_({ ...still, 'moment.wantsToQuit': 0 }), 3, 30);
    expect(quit.left.high).toMatchObject({ cases: 30, hits: 0 });
    expect(quit.left.middle.cases + quit.left.low.cases).toBe(0);
    // A child of 15 has lived a part of these years before the game.
    expect(memoryOf([{ ...family, children: [15] }], with_(still), 30, 0).left.high.cases).toBe(0);
    // The extra lives are for the children: the couple is counted in the first three only.
    expect(quit.apart.all['40 and over'].cases).toBe(3 * 14);
  });

  it('counts low moods by the schooling and the age of the year', () => {
    const { low, lowByAge } = memoryOf([{ ...couple, age: 50, partnerAge: 50 }], with_(still), 10, 0);
    expect(low['35 to 54'].middle.cases).toBe(10 * 4);
    expect(low['55 and over'].middle.cases).toBe(10 * 10);
    expect(lowByAge['50 to 64'].cases).toBe(10 * 14);
    expect(lowByAge['50 to 64'].expected / lowByAge['50 to 64'].cases).toBeCloseTo(0.1455, 9);
  });
});

describe('what answers change', () => {
  const marks = QUESTIONS.find((q) => q.moment === 'marksFall')!;

  it('gives every answer the same lives and the same luck', () => {
    const a = answersTo(marks, ctx, 20, 4);
    expect([a.lives, a.situations, a.arms[0]]).toEqual([20, 4, 'none']);
    expect(a.rows).toHaveLength(marks.outcomes.length);
    expect(a).toEqual(answersTo(marks, ctx, 20, 4));
    const base = a.arms.indexOf('letBe');
    for (const r of a.rows) {
      expect(r.differ[base]).toBe(0);
      r.counts.forEach((c, k) => expect(Math.abs(c - r.counts[base])).toBeLessThanOrEqual(r.differ[k]));
    }
  });

  it('calls a difference seen only where it is larger than luck', () => {
    expect(byLuck(500, 1000)).toBeCloseTo(44.7, 1);
    expect(verdictOf(560, 500, 60, 1000)).toBe('seen');
    expect(verdictOf(520, 500, 20, 1000)).toBe('small');
    expect(verdictOf(503, 500, 9, 1000)).toBe('none');
    expect(verdictOf(500, 500, 0, 1000)).toBe('none');
  });
});

describe('how often a life is asked something', () => {
  it('counts every year from 2027 to 2039 once, and never more than two questions', () => {
    const family = { ...couple, children: [9, 13] };
    const a = askedOf([family, { ...couple, partner: false, partnerAge: undefined, partnerPay: 0, start: { education: 'middle' } }], with_(still), 5);
    const [all, ...kinds] = a.kinds;
    expect(all.years).toBe(10 * 13);
    expect(kinds.reduce((sum, k) => sum + k.years, 0)).toBe(all.years);
    expect(all.by.reduce((x, y) => x + y, 0)).toBe(all.years);
    expect(a.perLife.reduce((x, y) => x + y, 0)).toBe(all.questions);
    expect(a.most).toBeLessThanOrEqual(2);
  });
});

describe('recessions', () => {
  it('leave rents and homes alone where the numbers say nothing', () => {
    const { alone, single } = recessionsOf(with_({ 'world.recessionRents': 0, 'world.recessionHomes': 0 }), 60);
    expect(single).toBeGreaterThan(5);
    for (const v of alone.homes) expect(Math.abs(v)).toBeLessThan(8);
    const now = recessionsOf(ctx, 60);
    expect(Math.min(...now.alone.homes)).toBeLessThan(Math.min(...alone.homes) - 10);
  });
});

describe('the figures to copy', () => {
  const report = COMPARED.map((c) => `| ${c.what} | ${[...c.game, c.known].join(' | ')} |`).join('\n');

  it('are none where the page shows those of the report', () => {
    expect(toCopy(report)).toEqual([]);
    expect(listOf([])).toMatch(/nothing to copy/);
  });

  it('are the rows that changed or are gone, ready to paste', () => {
    const [first, second] = COMPARED;
    const changed = report.replace(`| ${first.what} | ${first.game[0]} |`, `| ${first.what} | 99 |`).replace(`| ${second.what} |`, '| Something else |');
    const copies = toCopy(changed);
    expect(copies.map((c) => c.what)).toEqual([first.what, second.what]);
    expect(cellsOf(changed, first.what)![0]).toBe('99');
    expect(listOf(copies)).toContain(`game: ['99', '${first.game[1]}'`);
    expect(listOf(copies)).toContain('no such row');
  });
});
