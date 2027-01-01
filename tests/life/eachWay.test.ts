// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LARGE, eachWay, hundred, trySet, tryAction } from '../../src/life/engine';
import type { Choices, EachRow, Life } from '../../src/life/types';
import { MEMORY } from './memoryNumbers';
import { contexts } from './randomLives';
import { person, testContext } from './testNumbers';

const character = person({ age: 40, partner: true, partnerAge: 38, partnerPay: 1100, pay: 1400, children: [9, 9, 2], home: 'own', savings: 20_000, parents: { mother: 68, father: 70 }, homePay: undefined, matters: ['money', 'family'] });
const life: Life = { seed: 'each', character };
const ctx = testContext('managed');
const of = (rows: EachRow[], who: EachRow['who'], text: string) => rows.find((r) => r.who === who && r.text.includes(text));

describe('100 lives each way', () => {
  it('has rows for everyone close to the reader, also where nothing changes', () => {
    for (const action of ['separate', 'child', 'marry', 'abroad', 'move-titan'] as const) {
      const { rows, lives } = eachWay(life, ctx, {}, 2026, action);
      for (const who of ['you', 'partner1', 'child1', 'child2', 'child3', 'mother', 'father'] as const) expect(rows.some((r) => r.who === who), `${action}: ${who}`).toBe(true);
      for (const r of rows) {
        expect(r.refs.length, r.text).toBeGreaterThan(0);
        expect(Math.max(r.with, r.without), r.text).toBeLessThanOrEqual(r.of);
        expect(r.of).toBeLessThanOrEqual(lives);
      }
      // No two rows of one person say the same, and a child is called by its age.
      expect(new Set(rows.map((r) => r.text)).size).toBe(rows.length);
      expect(of(rows, 'child2', 'lives mostly')!.text).toBe('Your second child of 9 lives mostly with their other parent for a year or more.');
      expect(of(rows, 'child3', 'lives mostly')!.text).toContain('Your child of 2 ');
    }
  });

  it('counts the same lives both ways: a separation ends the couple and moves children, and no parent lives longer or shorter for it', () => {
    const { rows, lives, middle, action } = eachWay(life, ctx, {}, 2026, 'separate');
    expect(action).toBe('separate');
    expect(lives).toBeGreaterThan(80);
    expect(of(rows, 'partner1', 'live together')).toMatchObject({ with: 0, of: lives });
    expect(of(rows, 'partner1', 'live together')!.without).toBeGreaterThan(0);
    expect(of(rows, 'child1', 'lives mostly')!.with).toBeGreaterThan(of(rows, 'child1', 'lives mostly')!.without);
    for (const who of ['mother', 'father'] as const) expect(of(rows, who, 'is alive')!.with).toBe(of(rows, who, 'is alive')!.without);
    // Half of what the two own goes with the partner.
    expect(middle.owned[0]).toBeLessThan(middle.owned[1]);
  });

  it('says who owns a home: whoever moves abroad without one buys none there, and owns less in the end', () => {
    const renter: Life = { seed: 'each', character: { ...character, home: 'rent', homePay: 450, savings: 30_000 } };
    const { rows, lives } = eachWay(renter, contexts.managed, {}, 2026, 'abroad');
    const r = of(rows, 'you', 'own your home')!;
    expect(r.without).toBeGreaterThan(r.with);
    expect(r.of).toBe(lives);
    expect(r.refs).toEqual(['ordinary.buy'].map((id) => expect.objectContaining({ id })));
  });

  it('leaves out what no life knows yet, and work after retirement', () => {
    const { rows } = eachWay(life, ctx, {}, 2026, 'separate');
    const known = rows.map((r) => r.text).join(' ');
    expect(known).not.toMatch(/undefined|NaN/);
    const old = eachWay({ ...life, character: person({ age: 70, work: 'retired', partner: true, partnerAge: 70, parents: {}, children: [] }) }, ctx, {}, 2026, 'abroad');
    expect(of(old.rows, 'you', 'have work')).toBeUndefined();
    expect(of(old.rows, 'partner1', 'has work')).toBeUndefined();
  });

  it('counts moods, arguments, marks and leaving school once lives know them, and nothing of what was left out', () => {
    const much = testContext('managed', MEMORY);
    const { rows, lives } = eachWay(life, much, {}, 2026, 'separate');
    for (const [who, text] of [['you', 'You feel low'], ['partner1', 'You two often argue'], ['child1', 'does badly at school'], ['child1', 'leaves school']] as const) {
      const r = of(rows, who, text)!;
      expect(r.without, text).toBeGreaterThan(0);
      expect(r.without, text).toBeLessThan(lives);
    }
    // Whoever has parted argues with nobody, and feels low more often, by the test numbers.
    expect(of(rows, 'partner1', 'You two often argue')!.with).toBe(0);
    expect(of(rows, 'you', 'You feel low')!.with).toBeGreaterThan(of(rows, 'you', 'You feel low')!.without);
    expect(of(eachWay({ ...life, character: { ...character, leaveOut: ['lowMood'] } }, much, {}, 2026, 'separate').rows, 'you', 'You feel low')).toBeUndefined();
  });

  it('shows no difference for a change that is not possible', () => {
    const { rows, middle } = eachWay({ ...life, character: { ...character, partner: false, partnerAge: undefined, partnerPay: 0 } }, ctx, {}, 2026, 'separate');
    for (const r of rows) expect(r.with, r.text).toBe(r.without);
    expect(middle.left[0]).toBe(middle.left[1]);
  });

  it('never says which way is right', () => {
    for (const action of LARGE) for (const { text } of eachWay(life, contexts.managed, {}, 2026, action).rows) expect(text).not.toMatch(/\b(better|worse|right|wrong|should|best|sadly|luckily|only)\b/i);
  });
});

describe('a whole year tried', () => {
  it('is compared with the same lives in which nothing is chosen that year', () => {
    const { matters } = character;
    const one: Choices = { 2026: 'course' };
    expect(trySet(life, ctx, one, 2026)).toEqual(tryAction(life, ctx, {}, 2026, 'course'));
    const none = trySet(life, ctx, {}, 2026);
    expect(none).toMatchObject({ change: 0, wealth: 0 });
    for (const m of matters) expect(none.byMatter[m]).toEqual(none.tally);
    // One of several is compared with the others alone, wherever it stands in their order.
    expect(tryAction(life, ctx, { 2026: ['check', 'course'] }, 2026, 'course')).toEqual(tryAction(life, ctx, { 2026: 'check' }, 2026, 'course'));
    expect(hundred(character, ctx)).toBeDefined();
  });
});
