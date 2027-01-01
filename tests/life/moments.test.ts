import { describe, expect, it } from 'vitest';
import { CHANCES, FACTORS, oddsEnds, oddsId, shareId } from '../../src/life/factors';
import { LIFE_NUMBER_IDS } from '../../src/life/numbers';
import { ANSWER_IDS, MOMENTS, MOMENT_IDS, TOPICS, momentOf } from '../../src/life/moments';

const numbers = new Set<string>(LIFE_NUMBER_IDS);

describe('the moments', () => {
  it('each has one entry, and each topic has a moment', () => {
    expect(MOMENTS.map((m) => m.id).sort()).toEqual([...MOMENT_IDS].sort());
    for (const t of TOPICS) expect(MOMENTS.some((m) => m.topic === t), t).toBe(true);
  });

  it.each(MOMENTS.map((m) => [m.id, m] as const))('%s: its numbers, levels and answers exist', (_, m) => {
    if (m.how.kind === 'begins' || m.how.kind === 'ends') {
      const { remembers, level, ends } = m.how;
      expect(FACTORS[remembers].levels).toContain(level);
      expect(numbers.has(ends)).toBe(true);
      for (const g of FACTORS[remembers].given === 'none' ? [''] : ['.high', '.middle', '.low']) expect(numbers.has(shareId(remembers, level, g))).toBe(true);
      // What begins can end, and what ends has begun.
      const other = m.how.kind === 'begins' ? 'ends' : 'begins';
      if (level !== 'break') expect(MOMENTS.some((x) => x.how.kind === other && 'remembers' in x.how && x.how.remembers === remembers), m.id).toBe(true);
    }
    if (m.how.kind === 'rate') for (const r of m.how.rate) expect(numbers.has(r)).toBe(true);
    if (m.how.kind !== 'follows' && m.how.chance) expect(CHANCES[m.how.chance]).toBeDefined();
    if (m.about === 'child') expect(m.ages).toBeDefined();
    if (!m.asks) return;
    const ids = m.asks.answers.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of m.asks.answers) {
      expect(ANSWER_IDS).toContain(a.id);
      for (const n of [a.hours, a.cost]) if (n) expect(numbers.has(n)).toBe(true);
      expect(a.cost === undefined).toBe(a.paid === undefined);
      expect(a.what).toMatch(/\.$/);
    }
    const { factor } = m.asks;
    // Every level of the factor is an answer; 'leave' ends the couple and is no level.
    if (factor) {
      expect(ids.filter((id) => id !== 'leave').sort()).toEqual([...FACTORS[factor].levels].sort());
      for (const c of Object.keys(CHANCES) as (keyof typeof CHANCES)[]) {
        if ((CHANCES[c].factors as readonly string[]).includes(factor)) for (const l of FACTORS[factor].levels.slice(1)) for (const end of oddsEnds(c, factor)) expect(numbers.has(oddsId(c, factor, l, end))).toBe(true);
      }
    }
  });

  it('speak of nobody as he or she, blame nobody, and give no detail or method of anything that can hurt', () => {
    for (const m of MOMENTS) {
      const words = [m.says, m.asks?.question, ...(m.asks?.answers.flatMap((a) => [a.title, a.what]) ?? [])].filter(Boolean).join(' ');
      expect(words, m.id).not.toMatch(/\b(he|she|his|her|him|should|must|fault|lazy|bad parent|cannabis|pills|suicide)\b/i);
    }
  });

  it('a text for where they came from is for a level that the same way back can begin at', () => {
    for (const m of MOMENTS) for (const [level, text] of Object.entries(m.saysFrom ?? {})) {
      if (m.how.kind !== 'ends') throw new Error(`${m.id} does not end anything`);
      expect(FACTORS[m.how.remembers].levels.slice(1)).toContain(level);
      expect(text).not.toBe(m.says);
      expect(text).toMatch(/\.$/);
    }
  });

  it('can be found by id', () => expect(momentOf('bullied').topic).toBe('bullying'));
});
