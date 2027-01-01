// @vitest-environment node
/*
 * How long the model takes, in the built code that players get: the test tool's own wrapping of every file makes the same code half as slow again.
 * It runs after all other tests and alone (vite.config.ts), so that it times the model and not a machine busy with other tests.
 */
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { ACTION_IDS } from '../../src/life/numbers';
import { person, testContext } from '../life/testNumbers';

/** The engine as `npm run build` makes it. */
async function built(): Promise<typeof import('../../src/life/engine')> {
  const made = await build({
    configFile: false, logLevel: 'silent', publicDir: false,
    build: { write: false, lib: { entry: 'src/life/engine/index.ts', formats: ['es'], fileName: 'engine' } },
  });
  const [{ output }] = made as unknown as { output: { code: string }[] }[];
  expect(output).toHaveLength(1);
  return import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
}

describe('speed', () => {
  it('100 lives in under 300 ms, and every action of one person in under 1.5 s', async () => {
    const { hundred, tryAction } = await built();
    const contexts = { managed: testContext('managed'), 'ai-boom': testContext('ai-boom') };
    const c = person({ partner: true, partnerPay: 900, children: [3], matters: ['money', 'work', 'time', 'health', 'family'], savings: 30000 });
    hundred(c, contexts.managed);
    let t = performance.now();
    hundred(c, contexts['ai-boom']);
    const lives = performance.now() - t;
    t = performance.now();
    const tried = ACTION_IDS.map((id) => tryAction({ character: c, seed: 'fast' }, contexts.managed, {}, 2026, id));
    const actions = performance.now() - t;
    console.info(`100 lives: ${Math.round(lives)} ms; every action: ${Math.round(actions)} ms`);
    // It really was the model: each action counted 100 lives.
    for (const { tally } of tried) expect(tally.helped + tally.little + tally.hurt).toBe(100);
    expect(lives).toBeLessThan(300);
    expect(actions).toBeLessThan(1500);
  });
});
