/*
 * How long the model takes. These run after all other tests and alone (vite.config.ts), so that they time the model and not a machine busy with other tests.
 */
import { describe, expect, it } from 'vitest';
import { hundred, tryAction } from '../../src/life/engine';
import { ACTION_IDS } from '../../src/life/numbers';
import { person, testContext } from '../life/testNumbers';

const contexts = { managed: testContext('managed'), 'ai-boom': testContext('ai-boom') };

describe('speed', () => {
  it('100 lives in under 300 ms, and every action of one person in under 1.5 s', () => {
    const c = person({ partner: true, partnerPay: 900, children: [3], matters: ['money', 'work', 'time', 'health', 'family'], savings: 30000 });
    hundred(c, contexts.managed);
    let t = performance.now();
    hundred(c, contexts['ai-boom']);
    expect(performance.now() - t).toBeLessThan(300);
    t = performance.now();
    ACTION_IDS.forEach((id) => tryAction({ character: c, seed: 'fast' }, contexts.managed, {}, 2026, id));
    expect(performance.now() - t).toBeLessThan(1500);
  });
});
