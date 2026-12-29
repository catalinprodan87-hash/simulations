// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { optionsIn } from '../../src/life/actions';
import { tryAction } from '../../src/life/engine';
import { ACTION_IDS, type ActionId } from '../../src/life/numbers';
import { CLEAR_GAP, best, suggest } from '../../src/life/suggest';
import type { Matter, Suggestion, Tally } from '../../src/life/types';
import { person, testContext } from './testNumbers';

const t = (helped: number, hurt: number): Tally => ({ helped, little: 100 - helped - hurt, hurt });
const s = (id: ActionId, tally: Tally, byMatter: Partial<Record<Matter, Tally>>): Suggestion => ({ id, tally, byMatter });

describe('best', () => {
  it('keeps only what helps at least 5 more lives than it hurts, at most three', () => {
    expect(CLEAR_GAP).toBe(5);
    const all = [
      s('course', t(14, 10), { money: t(90, 0) }),
      s('raise', t(9, 10), { money: t(90, 0) }),
      s('save', t(6, 1), { money: t(6, 1) }),
      s('club', t(7, 1), { money: t(7, 1) }),
      s('sport', t(8, 1), { money: t(8, 1) }),
      s('hobby', t(9, 1), { money: t(9, 1) }),
    ];
    expect(best(all).map((x) => x.id)).toEqual(['hobby', 'sport', 'club']);
    expect(best(all.slice(0, 2))).toEqual([]);
    expect(best(all.slice(0, 3)).map((x) => x.id)).toEqual(['save']);
  });

  it('orders by the average over the chosen things of helped minus hurt, not by the overall count', () => {
    const wide = s('course', t(40, 0), { money: t(40, 0), work: t(40, 0) });
    const narrow = s('raise', t(70, 0), { money: t(70, 0), work: t(0, 0) });
    expect(best([narrow, wide]).map((x) => x.id)).toEqual(['course', 'raise']);
  });

  it('a chosen thing without a result counts as no change, not as a smaller average', () => {
    const without = s('course', t(50, 0), { money: t(50, 0) });
    const withIt = s('raise', t(50, 0), { money: t(50, 0), work: t(10, 0) });
    expect(best([without, withIt]).map((x) => x.id)).toEqual(['raise', 'course']);
  });

  it('keeps the given order for ties', () => {
    const tie = ACTION_IDS.slice(0, 3).map((id) => s(id, t(20, 5), { money: t(20, 5) }));
    expect(best(tie).map((x) => x.id)).toEqual(ACTION_IDS.slice(0, 3));
  });
});

describe('suggest', () => {
  const ctx = testContext('fractured');
  const people = [
    person(),
    person({ age: 29, partner: true, partnerPay: 900, savings: 30000, matters: ['money', 'home', 'family', 'health', 'learning'] }),
    person({ age: 67, work: 'retired', pay: 500, home: 'own', matters: ['friends', 'health', 'work'] }),
    person({ age: 90, work: 'retired', pay: 0, savings: 0, matters: ['money'] }),
  ];

  it('is the same as trying every possible action by hand', () => {
    for (const character of people) {
      const life = { character, seed: 'x' };
      const tried = optionsIn(life, ctx, {}, 2029).filter((o) => o.possible).map((o) => ({ id: o.id, ...tryAction(life, ctx, {}, 2029, o.id) }));
      const got = suggest(life, ctx, {}, 2029);
      expect(got).toEqual(best(tried));
      got.forEach((g) => expect(g.tally.helped).toBeGreaterThanOrEqual(g.tally.hurt + CLEAR_GAP));
      expect(got.length).toBeLessThanOrEqual(3);
      expect(typeof (got[0]?.savings ?? 0)).toBe('number');
    }
  }, 30_000);

  it('gives nothing when no action changes anything', () => {
    expect(suggest({ character: person(), seed: 'x' }, ctx, {}, 2040)).toEqual([]);
  });
});
