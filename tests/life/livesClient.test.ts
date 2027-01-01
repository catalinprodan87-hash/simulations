// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { andIf, eachWay, hundred, tryAction, trySet } from '../../src/life/engine';
import { createLivesClient } from '../../src/life/livesClient';
import { answer, suggest, type Question } from '../../src/life/suggest';
import type { AndIf, Life, LifeContext } from '../../src/life/types';
import { person, testContext, testLifeData, testSim } from './testNumbers';

const data = testLifeData();
const ctx = testContext('fractured');
const life: Life = { character: person(), seed: 'x' };
const make = () => createLivesClient(testSim, data);
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** 'waiting' when a promise has not settled after everything else had its turn. */
const settled = (p: Promise<unknown>) => Promise.race([p.then(() => 'answered', () => 'failed'), pause(50).then(() => 'waiting')]);

/** Stands in for the browser's worker: the same messages, copied the way a browser copies them. */
class FakeWorker {
  static made: FakeWorker[] = [];
  /** 'fails' does not load; 'crashes' stops at the third question; 'silent' loads and never answers. */
  static mode: 'works' | 'refuses' | 'fails' | 'crashes' | 'silent' = 'works';
  /** How long the download takes. */
  static loads = 0;
  /** How long each answer takes, one after the other; the last one counts for all that follow. */
  static takes = [0];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  asked: Question[] = [];
  ended = false;
  private contexts = new Map<string, LifeContext>();
  constructor(readonly url: URL, readonly options: unknown) {
    if (FakeWorker.mode === 'refuses') throw new Error('no workers here');
    FakeWorker.made.push(this);
    setTimeout(() => {
      if (this.ended) return;
      if (FakeWorker.mode === 'fails') this.onerror?.({ preventDefault() {} });
      else this.onmessage?.({ data: 'ready' });
    }, FakeWorker.loads);
  }
  postMessage(message: { context?: LifeContext; question: Question }) {
    const { context, question } = structuredClone(message);
    this.asked.push(question);
    if (context) this.contexts.set(context.world.future, context);
    const { mode } = FakeWorker;
    setTimeout(() => {
      if (this.ended || mode === 'silent') return;
      if (mode === 'crashes' && this.asked.length === 3) return this.onerror?.({ preventDefault() {} });
      this.onmessage?.({ data: structuredClone(answer(question, this.contexts.get(question.future)!)) });
    }, FakeWorker.takes[Math.min(this.asked.length, FakeWorker.takes.length) - 1]);
  }
  terminate() {
    this.ended = true;
  }
}

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.mode = 'works';
  FakeWorker.takes = [0];
  FakeWorker.loads = 0;
});
afterEach(() => void vi.unstubAllGlobals());

describe.each(['no worker', 'works', 'refuses', 'fails', 'crashes'] as const)('the same results: %s', (mode) => {
  beforeEach(() => {
    if (mode === 'no worker') return;
    FakeWorker.mode = mode;
    vi.stubGlobal('Worker', FakeWorker);
  });

  it('suggest, tryIn, andIf and hundred', async () => {
    const client = make();
    const q: AndIf = { event: 'loseJob', year: 2031 };
    const [s, t, i, h] = await Promise.all([
      client.suggest('fractured', life, { 2026: 'course' }, 2028),
      client.tryIn('managed', life, { 2026: 'course' }, 2028, 'abroad'),
      client.andIf('managed', life, { 2026: 'course' }, 2028, q),
      client.hundred('ai-boom', life.character),
    ]);
    expect(s).toEqual(suggest(life, ctx, { 2026: 'course' }, 2028));
    expect(t).toEqual(tryAction(life, testContext('managed'), { 2026: 'course' }, 2028, 'abroad'));
    expect(i).toEqual(andIf(life, testContext('managed'), { 2026: 'course' }, 2028, q));
    expect(h).toEqual(hundred(life.character, testContext('ai-boom')));
    client.dispose();
  });
});

describe('asking', () => {
  beforeEach(() => vi.stubGlobal('Worker', FakeWorker));

  it('starts one worker, only when something is asked', async () => {
    const client = make();
    expect(FakeWorker.made).toHaveLength(0);
    await client.suggest('fractured', life, {}, 2027);
    await client.tryIn('managed', life, {}, 2027, 'raise');
    expect(FakeWorker.made).toHaveLength(1);
    expect(FakeWorker.made[0].options).toEqual({ type: 'module' });
  });

  it('remembers results per future, life, choices and year', async () => {
    const client = make();
    await client.suggest('fractured', life, {}, 2027);
    const { asked } = FakeWorker.made[0];
    const once = asked.length;
    await client.suggest('fractured', life, {}, 2027);
    await client.tryIn('fractured', { ...life }, {}, 2027, 'raise');
    // A choice of a later year is not part of the question.
    await client.suggest('fractured', life, { 2030: 'club' }, 2027);
    // Nor is a plan for saving of a later year; one of this year is.
    await client.suggest('fractured', { ...life, plans: { 2030: 50 } }, {}, 2027);
    expect(asked).toHaveLength(once);
    await client.tryIn('fractured', { ...life, plans: { 2027: 50 } }, {}, 2027, 'raise');
    expect(asked).toHaveLength(once + 1);
    await client.tryIn('fractured', life, { 2026: 'club' }, 2027, 'raise');
    await client.tryIn('managed', life, {}, 2027, 'raise');
    await client.tryIn('fractured', { ...life, seed: 'y' }, {}, 2027, 'raise');
    await client.tryIn('fractured', life, {}, 2028, 'raise');
    expect(asked).toHaveLength(once + 5);
    await client.hundred('fractured', life.character);
    await client.hundred('fractured', { ...life.character });
    expect(asked).toHaveLength(once + 6);
  });

  it('asks beside what is chosen for the year, in its order, about one change, the whole set and each way', async () => {
    const client = make();
    await client.tryIn('fractured', life, {}, 2027, 'raise');
    const { asked } = FakeWorker.made[0];
    const beside = { 2027: ['check', 'save'], 2030: 'club' } as const;
    const [one, set, each] = await Promise.all([client.tryIn('fractured', life, beside, 2027, 'raise'), client.trySet('fractured', life, beside, 2027), client.eachWay('fractured', life, beside, 2027, 'raise')]);
    expect(asked.slice(1).map((q) => q.kind).sort()).toEqual(['eachWay', 'set', 'try']);
    // Nothing of a later year is sent along.
    for (const q of asked.slice(1)) expect(q).toMatchObject({ choices: { 2027: ['check', 'save'] } });
    for (const q of asked) expect(JSON.stringify(q)).not.toContain('2030');
    expect(one).toEqual(tryAction(life, ctx, beside, 2027, 'raise'));
    expect(set).toEqual(trySet(life, ctx, beside, 2027));
    expect(each).toEqual(eachWay(life, ctx, beside, 2027, 'raise'));
    expect(asked).toHaveLength(4);
    await Promise.all([client.tryIn('fractured', life, beside, 2027, 'raise'), client.trySet('fractured', life, beside, 2027), client.eachWay('fractured', life, beside, 2027, 'raise')]);
    expect(asked).toHaveLength(4);
    // "And if?" follows the life as it is so far, whatever is chosen for the year.
    await client.andIf('fractured', life, {}, 2027, { event: 'ill', year: 2028 });
    await client.andIf('fractured', life, beside, 2027, { event: 'ill', year: 2028 });
    expect(asked).toHaveLength(5);
  });

  it('drops what was asked beside other changes of the year', async () => {
    const client = make();
    const before = client.suggest('fractured', life, {}, 2027);
    await pause(0);
    const now = client.suggest('fractured', life, { 2027: 'check' }, 2027);
    expect(await settled(before)).toBe('waiting');
    expect((await now).map((s) => s.id)).not.toContain('check');
  });

  it('remembers what follows from an event, by event, year, moment and life', async () => {
    const client = make();
    const q: AndIf = { event: 'loseJob', year: 2031 };
    await client.andIf('fractured', life, {}, 2027, q);
    const { asked } = FakeWorker.made[0];
    await client.andIf('fractured', { ...life }, { 2027: 'raise', 2030: 'club' }, 2027, { ...q });
    expect(asked).toHaveLength(1);
    await client.andIf('fractured', life, {}, 2027, { ...q, year: 2032 });
    await client.andIf('fractured', life, {}, 2027, { ...q, event: 'ill' });
    await client.andIf('managed', life, {}, 2027, q);
    await client.andIf('fractured', life, {}, 2028, q);
    await client.andIf('fractured', life, { 2026: 'club' }, 2027, q);
    await client.andIf('fractured', { ...life, seed: 'y' }, {}, 2027, q);
    expect(asked).toHaveLength(7);
    expect(asked[0]).toEqual({ kind: 'andIf', future: 'fractured', life, choices: {}, now: 2027, q });
  });

  it('two of the same question at once are calculated once, and both are answered', async () => {
    const client = make();
    const [a, b] = await Promise.all([client.suggest('fractured', life, {}, 2027), client.suggest('fractured', life, {}, 2027)]);
    expect(a).toEqual(b);
    const { asked } = FakeWorker.made[0];
    expect(new Set(asked.map((q) => q.kind === 'try' && q.action)).size).toBe(asked.length);
  });

  it('the latest year wins: years left behind are not calculated and never answer', async () => {
    const client = make();
    const left = [2027, 2028, 2029].map((y) => client.suggest('fractured', life, {}, y));
    const tried = client.tryIn('managed', life, {}, 2029, 'raise');
    const stays = client.hundred('fractured', life.character);
    expect(await client.suggest('fractured', life, {}, 2030)).toEqual(suggest(life, ctx, {}, 2030));
    for (const p of [...left, tried]) expect(await settled(p)).toBe('waiting');
    expect(await settled(stays)).toBe('answered');
    // At most the question that was already running.
    expect(FakeWorker.made[0].asked.filter((q) => q.kind === 'try' && q.year !== 2030).length).toBeLessThanOrEqual(1);
    // Coming back asks again.
    expect(await client.suggest('fractured', life, {}, 2028)).toEqual(suggest(life, ctx, {}, 2028));
  });

  it('answers a card opened by the reader before the rest of the suggestions', async () => {
    const client = make();
    const all = client.suggest('fractured', life, {}, 2027);
    await client.tryIn('managed', life, {}, 2027, 'raise');
    expect(FakeWorker.made[0].asked.length).toBeLessThanOrEqual(3);
    await all;
  });

  it('dispose ends the worker; a later question starts a new one', async () => {
    const client = make();
    const p = client.suggest('fractured', life, {}, 2027);
    await pause(5);
    client.dispose();
    expect(FakeWorker.made[0].ended).toBe(true);
    expect(await settled(p)).toBe('waiting');
    expect(await client.suggest('fractured', life, {}, 2027)).toEqual(suggest(life, ctx, {}, 2027));
    expect(FakeWorker.made).toHaveLength(2);
  });

  describe('a worker that says nothing', () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    it('is given up after about 3 seconds when it never answered, and the page goes on', async () => {
      FakeWorker.mode = 'silent';
      const client = make();
      const p = client.suggest('fractured', life, {}, 2027);
      await vi.advanceTimersByTimeAsync(2_900);
      expect(FakeWorker.made[0].ended).toBe(false);
      await vi.advanceTimersByTimeAsync(300);
      expect(FakeWorker.made[0].ended).toBe(true);
      expect(await p).toEqual(suggest(life, ctx, {}, 2027));
    });

    it('is kept when it downloads slowly: the page answers meanwhile, and the worker takes over once it is there', async () => {
      FakeWorker.loads = 40_000;
      const client = make();
      const p = client.suggest('fractured', life, {}, 2027);
      await vi.advanceTimersByTimeAsync(3_500);
      expect(await p).toEqual(suggest(life, ctx, {}, 2027));
      const [w] = FakeWorker.made;
      expect(w.asked).toHaveLength(0);
      // The reader has already waited once: the next questions are answered at once.
      const second = client.tryIn('managed', life, {}, 2027, 'raise');
      await vi.advanceTimersByTimeAsync(50);
      expect(await second).toEqual(tryAction(life, testContext('managed'), {}, 2027, 'raise'));
      await vi.advanceTimersByTimeAsync(40_000);
      expect(w.ended).toBe(false);
      const third = client.tryIn('fractured', life, {}, 2028, 'raise');
      await vi.advanceTimersByTimeAsync(50);
      expect(await third).toEqual(tryAction(life, ctx, {}, 2028, 'raise'));
      expect(w.asked).toHaveLength(1);
      expect(FakeWorker.made).toHaveLength(1);
    });

    it('gets the open question as soon as it is there, and then has its full time to answer', async () => {
      FakeWorker.loads = 2_800;
      FakeWorker.takes = [2_800, 0];
      const client = make();
      const p = client.tryIn('fractured', life, {}, 2027, 'raise');
      await vi.advanceTimersByTimeAsync(5_700);
      expect(await p).toEqual(tryAction(life, ctx, {}, 2027, 'raise'));
      expect(FakeWorker.made[0].asked).toHaveLength(1);
      expect(FakeWorker.made[0].ended).toBe(false);
    });

    it('is kept on a slow phone: many answers that together take long, or one that takes long after others came', async () => {
      FakeWorker.takes = [2_500, 2_500, 8_000, 2_500];
      const client = make();
      const p = client.suggest('fractured', life, {}, 2027);
      await vi.advanceTimersByTimeAsync(90_000);
      expect(await p).toEqual(suggest(life, ctx, {}, 2027));
      expect(FakeWorker.made).toHaveLength(1);
      expect(FakeWorker.made[0].ended).toBe(false);
    });

    it('is given up in the end when it stops answering', async () => {
      const client = make();
      const first = client.tryIn('fractured', life, {}, 2027, 'raise');
      await vi.advanceTimersByTimeAsync(10);
      await first;
      FakeWorker.mode = 'silent';
      const p = client.tryIn('fractured', life, {}, 2028, 'raise');
      await vi.advanceTimersByTimeAsync(16_000);
      expect(await p).toEqual(tryAction(life, ctx, {}, 2028, 'raise'));
      expect(FakeWorker.made[0].ended).toBe(true);
    });
  });
});

describe('in the page itself', () => {
  it('gives the page a turn between two actions', async () => {
    const client = make();
    let turns = 0;
    const tick = setInterval(() => turns++, 0);
    await client.suggest('fractured', life, {}, 2027);
    clearInterval(tick);
    expect(turns).toBeGreaterThan(5);
  });

  it('says so when the data is incomplete', async () => {
    const client = createLivesClient(testSim, { ...data, numbers: data.numbers.slice(1) });
    await expect(client.suggest('fractured', life, {}, 2027)).rejects.toThrow(/missing/);
    await expect(client.tryIn('fractured', life, {}, 2027, 'raise')).rejects.toThrow(/missing/);
    await expect(client.hundred('fractured', life.character)).rejects.toThrow(/missing/);
  });
});

it('the worker file says when it is there and answers a question with the context it was given', async () => {
  const sent: unknown[] = [];
  const port = { onmessage: null as null | ((e: { data: unknown }) => void), postMessage: (x: unknown) => void sent.push(x) };
  vi.stubGlobal('self', port);
  await import('../../src/life/livesWorker');
  const question: Question = { kind: 'try', future: 'fractured', life, choices: {}, year: 2027, action: 'raise' };
  port.onmessage!({ data: { context: ctx, question } });
  port.onmessage!({ data: { question: { kind: 'hundred', future: 'fractured', character: life.character } } });
  expect(sent).toEqual(['ready', tryAction(life, ctx, {}, 2027, 'raise'), hundred(life.character, ctx)]);
});
