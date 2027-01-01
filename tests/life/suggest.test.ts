// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { optionsIn } from '../../src/life/actions';
import { tryAction } from '../../src/life/engine';
import { ACTION_IDS, isMove, type ActionId } from '../../src/life/numbers';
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

  it('has at most one move to another neighbourhood, the best one, and fills the other places with the next changes', () => {
    const all = [
      s('move-obor', t(60, 0), { money: t(60, 0) }), s('move-rahova', t(80, 0), { money: t(80, 0) }), s('move-berceni', t(70, 0), { money: t(70, 0) }),
      s('course', t(20, 0), { money: t(20, 0) }), s('club', t(10, 0), { money: t(10, 0) }), s('sport', t(6, 0), { money: t(6, 0) }),
    ];
    expect(best(all).map((x) => x.id)).toEqual(['move-rahova', 'course', 'club']);
    expect(best(all.slice(0, 3)).map((x) => x.id)).toEqual(['move-rahova']);
    // Between equal moves, the one that changes more.
    const equal = all.slice(0, 3).map((x, i) => ({ ...x, byMatter: { money: t(80, 0) }, change: [2, 3, 5][i] }));
    expect(best(equal).map((x) => x.id)).toEqual(['move-berceni']);
  });

  it('between equal results the larger average change comes first, but never before a better result', () => {
    const tie = ([['course', 1.5], ['raise', 4], ['save', -1]] as const).map(([id, change]) => ({ ...s(id, t(20, 5), { money: t(20, 5) }), change }));
    expect(best(tie).map((x) => x.id)).toEqual(['raise', 'course', 'save']);
    expect(best([...tie, { ...s('club', t(21, 5), { money: t(21, 5) }), change: 0.1 }]).map((x) => x.id)).toEqual(['club', 'raise', 'course']);
  });

  it('keeps the given order when the average change is equal too', () => {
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
      expect(typeof (got[0]?.wealth ?? 0)).toBe('number');
    }
  }, 120_000);

  it('a tenant in the dearest neighbourhood gets one move, and it is the one that saves most', () => {
    const life = { character: person({ age: 45, place: 'aviatiei', pay: 1800, savings: 8000, matters: ['money'] }), seed: 'x' };
    const moves = optionsIn(life, ctx, {}, 2026).filter((o) => o.possible && isMove(o.id)).map((o) => ({ id: o.id, ...tryAction(life, ctx, {}, 2026, o.id) }));
    // Four of the five have the same result, so only the size of the change tells them apart: the lowest rent changes most.
    expect(moves.map((m) => m.tally.helped).filter((n) => n === 100)).toHaveLength(4);
    expect([...moves].sort((a, b) => b.change - a.change)[0].id).toBe('move-rahova');
    expect(suggest(life, ctx, {}, 2026).filter((x) => isMove(x.id)).map((x) => x.id)).toEqual(['move-rahova']);
  }, 120_000);

  it('gives nothing when no action changes anything', () => {
    expect(suggest({ character: person(), seed: 'x' }, ctx, {}, 2040)).toEqual([]);
  });
});
