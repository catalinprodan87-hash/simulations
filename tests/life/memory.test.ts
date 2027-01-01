// @vitest-environment node
// What a life remembers of the people close to the reader: the published shares stay as they are, in every year, and what is asked, answered and told fits.
import { describe, expect, it, vi } from 'vitest';
import { CHANCES, FACTORS, type Chance, type Factor, type LevelOf } from '../../src/life/factors';
import { hundred, liveTo, tryAction } from '../../src/life/engine';
import { act } from '../../src/life/engine/act';
import { rememberStart } from '../../src/life/engine/memory';
import { childCost, freeHours, moneyOf } from '../../src/life/engine/money';
import { newRun, type State } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import { illShare, schoolingOf } from '../../src/life/engine/chances';
import { MOMENTS, TOPICS, askKey, momentOf, saying, type Answers, type AskKey, type MomentId } from '../../src/life/moments';
import type { LifeNumberId } from '../../src/life/numbers';
import { chanceOf, shareIn, type Known } from '../../src/life/odds';
import type { Ask, Character, Life, LifeContext, LifeEvent, YearRecord } from '../../src/life/types';
import { answered as inFull } from './answered';
import { anyone, choicesOf } from './anyone';
import { ENDS, MEMORY, MOMENT_RATES, NO_CIRCUMSTANCES } from './memoryNumbers';
import { CALM, flatContext, person, testContext } from './testNumbers';

vi.setConfig({ testTimeout: 60_000 });

const OF_CHILD = ['school', 'near', 'company', 'skips', 'bullied', 'drugs'] as const;
type Memory = (typeof OF_CHILD)[number] | 'closeness' | 'outside' | 'mood';
const chain = (what: Memory) => MOMENTS.find((m) => m.how.kind === 'begins' && m.how.remembers === what)!;
/** From the year after the first age on: in that first year nobody knows yet. */
const inAges = (what: (typeof OF_CHILD)[number], age: number) => age > chain(what).ages![0] && age <= chain(what).ages![1];

const quiet = { ...CALM, ...Object.fromEntries(Object.keys(ENDS).map((id) => [id, 0])), ...Object.fromEntries(Object.keys(MOMENT_RATES).map((id) => [id, 0])) };
/** Nothing happens by itself but what the test is about. */
const only = (over: Parameters<typeof flatContext>[0]) => flatContext({ ...quiet, ...over });

/* ---------------------------------------------------------------- shares */

const LIVES = 5000;
/** In every year, how many are in each level or are believed to be, and how many the published shares say. */
class Shares {
  private readonly rows = new Map<string, { is: number; expected: number; spread: number; cases: number }>();
  add(year: number, what: Memory, known: Known, level: string | undefined, belief: readonly number[] | undefined, ctx: LifeContext, group = '') {
    const shares = shareIn(ctx.numbers, what, known);
    const now = level === undefined ? (belief ?? shares) : FACTORS[what].levels.map((l) => +(l === level));
    shares.forEach((p, l) => {
      if (l === 0) return;
      const key = `${what}.${FACTORS[what].levels[l]}${group} ${year}`;
      const row = this.rows.get(key) ?? { is: 0, expected: 0, spread: 0, cases: 0 };
      this.rows.set(key, { is: row.is + now[l], expected: row.expected + p, spread: row.spread + p * (1 - p), cases: row.cases + 1 });
    });
  }
  /** What is further off than so many standard errors. */
  off(errors: number, but: readonly string[] = []) {
    return [...this.rows].filter(([key, { is, expected, spread }]) => !but.some((b) => key.startsWith(b)) && Math.abs(is - expected) > errors * Math.sqrt(spread)).map(([key, { is, expected, cases }]) => `${key}: ${((100 * is) / cases).toFixed(2)}% of ${cases}, published ${((100 * expected) / cases).toFixed(2)}%`);
  }
  get(key: string) {
    const { is, expected, spread, cases } = this.rows.get(key)!;
    return { is: (100 * is) / cases, published: (100 * expected) / cases, error: (100 * Math.sqrt(spread)) / cases };
  }
  get size() {
    return this.rows.size;
  }
}

/** Lives of 14 years; `of` is told about each person after each year. */
function cohort(ctx: LifeContext, ordinary: boolean, of: (k: number) => Partial<Character>, group?: (s: State) => string): Shares {
  const shares = new Shares();
  for (let k = 0; k < LIVES; k++) {
    const run = newRun(person(of(k)), ctx, `m${k}`, ordinary);
    const s = start(run);
    for (let y = 1; y <= 14 && s.alive; y++) {
      step(run, s, [], undefined);
      const you: Known = { age: s.age, education: s.education };
      if (s.partner) {
        shares.add(y, 'closeness', you, s.closeness, s.ofUs?.closeness, ctx);
        shares.add(y, 'outside', you, s.outside, s.ofUs?.outside, ctx);
      }
      shares.add(y, 'mood', you, s.mood, s.beliefs?.mood, ctx, group?.(s));
      for (const kid of [...s.kids, ...s.away]) for (const what of OF_CHILD) if (!kid.left && inAges(what, kid.age)) shares.add(y, what, schoolingOf({ own: s.education, other: kid.theirs, two: kid.two }), kid[what], kid.beliefs?.[what], ctx);
    }
  }
  return shares;
}
const family = (k: number): Partial<Character> => ({ age: 30 + (k % 30), ...((k * 7) % 50 < 9 ? {} : { partner: true, partnerPay: 900, partnerAge: 30 + (k % 30) }), children: [(k % 16) + 1] });

/** Who feels low, by schooling: the same at every age. */
const lowMood = (by: readonly number[]) => Object.fromEntries(['under35', '35to54', '55plus'].flatMap((age) => ['high', 'middle', 'low'].map((e, k) => [`share.mood.low.${age}.${e}`, by[k]])));

describe('the published shares', () => {
  // These people pass 35 and 55 on the way, where the share of low moods jumps in the numbers and grows in the lives: that has a test of its own.
  const ctx = flatContext({ ...MEMORY, ...NO_CIRCUMSTANCES, ...lowMood([4, 7, 13]) });

  it('stay in every year within 3 standard errors, in the 100 lives, where everything is known', () => {
    const shares = cohort(ctx, true, family);
    // 14 years of 12 levels; of drugs the 100 lives know nothing, as nothing follows from them.
    expect(shares.size).toBe(14 * 11);
    expect(shares.off(3)).toEqual([]);
  });

  it('and in the reader\'s own life, where those who know and the beliefs of those who do not add up to them', () => {
    const shares = cohort(ctx, false, family);
    // Of a couple the reader's own half only comes from an answer, and nobody answers here.
    expect(shares.off(3, ['outside'])).toEqual([]);
    for (const y of [7, 14]) {
      const { is, published } = shares.get(`outside.yes ${y}`);
      expect(is).toBeGreaterThan(0.4 * published);
      expect(is).toBeLessThan(0.7 * published);
    }
  });

  it('stay near the published one in each group of schooling too, where the odds fit the shares', () => {
    // 4, 7 and 13 of 100 feel low: odds of 1.81 and 3.59 of beginning to, as it ends equally fast for all.
    const fits = flatContext({ ...MEMORY, ...NO_CIRCUMSTANCES, 'odds.low.education.middle': 1.81, 'odds.low.education.low': 3.59 });
    const EDUCATION = ['high', 'middle', 'low'] as const;
    const shares = cohort(fits, false, (k) => ({ age: 36, start: { education: EDUCATION[k % 3] } }), (s) => `.${s.education}`);
    for (const e of EDUCATION) for (const y of [1, 5, 10, 14]) {
      const { is, published, error } = shares.get(`mood.low.${e} ${y}`);
      expect(Math.abs(is - published), `${e} ${y}: ${is} ${published}`).toBeLessThan(3 * error);
    }
    // And not by leaving them where they began: the same lives with odds of 1 come together.
    const even = cohort(flatContext({ ...MEMORY, ...NO_CIRCUMSTANCES, 'odds.low.education.middle': 1, 'odds.low.education.low': 1 }), false, (k) => ({ age: 36, start: { education: EDUCATION[k % 3] } }), (s) => `.${s.education}`);
    const apart = (of: Shares, y: number) => of.get(`mood.low.low ${y}`).is - of.get(`mood.low.high ${y}`).is;
    expect(apart(shares, 14)).toBeGreaterThan(6);
    expect(apart(even, 14)).toBeLessThan(4);
  });

  it('of low moods go by age: each age keeps its own, and who gets older comes to that of the older within four years', () => {
    const aged = flatContext({ ...MEMORY, ...NO_CIRCUMSTANCES });
    const from = (age: number) => cohort(aged, true, () => ({ age }));
    const at = (of: Shares, y: number) => of.get(`mood.low ${y}`);
    // The last ones stop before the pension: these people all earn the same, so all at once have little left, which says something about a schooling nobody told.
    for (const [age, years] of [[20, [1, 7, 14]], [38, [1, 7, 14]], [55, [1, 4, 8]]] as const) {
      const shares = from(age);
      for (const y of years) expect(Math.abs(at(shares, y).is - at(shares, y).published), `${age}, year ${y}`).toBeLessThan(3 * at(shares, y).error);
    }
    const older = from(50);
    expect(at(older, 5).published).toBeGreaterThan(1.8 * at(older, 4).published);
    expect(at(older, 5).is).toBeLessThan(at(older, 5).published - 3 * at(older, 5).error);
    for (const y of [10, 14]) expect(Math.abs(at(older, y).is - at(older, y).published), `50, year ${y}`).toBeLessThan(3 * at(older, y).error);
  });

  it('leave the separation rate of all couples where it is published', () => {
    const strong = flatContext({ ...MEMORY, ...NO_CIRCUMSTANCES, 'separation.under40': 3, 'separation.over40': 3, 'moment.wedUnder35': 0, 'moment.wed35to54': 0, 'moment.wed55plus': 0 });
    for (const ordinary of [true, false]) {
      let [parted, couples] = [0, 0];
      for (let k = 0; k < LIVES; k++) {
        const run = newRun(person({ age: 36, partner: true, partnerPay: 900, partnerAge: 36 }), strong, `s${k}`, ordinary);
        const s = start(run);
        for (let y = 0; y < 8 && s.alive && s.partner && s.partnerN === 1; y++) {
          s.separated = false;
          step(run, s, [], undefined);
          couples++;
          parted += +s.separated;
        }
      }
      expect(Math.abs(parted / couples - 0.03), `${parted} of ${couples}`).toBeLessThan(3 * Math.sqrt((0.03 * 0.97) / couples));
    }
  });

  it('a couple speaks of separating only after arguing, and the steps in between are never left out', () => {
    for (let k = 0; k < 400; k++) {
      const run = newRun(person({ partner: true, partnerPay: 900 }), ctx, `b${k}`, true);
      const s = start(run);
      const levels = FACTORS.closeness.levels;
      for (let y = 0; y < 14 && s.alive; y++) {
        const [before, n] = [s.closeness, s.partnerN];
        step(run, s, [], undefined);
        if (before && s.closeness && n === s.partnerN) expect(Math.abs(levels.indexOf(before) - levels.indexOf(s.closeness))).toBeLessThanOrEqual(1);
      }
    }
  });
});

/* ---------------------------------------------------------------- random lives */

const ctx = testContext('managed', MEMORY);
/** As the questions have it: how a child does at school is told of pupils only. */
const lifeOf = (seed: string, over: Partial<Character> = {}): Life => {
  const c = anyone(seed);
  const start = c.start?.school ? { ...c.start, school: c.start.school.map((l, k) => (c.children[k] >= 6 && c.children[k] <= 18 ? l : null)) } : c.start;
  return { character: { ...c, ...(start ? { start } : {}), ...over }, seed };
};
const answered = (life: Life, context: LifeContext) => inFull(life, context, choicesOf(life, context));
const all = Array.from({ length: 150 }, (_, k) => answered(lifeOf(`r${k}`), ctx));
const momentsOf = (r: YearRecord) => r.events.filter((e) => e.kind === 'moment');

describe('an illness', () => {
  it('makes feeling low more likely, its absence less, and not knowing comes to the average of the two', () => {
    const context = only({ ...lowMood([20, 20, 20]), 'ends.low': 50, 'share.sick.yes.55plus': 50, 'odds.low.sick.yes': 3 });
    const low = (ill: boolean | undefined) => {
      let many = 0;
      for (let k = 0; k < 12_000; k++) {
        const run = newRun(person({ age: 66, work: 'retired', start: { mood: 'well' }, ...(ill === undefined ? {} : { ill }) }), context, `i${k}`, false);
        const s = start(run);
        step(run, s, undefined, undefined);
        many += +(s.mood === 'low');
      }
      return many / 12_000;
    };
    const [ill, well, unknown] = [low(true), low(false), low(undefined)];
    expect(ill / well).toBeGreaterThan(2);
    const p = illShare(newRun(person(), context, 'x', true), 'woman', 66);
    expect(Math.abs(unknown - (p * ill + (1 - p) * well))).toBeLessThan(0.005);
  });
});

describe('random lives', () => {
  it('meet every moment', () => {
    expect([...new Set(all.flatMap(({ lived }) => lived.flatMap((r) => momentsOf(r).map((e) => e.moment!))))].sort()).toEqual(MOMENTS.map((m) => m.id).sort());
  });

  it('ask for two decisions a year at most, only for what happened in it, and never in 2040', () => {
    for (const { lived } of all) for (const r of lived) {
      const asks: readonly Ask[] = r.asks ?? [];
      expect(asks.length).toBeLessThanOrEqual(2);
      expect(r.asks === undefined || asks.length > 0).toBe(true);
      const turning = momentsOf(r).filter((e) => e.turning);
      expect(turning.map((e) => [e.moment, e.who?.[0]]).sort()).toEqual(asks.map((a) => [a.moment, a.who]).sort());
      for (const a of asks) expect(momentOf(a.moment).asks).toBeDefined();
      // Of how the two get on there is one question: its answers are the same.
      expect(asks.filter((a) => momentOf(a.moment).asks!.factor === 'care').length).toBeLessThanOrEqual(1);
      if (r.view.year === 2040) expect(asks).toEqual([]);
    }
  });

  it('remember of a child only what belongs to their age', () => {
    for (const { lived } of all) for (const r of lived) for (const p of r.view.people) {
      if (p.role !== 'child' || !p.memory) continue;
      for (const what of OF_CHILD) if (p.memory[what] !== undefined) expect(p.age >= (what === 'school' ? 6 : chain(what).ages![0]) && p.age <= 18, `${what} at ${p.age}`).toBe(true);
      if (p.memory.track) expect(p.age).toBeGreaterThan(15);
      if (p.memory.leftSchool) expect(p.memory.school ?? p.memory.skips ?? p.memory.bullied).toBeUndefined();
    }
    for (const { lived } of all) for (const r of lived) for (const e of momentsOf(r)) {
      const { ages } = momentOf(e.moment!);
      const child = r.view.people.find((p) => p.role === 'child' && p.id === e.who?.[0]);
      if (ages) expect(child!.age >= ages[0] && child!.age <= ages[1], `${e.moment} at ${child!.age}`).toBe(true);
    }
  });

  it('say why: the steps multiply out, for every moment that luck decides', () => {
    let steps = 0;
    for (const { lived } of all) for (const r of lived) for (const e of momentsOf(r)) {
      if (e.moment === 'whichSchool') continue;
      const { usual, steps: each, chance } = e.why!;
      steps += each.length;
      expect(each.reduce((x, w) => x * w.times, usual) / chance, `${e.moment}: ${JSON.stringify(e.why)}`).toBeCloseTo(1, 6);
      expect(chance).toBeGreaterThan(0);
      expect(chance).toBeLessThanOrEqual(100);
      expect(e.refs.length).toBeGreaterThan(0);
    }
    expect(steps).toBeGreaterThan(500);
  });

  it('are told in full sentences, without a gap', () => {
    for (const { lived } of all) for (const r of lived) for (const e of momentsOf(r)) {
      expect(e.text).toMatch(/^[A-Z].*\.$/);
      expect(e.text).not.toMatch(/[{}]|undefined/);
    }
  });

  it('come out the same again, with the same seed and answers', () => {
    for (const { life, lived } of all.slice(0, 30)) expect(liveTo(life, ctx, choicesOf({ character: life.character, seed: life.seed }, ctx), 2040)).toEqual(lived);
  });

  it('never meet what the reader left out, and show nothing of it', () => {
    for (const topic of TOPICS) {
      const ids = new Set<string>(MOMENTS.filter((m) => m.topic === topic).map((m) => m.id));
      for (let k = 0; k < 40; k++) {
        const { lived } = answered(lifeOf(`r${k}`, { leaveOut: [topic] }), ctx);
        for (const r of lived) {
          expect(momentsOf(r).filter((e) => ids.has(e.moment!))).toEqual([]);
          expect((r.asks ?? []).filter((a) => ids.has(a.moment))).toEqual([]);
          if (topic === 'lowMood') expect(r.view.health.mood).toBeUndefined();
          for (const { memory } of r.view.people) {
            if (topic === 'drugs') expect(memory?.drugs).toBeUndefined();
            if (topic === 'bullying') expect(memory?.bullied).toBeUndefined();
            if (topic === 'otherPeople') expect(memory?.outside).toBeUndefined();
            if (topic === 'teenParent') expect(memory?.baby).toBeUndefined();
          }
        }
      }
    }
  });
});

/* ---------------------------------------------------------------- what an answer does */

/** The state in which a question has just been asked. */
function asked(over: Partial<Character>, context: LifeContext, moment: MomentId, seed: string): { run: ReturnType<typeof newRun>; s: State; ask: Ask } | undefined {
  const run = newRun(person(over), context, seed, false);
  const s = start(run);
  while (s.i < 13) {
    step(run, s, [], undefined);
    const ask = s.asks.find((a) => a.moment === moment);
    if (ask) return { run, s, ask };
  }
  return undefined;
}
const copy = (s: State): State => ({ ...s });
const next = ({ run, s, ask }: NonNullable<ReturnType<typeof asked>>, answer?: string, ev?: LifeEvent[]): State => {
  const to = copy(s);
  if (answer) to.answers = { [ask.key]: answer } as Answers;
  step(run, to, [], ev);
  return to;
};
const couple: Partial<Character> = { partner: true, partnerPay: 900, start: { closeness: 'close', married: 'no' } };
const argues = only({ ...MEMORY, 'ends.tense': 40, 'ends.break': 40, 'ends.outside': 0, 'separation.under40': 0, 'separation.over40': 0 });

describe('an answer', () => {
  it('left open is the average of what people do, each answer as often as the shares say', () => {
    for (const m of MOMENTS) {
      if (!m.asks?.factor) continue;
      const { factor } = m.asks;
      const moved = (Object.keys(CHANCES) as Chance[]).filter((c) => (CHANCES[c].factors as readonly Factor[]).includes(factor));
      expect(moved.length, m.id).toBeGreaterThan(0);
      for (const chance of moved) {
        const shares = shareIn(ctx.numbers, factor, { age: 40 });
        const average = FACTORS[factor].levels.reduce((sum, level, l) => sum + shares[l] * chanceOf(ctx.numbers, chance, { age: 40, [factor]: level }, 0.2, 0.98), 0);
        expect(average, `${m.id} ${chance}`).toBeCloseTo(0.2, 10);
      }
    }
  });

  it('about marks changes how often they get better, and the average over the answers is the life without one', () => {
    const context = only({ ...MEMORY, 'ends.marks': 30 });
    const better: Record<string, number> = {};
    let cases = 0;
    for (let k = 0; k < 1500; k++) {
      const at = asked({ children: [8], start: { school: ['well'] } }, context, 'marksFall', `a${k}`);
      if (!at || at.s.kids[0].age > 15) continue;
      cases++;
      for (const answer of [undefined, ...FACTORS.forMarks.levels]) better[answer ?? 'none'] = (better[answer ?? 'none'] ?? 0) + +(next(at, answer).kids[0].school === 'well');
    }
    expect(cases).toBeGreaterThan(900);
    const shares = shareIn(context.numbers, 'forMarks', { age: 40 });
    const average = FACTORS.forMarks.levels.reduce((sum, l, n) => sum + shares[n] * better[l], 0);
    expect(Math.abs(average - better.none) / cases).toBeLessThan(0.03);
    // Each of the three does something here, by the test numbers.
    expect(Math.min(better.time, better.lessons, better.talkSchool)).toBeGreaterThan(better.letBe);
  });

  it('costs the hours and the money it says', () => {
    const context = only({ ...MEMORY, 'ends.marks': 30 });
    const at = Array.from({ length: 20 }, (_, k) => asked({ children: [8], start: { school: ['well'] } }, context, 'marksFall', `a${k}`)).find(Boolean)!;
    const [nothing, lessons] = [next(at, 'letBe'), next(at, 'lessons')];
    expect(nothing.savings - lessons.savings).toBeCloseTo(12 * context.numbers['answer.lessons.cost'].mid, 0);
  });

  it('to part ends the couple in that year, whatever luck says, and is told as a choice', () => {
    const at = Array.from({ length: 60 }, (_, k) => asked(couple, argues, 'argueMore', `l${k}`)).find(Boolean)!;
    expect(next(at, 'talk').partner).toBe(true);
    const events: LifeEvent[] = [];
    expect(next(at, 'leave', events).partner).toBe(false);
    expect(events.find((e) => e.kind === 'separated')).toMatchObject({ text: expect.stringMatching(/^You separate from your partner/) });
    expect(events.find((e) => e.kind === 'separated')!.why).toBeUndefined();
  });

  it('to getting married: they do, unless the reader says "not now"', () => {
    const context = only({ 'moment.wedUnder35': 50, 'moment.wed35to54': 50, 'moment.wed55plus': 50 });
    const at = Array.from({ length: 20 }, (_, k) => asked(couple, context, 'wedding', `w${k}`)).find(Boolean)!;
    for (const [answer, married] of [[undefined, 'yes'], ['marry', 'yes'], ['letBe', 'no']] as const) expect(next(at, answer).married, `${answer}`).toBe(married);
    // Paid once.
    const paid = (answer: string) => next(at, answer, []).flow!.oneOff;
    expect(paid('marry') - paid('letBe')).toBeCloseTo(context.numbers['wedding.cost'].mid, 0);
    // Of a couple of whom nobody told whether they are married, nothing is asked.
    expect(asked({ partner: true, partnerPay: 900 }, context, 'wedding', 'w0')).toBeUndefined();
  });

  it('new couples marry at once as often as the number says, and the others later: the reader is asked, the 100 lives do it and pay for it', () => {
    const context = only({ 'ordinary.partnerUnder40': 60, 'moment.wedAtOnce': 30 });
    const met = { asks: 0, married: 0, all: 0 };
    for (let k = 0; k < 1500; k++) {
      for (const ordinary of [true, false]) {
        const run = newRun(person({ age: 28, savings: 50_000 }), context, `n${k}`, ordinary);
        const s = start(run);
        step(run, s, undefined, undefined);
        if (!s.partner) continue;
        if (!ordinary) {
          expect(s.married).toBe('no');
          met.asks += +s.asks.some((a) => a.key === 'wedding');
          continue;
        }
        met.all++;
        met.married += +(s.married === 'yes');
        const was = s.married;
        const events: LifeEvent[] = [];
        step(run, s, undefined, events);
        expect([s.married, s.flow!.oneOff >= context.numbers['wedding.cost'].mid]).toEqual([was, was === 'yes']);
      }
    }
    expect(met.all).toBeGreaterThan(700);
    for (const n of [met.asks, met.married]) expect(Math.abs(n / met.all - 0.3)).toBeLessThan(3 * Math.sqrt((0.3 * 0.7) / met.all));
  });

  it('only to see someone makes it the reader who does, and it does not weigh on their own mood', () => {
    const context = only({ 'moment.someoneInterested': 60, 'ends.low': 30, ...lowMood([20, 20, 20]), 'odds.low.outside.yes': 3 });
    const at = Array.from({ length: 20 }, (_, k) => asked(couple, context, 'someoneInterested', `o${k}`)).find(Boolean)!;
    expect(next(at, undefined).outside).not.toBe('yes');
    const sees = next(at, 'see');
    expect([sees.outside, sees.partnerSees]).toEqual(['yes', false]);
    expect(next(at, 'keepAway').outside).not.toBe('yes');
  });

  it('that is not possible counts as none', () => {
    const context = only({ 'share.track.trade': 30 });
    for (const [school, track] of [['badly', 'trade'], ['well', 'theory']] as const) {
      const at = asked({ children: [14], start: { school: [school] } }, context, 'whichSchool', 'x')!;
      expect(at.ask.key).toBe('whichSchool/child1');
      expect(at.ask.not?.theory !== undefined).toBe(school === 'badly');
      expect(next(at, 'theory').kids[0].track).toBe(track);
      expect(next(at, 'trade').kids[0].track).toBe('trade');
    }
  });

  it('that costs more than they have is not possible, with the reason, as a change they choose is', () => {
    const poor = { savings: 0, pay: 300 };
    const cases: [Partial<Character>, LifeContext, MomentId, string, LifeNumberId, string][] = [
      [{ children: [8], start: { school: ['well'] } }, only({ ...MEMORY, 'ends.marks': 30 }), 'marksFall', 'lessons', 'answer.lessons.cost', ' a month'],
      [couple, argues, 'argueMore', 'counsel', 'answer.counsel.cost', ''],
      [couple, only({ 'moment.wedUnder35': 50, 'moment.wed35to54': 50, 'moment.wed55plus': 50 }), 'wedding', 'marry', 'wedding.cost', ''],
    ];
    for (const [who, context, moment, answer, cost, often] of cases) {
      const met = (over: Partial<Character>) => Array.from({ length: 60 }, (_, k) => asked({ ...who, ...over }, context, moment, `d${k}`)).find(Boolean)!;
      const rich = met({ savings: 90_000 });
      expect(rich.ask.not?.[answer], answer).toBeUndefined();
      const at = met({ ...poor, partnerPay: 0 });
      expect(at.ask.not?.[answer], answer).toMatch(new RegExp(`^It costs about €[\\d,]+${often}, more than your savings and what you have left in a year\\.$`));
      // Chosen all the same, it costs nothing and changes nothing. Nobody marries then either.
      const paid = (a: string | undefined) => next(at, a, []).flow!.oneOff;
      expect(paid(answer)).toBe(paid(undefined));
      if (answer === 'marry') expect([next(at, answer).married, next(at, undefined).married]).toEqual(['no', 'no']);
      expect(context.numbers[cost].mid).toBeGreaterThan(0);
    }
  });

  it('without a question does nothing', () => {
    const run = newRun(person(couple), argues, 'n', false);
    const s = start(run);
    s.answers = { argueMore: 'leave', wedding: 'marry' };
    step(run, s, [], undefined);
    expect([s.partner, s.married]).toEqual([true, 'no']);
  });
});

/* ---------------------------------------------------------------- children who take a turn */

describe('a child', () => {
  it('goes to a trade school as often as the share says, whoever does badly at school among them', () => {
    const context = flatContext({ ...MEMORY, 'share.track.trade': 40, 'moment.wantsToQuit': 0 });
    let [trade, all_] = [0, 0];
    for (let k = 0; k < 3000; k++) {
      const run = newRun(person({ children: [14], partner: true, partnerPay: 900 }), context, `t${k}`, true);
      const s = start(run);
      step(run, s, [], undefined);
      step(run, s, [], undefined);
      const kid = [...s.kids, ...s.away][0];
      if (!kid) continue;
      all_++;
      trade += +(kid.track === 'trade');
    }
    expect(Math.abs(trade / all_ - 0.4)).toBeLessThan(3.5 * Math.sqrt(0.24 / all_));
  });

  it('who leaves school works from 16 on at the earliest, does not study, and has work as often as such young people do at 19', () => {
    const context = only({ 'moment.wantsToQuit': 100, 'moment.quits': 100, 'grown.workLeft': 50, 'grown.study': 90 });
    let [works, n, first] = [0, 0, 0];
    for (let k = 0; k < 1500; k++) {
      const life: Life = { character: person({ children: [14] }), seed: `q${k}` };
      const lived = liveTo(life, context, {}, 2031);
      const does = lived.map((r) => r.view.people.find((p) => p.role === 'child')!);
      // No chance is above 98 of 100, so a few stay a year longer.
      const left = does.filter((p) => p.memory?.leftSchool).map((p) => p.age);
      expect([16, 17, 18, 19].slice(-left.length)).toEqual(left);
      first += +(left[0] === 16);
      for (const p of does.filter((x) => x.memory?.leftSchool)) expect(['working', 'out']).toContain(p.does);
      n++;
      works += +(does.at(-1)!.does === 'working');
    }
    expect(first / n).toBeGreaterThan(0.93);
    expect(Math.abs(works / n - 0.5)).toBeLessThan(3.5 * Math.sqrt(0.25 / n));
  });

  it('goes on to study as often as published, those who left school among them', () => {
    const context = flatContext({ ...MEMORY, ...NO_CIRCUMSTANCES, 'grown.study': 55, 'moment.wantsToQuit': 10, 'moment.quits': 30, 'moment.teenParent': 0 });
    let [study, n, left] = [0, 0, 0];
    for (let k = 0; k < 5000; k++) {
      const run = newRun(person({ children: [14], partner: true, partnerPay: 900 }), context, `s${k}`, true);
      const s = start(run);
      while (s.i < 5 && s.alive) step(run, s, [], undefined);
      if (!s.grown[0]) continue;
      n++;
      left += +(s.grown[0].left !== undefined);
      study += +(s.grown[0].does === 'student');
    }
    expect(left).toBeGreaterThan(200);
    // Without children of their own, as they go on less often and the published share does not hold them apart.
    expect(Math.abs(study / n - 0.55), `${study / n}`).toBeLessThan(0.03);
  });

  it('who becomes a parent lives with the baby where the reader offers it, and it costs money and hours', () => {
    const context = only({ 'moment.teenParent': 100 });
    const at = asked({ children: [14], savings: 60_000 }, context, 'teenParent', 'p')!;
    expect(at.s.kids[0]).toMatchObject({ age: 15, expects: true });
    const [away, here] = [next(at, undefined), next(at, 'helpBaby')];
    expect([away.kids[0].baby, here.kids[0].baby]).toEqual([{ born: 2, home: false }, { born: 2, home: true }]);
    const { run } = at;
    expect(childCost(run, here, moneyOf(run, here, here.i), here.kids[0])).toBeGreaterThan(childCost(run, away, moneyOf(run, away, away.i), away.kids[0]));
    expect(freeHours(run, here, here.i)).toBeLessThan(freeHours(run, away, away.i));
    // Both are told, with what they change.
    const told = (answer?: string) => {
      const events: LifeEvent[] = [];
      next(at, answer, events);
      return events.map((e) => e.text).find((t) => t.includes('has a baby'));
    };
    expect(told()).toBe('Your child has a baby. The young parents and the other family look after it.');
    expect(told('helpBaby')).toMatch(/^Your child has a baby\. Both live with you: your costs go up by about €\d+ a month, and you have about \d+ fewer free hours a week\.$/);
    // It happens once.
    step(run, here, [], undefined);
    expect(here.asks).toEqual([]);
  });

  it('has a tense home where their parents argue or speak of separating, and a parted one after they separate', () => {
    const context = only({ 'ends.marks': 30, 'share.school.badly.middle': 10, 'odds.marksDown.home.tense': 4, 'odds.marksDown.home.parted': 1, 'share.home.tense': 15, 'share.home.parted': 0 });
    const falls = (closeness: LevelOf<'closeness'>) => {
      let n = 0;
      for (let k = 0; k < 1500; k++) {
        const run = newRun(person({ partner: true, partnerPay: 900, children: [8], start: { school: ['well'] } }), context, `h${k}`, false);
        const s = start(run);
        s.closeness = closeness;
        step(run, s, [], undefined);
        n += +(s.kids[0].school !== 'well');
      }
      return n;
    };
    const [calm, tense, apart] = [falls('close'), falls('tense'), falls('break')];
    expect(tense).toBe(apart);
    expect(tense).toBeGreaterThan(2.5 * calm);
  });
});

/* ---------------------------------------------------------------- the 100 lives and what is asked before */

describe('what it leaves alone', () => {
  it('the luck of everything older: with no rates and no odds a life is the one it was', () => {
    for (let k = 0; k < 20; k++) {
      const life = lifeOf(`old${k}`);
      const kinds = (l: Life) => liveTo(l, testContext('managed'), {}, 2040).map((r) => [r.view.money, r.events.filter((e) => e.kind !== 'moment').map((e) => e.text)]);
      expect(kinds({ ...life, character: { ...life.character, leaveOut: [...TOPICS] } })).toEqual(kinds(life));
    }
  });

  it('the 100 lives: no questions, nothing told, and the reader\'s answers only up to the year they are in', () => {
    expect(JSON.stringify(hundred(person({ ...couple, children: [13] }), ctx))).not.toMatch(/moment|asks/);
    const run = newRun(person({ ...couple, children: [13] }), ctx, 'x', true);
    const s = start(run);
    while (s.i < 14 && s.alive) {
      const ev: LifeEvent[] = [];
      step(run, s, [], undefined);
      expect([s.asks, ev]).toEqual([[], []]);
    }
    const { life } = all.find(({ life: l }) => l.answers)!;
    const choices = choicesOf({ character: life.character, seed: life.seed }, ctx);
    expect(tryAction(life, ctx, choices, 2034, 'course')).toEqual(tryAction({ ...life, answers: Object.fromEntries(Object.entries(life.answers!).filter(([y]) => Number(y) <= 2034)) }, ctx, choices, 2034, 'course'));
  });

  it('what the year began with is read before anything changes it', () => {
    const run = newRun(person(couple), argues, 'y', false);
    const s = start(run);
    const was = rememberStart(run, s);
    act(run, s, 'marry', undefined);
    expect(was).toMatchObject({ closeness: 'close', partner: true });
  });
});

describe('names in a text', () => {
  const child = (n: number, age: number) => ({ id: `child${n}`, role: 'child', age });
  it('say which child it is only where there are several', () => {
    const text = 'You find out that {child} is late. {child} knows.';
    expect(saying(text, [child(1, 14)], 'child1')).toBe('You find out that your child is late. Your child knows.');
    expect(saying(text, [child(1, 14), child(2, 9)], 'child2')).toBe('You find out that your child of 9 is late. Your child of 9 knows.');
    expect(saying('{child} sings.', [child(1, 9), child(2, 9)], 'child2')).toBe('The second of your children of 9 sings.');
    expect(saying('{partner} sings.', [], 'partner1')).toBe('Your partner sings.');
  });
  it('keep the key of each child apart', () => {
    const keys: AskKey[] = [askKey('bullied', 1), askKey('bullied', 2), askKey('wedding')];
    expect(keys).toEqual(['bullied/child1', 'bullied/child2', 'wedding']);
  });
});
