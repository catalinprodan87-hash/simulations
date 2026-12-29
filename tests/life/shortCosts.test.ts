import { expect, it } from 'vitest';
import { actionCosts } from '../../src/life/actions';
import { liveTo } from '../../src/life/engine';
import { ACTION_IDS, type ActionId } from '../../src/life/numbers';
import { shortCosts } from '../../src/life/shortCosts';
import { person, testContext } from './testNumbers';

const ctx = testContext('fractured');
const viewOf = (over = {}) => liveTo({ character: person(over), seed: 'x' }, ctx, {}, 2026)[0].view;
const amounts = (text: string) => text.match(/€\d+(,\d{3})*/g) ?? [];

it('fits about one line, is never empty and never broken', () => {
  for (const view of [viewOf(), viewOf({ age: 85, work: 'retired', pay: 0, savings: 0 }), viewOf({ savings: 500_000, partner: true, children: [3] })])
    for (const id of ACTION_IDS) {
      const short = shortCosts(id, view, ctx);
      expect(short.length, short).toBeGreaterThan(3);
      expect(short.length, short).toBeLessThanOrEqual(43);
      expect(short).not.toMatch(/NaN|undefined|\.$/);
    }
});

it('moving abroad names what it costs most: the job here, and dearer living or a first rent', () => {
  expect(shortCosts('abroad', viewOf(), ctx)).toMatch(/^€[\d,]+, your job here, higher costs there$/);
  expect(shortCosts('abroad', viewOf({ age: 70, work: 'retired', home: 'own' }), ctx)).toMatch(/^€[\d,]+, higher costs there$/);
  expect(shortCosts('abroad', viewOf({ age: 22, home: 'parents' }), ctx)).toMatch(/^€[\d,]+, your job here, rent to pay there$/);
});

it('moving out names the move, the rent and the basic costs that come with it', () => {
  expect(shortCosts('moveOut', viewOf({ age: 22, home: 'parents' }), ctx)).toMatch(/^€500, then €[\d,]+ a month plus basic costs$/);
});

it('gives the same amounts as the full sentence', () => {
  // Buying adds the fees to the deposit: that is what the bank and the notary ask for together.
  for (const id of ACTION_IDS.filter((x: ActionId) => x !== 'buy')) {
    const full = amounts(actionCosts(id, viewOf(), ctx).text);
    amounts(shortCosts(id, viewOf(), ctx)).forEach((a) => expect(full, id).toContain(a));
  }
  expect(shortCosts('buy', viewOf(), ctx)).toBe('your savings, €18,900 or more, and a loan');
  expect(shortCosts('buy', viewOf({ savings: 500_000 }), ctx)).toBe('about €106,000 of your savings');
});
