// @vitest-environment node
// What a life remembers of the people close to the reader: the published shares stay as they are, in every year, and what is asked, answered and told fits.
import { describe, expect, it, vi } from 'vitest';
import { CHANCES, FACTORS, type Chance, type Factor, type LevelOf } from '../../src/life/factors';
import { hundred, liveTo, tryAction } from '../../src/life/engine';
import { act } from '../../src/life/engine/act';
import { rememberStart } from '../../src/life/engine/memory';
import { childCost, freeHours, moneyOf } from '../../src/life/engine/money';
import { newRun, type Run, type State } from '../../src/life/engine/state';
import type { Trail } from '../../src/life/engine/why';
import { step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import { illShare, schoolingOf, separationChance } from '../../src/life/engine/chances';
import { MOMENTS, TOPICS, askKey, momentOf, saying, type Answers, type AskKey, type MomentId } from '../../src/life/moments';
import type { ActionId, LifeNumberId } from '../../src/life/numbers';
import { judge, leftBy } from '../../src/life/engine/chosen';
import { chanceAfter, chanceOf, kindsIn, shareIn, type Known } from '../../src/life/odds';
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
    ];
    for (const [who, context, moment, answer, cost, often] of cases) {
      const met = (over: Partial<Character>) => Array.from({ length: 60 }, (_, k) => asked({ ...who, ...over }, context, moment, `d${k}`)).find(Boolean)!;
      const rich = met({ savings: 90_000 });
      expect(rich.ask.not?.[answer], answer).toBeUndefined();
      const at = met({ ...poor, partnerPay: 0 });
      expect(at.ask.not?.[answer], answer).toMatch(new RegExp(`^It costs about €[\\d,]+${often}, more than your savings and what you have left in a year\\.$`));
      // Chosen all the same, it costs nothing and changes nothing.
      const paid = (a: string | undefined) => next(at, a, []).flow!.oneOff;
      expect(paid(answer)).toBe(paid(undefined));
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

/* ---------------------------------------------------------------- weddings */

describe('a wedding', () => {
  const ALL_WED = { 'moment.wedUnder35': 50, 'moment.wed35to54': 50, 'moment.wed55plus': 50 } as const;
  const weds = only(ALL_WED);
  const townHall = weds.numbers['wedding.townHall'].mid;
  const met = (over: Partial<Character>, context = weds) => Array.from({ length: 60 }, (_, k) => asked({ ...couple, ...over }, context, 'wedding', `d${k}`)).find(Boolean)!;
  const poor = { savings: 0, pay: 300, partnerPay: 0 };
  const told = (events: LifeEvent[]) => events.find((e) => e.text.startsWith('You and your partner marry'))?.text;

  it('is never refused for its cost: who cannot pay for the usual one marries at the town hall, and the year says which it was', () => {
    for (const [over, cost, text] of [
      [{ savings: 90_000 }, weds.numbers['wedding.cost'].mid, 'You and your partner marry, for about €4,000 after what the guests give.'],
      [poor, townHall, 'You and your partner marry at the town hall, for about €1,000.'],
    ] as const) {
      const at = met(over);
      expect(at.ask.not?.marry).toBeUndefined();
      for (const answer of [undefined, 'marry']) {
        const events: LifeEvent[] = [];
        const s = next(at, answer, events);
        expect([s.married, s.flow!.oneOff, told(events)]).toEqual(['yes', cost, text]);
      }
    }
    // The 100 lives go by the same rule.
    for (let k = 0; k < 20; k++) {
      const run = newRun(person({ ...couple, ...poor }), only({ ...ALL_WED, 'moment.wedUnder35': 100, 'moment.wed35to54': 100 }), `h${k}`, true);
      const s = start(run);
      step(run, s, [], []);
      expect([s.married, s.flow!.oneOff]).toEqual(['yes', townHall]);
    }
  });

  it('is paid once in the 100 lives too, whoever asked for it', () => {
    const context = only({ 'moment.wedUnder35': 100, 'moment.wed35to54': 100, 'moment.wed55plus': 100 });
    const { run, s } = met({ savings: 90_000 }, context);
    const cost = context.numbers['wedding.cost'].mid;
    for (const [answer, chosen, paid, married] of [[undefined, [], cost, 'yes'], ['marry', [], cost, 'yes'], ['marry', ['marry'], cost, 'yes'], [undefined, ['marry'], cost, 'yes'], ['letBe', [], 0, 'no']] as const) {
      const other = newRun(run.c, context, 'other', true, run.seen);
      const to = { ...copy(s), ...(answer ? { answers: { wedding: answer } as Answers } : {}) };
      step(other, to, chosen, []);
      expect([to.flow!.oneOff, to.married], `${answer} ${chosen}`).toEqual([paid, married]);
    }
  });

  it('never comes to a reader who was not asked, whatever else the year asks', () => {
    const context = flatContext({ ...MEMORY, ...ALL_WED, 'moment.someoneInterested': 60 });
    let [weddings, full] = [0, 0];
    for (let k = 0; k < 400; k++) {
      const run = newRun(person({ age: 38, savings: 20_000, ...couple, children: [13, 15], start: { closeness: 'tense', married: 'no' } }), context, `u${k}`, false);
      const s = start(run);
      while (s.i < 12 && s.alive) {
        const [before, asks] = [s.married, s.asks];
        const events: LifeEvent[] = [];
        step(run, s, [], events);
        if (before === 'no' && s.married === 'yes') {
          weddings++;
          full += +(asks.length === 2);
          expect(asks.map((a) => a.key)).toContain('wedding');
        }
        expect(s.asks.length).toBeLessThanOrEqual(2);
        // Who speaks of it is asked: without the question there would be no wedding, and the rate is that of weddings.
        if (s.i < 14 && events.some((e) => e.moment === 'wedding')) expect(s.asks.map((a) => a.key)).toContain('wedding');
      }
    }
    expect(weddings).toBeGreaterThan(100);
    expect(full).toBeGreaterThan(20);
  });

  // Marrying itself 1.5 times, and who marries the rest of the 3.
  const GAP = { ...ALL_WED, 'odds.separate.married.no': 3, 'act.marry.effect': 1.5, 'separation.under40': 2, 'separation.over40': 1 } as const;
  const gap = only(GAP);
  const begin = (over: Partial<Character>, context: LifeContext, seed = 'c', ordinary = false) => {
    const run = newRun(person({ ...couple, ...over }), context, seed, ordinary);
    return { run, s: start(run) };
  };
  const with_ = (married: 'yes' | 'no' | undefined) => ({ start: { closeness: 'close', married } }) as Partial<Character>;
  /** How much less likely they are to part than the same couple unmarried, of whom nothing has shown that they come to marry. */
  const less = (run: Run, s: State) => {
    const plain = begin(with_('no'), run.ctx).s;
    return separationChance(run, { ...s, married: 'no', weds: false, closeness: 'close', coupleYears: plain.coupleYears }) / separationChance(run, s);
  };

  it('that is asked about shows who they are, whatever is answered; only marrying adds the rest, and the same with an answer and without', () => {
    const at = met({ savings: 90_000 }, gap);
    // From the question on.
    expect([at.s.married, less(at.run, at.s)]).toEqual(['no', expect.closeTo(2, 9)]);
    const [open, no, yes] = [undefined, 'letBe', 'marry'].map((a) => next(at, a));
    expect([open, no, yes].map((s) => [s.partner, s.married, less(at.run, s)])).toEqual([[true, 'yes', expect.closeTo(3, 9)], [true, 'no', expect.closeTo(2, 9)], [true, 'yes', expect.closeTo(3, 9)]]);
    expect(separationChance(at.run, yes)).toBe(separationChance(at.run, open));
    expect(separationChance(at.run, no) / separationChance(at.run, yes)).toBeCloseTo(1.5, 9);
    // Later all the same: then the rest is added.
    act(at.run, no, 'marry', undefined);
    expect(less(at.run, no)).toBeCloseTo(3, 9);
  });

  it('that is chosen without the question adds only what marrying itself does, until the question would have come', () => {
    const never = only({ ...GAP, 'moment.wedUnder35': 0, 'moment.wed35to54': 0, 'moment.wed55plus': 0 });
    const { run, s } = begin(with_('no'), never);
    step(run, s, ['marry'], undefined);
    expect([s.married, less(run, s)]).toEqual(['yes', expect.closeTo(1.5, 9)]);
    // The same lives with and without the change: one that is asked, and marries without an answer, catches up in the year of the question.
    for (const ordinary of [false, true]) {
      let came = 0;
      for (let k = 0; k < 60; k++) {
        const context = only({ ...GAP, 'moment.wedUnder35': 15, 'moment.wed35to54': 15, 'moment.wed55plus': 15, 'separation.under40': 0.001, 'separation.over40': 0.001 });
        const [a, b] = [begin(with_('no'), context, `t${k}`, ordinary), begin(with_('no'), context, `t${k}`, ordinary)];
        for (let y = 0; y < 10; y++) {
          const events: LifeEvent[] = [];
          step(a.run, a.s, y === 0 ? ['marry'] : [], events);
          step(b.run, b.s, [], undefined);
          expect(a.s.weds, `${k} ${y}`).toBe(b.s.weds);
          // Nobody asks the married, and nobody is told.
          expect([a.s.asks.some((q) => q.key === 'wedding'), events.some((e) => e.moment === 'wedding')]).toEqual([false, false]);
          came += +(y === 9 && a.s.weds === true);
          expect(separationChance(b.run, b.s) / separationChance(a.run, a.s)).toBeCloseTo(b.s.married === 'yes' ? 1 : 1.5, 9);
        }
      }
      expect(came).toBeGreaterThan(30);
    }
  });

  it('before this life, and one of couples of whom nobody told, count as the published gap says', () => {
    const [yes, no] = [begin(with_('yes'), gap), begin(with_('no'), gap)];
    expect(less(yes.run, yes.s)).toBeCloseTo(3, 9);
    expect(less(no.run, no.s)).toBe(1);
    // Not told: the average of both, and with a wedding never less than of a couple known to be married.
    for (const age of [30, 50]) {
      for (const effect of [1.2, 2.9]) {
        const context = only({ ...GAP, 'act.marry.effect': effect });
        const { run, s } = begin({ ...with_(undefined), age, partnerAge: age }, context);
        const before = separationChance(run, s);
        act(run, s, 'marry', undefined);
        const known = begin({ ...with_('yes'), age, partnerAge: age }, context);
        expect([s.married, separationChance(run, s)]).toEqual(['yes', expect.closeTo(Math.max(before / effect, separationChance(known.run, known.s)), 12)]);
      }
    }
    // Marrying itself cannot make more than the whole gap.
    const small = only({ ...GAP, 'odds.separate.married.no': 1.2 });
    const { run, s } = begin(with_('no'), small);
    const before = separationChance(run, s);
    act(run, s, 'marry', undefined);
    expect(before / separationChance(run, s)).toBeCloseTo(1.2, 9);
  });

  it('is told in two steps by "Why?": that they came to marry, and marrying', () => {
    const at = met({ savings: 90_000 }, gap);
    const steps = (s: State, run = at.run) => {
      const trail: Trail = { usual: 0, who: '', refs: [], steps: [] };
      const chance = separationChance(run, s, trail);
      expect((trail.usual / 100) * trail.steps.reduce((p, x) => p * x.times, 1)).toBeCloseTo(chance, 12);
      return trail.steps.map((x) => [x.what, x.from]);
    };
    const WHO = ['a couple that comes to marry, also before the wedding', 'life'];
    expect(steps(at.s)).toEqual(expect.arrayContaining([['live together unmarried', 'you'], WHO]));
    expect(steps(next(at, 'letBe')).map(([w]) => w)).not.toContain('marrying');
    expect(steps(next(at, 'marry')).slice(-2)).toEqual([WHO, ['marrying', 'life']]);
    expect(steps(next(at, 'marry')).map(([w]) => w)).toContain('lived together unmarried until then');
    const { run, s } = begin(with_('no'), gap);
    act(run, s, 'marry', undefined);
    expect(steps(s).at(-1)).toEqual(['marrying', 'life']);
    expect(steps(s)).not.toContainEqual(WHO);
    const told = begin(with_('yes'), gap);
    expect(steps(told.s, told.run)).toContainEqual(['are married', 'you']);
  });
});

/* ---------------------------------------------------------------- answers and changes of one year */

describe('an answer and a change in the same year', () => {
  const at = (() => {
    const found = Array.from({ length: 60 }, (_, k) => asked({ ...couple, age: 30, savings: 60_000, pay: 900, partnerPay: 0 }, only({ ...MEMORY, 'ends.tense': 40, 'ends.break': 0, 'ends.outside': 0, 'separation.under40': 0, 'separation.over40': 0, 'moment.wedUnder35': 0, 'moment.wed35to54': 0, 'moment.wed55plus': 0 }), 'argueMore', `b${k}`)).find(Boolean)!;
    return found;
  })();
  const judged = (answer: string | undefined, id: ActionId) => judge(at.run, { ...copy(at.s), answers: answer ? ({ argueMore: answer } as Answers) : undefined }, [id]).changes[0].no;

  it('to part leaves no room for what parting does not go with, and says so', () => {
    for (const id of ['marry', 'child', 'abroad'] as const) expect(judged('leave', id)?.text, id).toMatch(/^You answered this year that you two separate\. /);
    expect(judged('leave', 'check')).toEqual(judged(undefined, 'check'));
    const to = { ...copy(at.s), answers: { argueMore: 'leave' } as Answers };
    const events: LifeEvent[] = [];
    const done = step(at.run, to, ['marry'], events);
    expect([to.partner, done, to.flow!.oneOff]).toEqual([false, [{ id: 'marry', result: 'notPossible' }], 0]);
    expect(events.some((e) => e.text.startsWith('You and your partner marry'))).toBe(false);
  });

  it('takes its hours and its money before the changes are judged', () => {
    const left = (answer: string | undefined) => leftBy(judge(at.run, { ...copy(at.s), savings: 9000, answers: answer ? ({ argueMore: answer } as Answers) : undefined }, []).after());
    const [nothing, counsel, time] = [left(undefined), left('counsel'), left('time')];
    const n = (id: LifeNumberId) => at.run.n(id);
    expect(nothing.money - counsel.money).toBeCloseTo(n('answer.counsel.cost'), 6);
    expect(nothing.hours - counsel.hours).toBeCloseTo(n('answer.counsel.hours'), 6);
    expect(nothing.hours - time.hours).toBeCloseTo(n('answer.time.hours'), 6);
    // Enough for the check or for the counsellor, not for both: the reason says what took the rest.
    const s = { ...copy(at.s), savings: 700, pay: 0, answers: { argueMore: 'counsel' } as Answers };
    expect(judge(at.run, { ...s, answers: undefined }, ['check']).changes[0].no).toBeNull();
    expect(judge(at.run, s, ['check']).changes[0].no?.text).toMatch(/^After what you answered this year, it costs about /);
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

  it('with less schooling at home wants to leave school more often and then does so more often: the two together make the gap', () => {
    const context = only({ 'moment.wantsToQuit': 5, 'moment.quits': 27, 'odds.quit.education.middle': 1.7, 'odds.quits.education.middle': 1.7, 'odds.quit.education.low': 4, 'odds.quits.education.low': 4 });
    const { numbers } = context;
    const wish = (e: 'high' | 'middle' | 'low') => chanceOf(numbers, 'quit', { age: 45, education: e, ofTwo: true }, 0.05);
    const leaves = (known: Partial<Known>) => chanceAfter(numbers, 'quit', 'quits', { age: 45, ...known }, 0.27, 0.98);
    for (const [e, times] of [['middle', 1.7], ['low', 4]] as const) {
      expect(wish(e) / wish('high')).toBeCloseTo(times, 9);
      expect(leaves({ education: e, ofTwo: true }) / leaves({ education: 'high', ofTwo: true })).toBeCloseTo(times, 9);
    }
    // Of everybody who wants to leave, as many do as the number says, though more of them have little schooling at home than of all children.
    expect(leaves({ ofTwo: true })).toBeCloseTo(0.27, 9);
    const of = (['high', 'middle', 'low'] as const).map((e, k) => ({ wants: kindsIn(numbers, 'quit', { age: 45 }).filter((p) => p.levels[0] === k).reduce((sum, p) => sum + p.share * p.factor, 0), then: leaves({ education: e, ofTwo: true }) }));
    expect(of.reduce((sum, x) => sum + x.wants * x.then, 0) / of.reduce((sum, x) => sum + x.wants, 0)).toBeCloseTo(0.27, 9);
    // One parent told theirs: between that schooling alone and a higher one of the other.
    const one = leaves({ ofTwo: 'low' });
    expect(one).toBeLessThan(leaves({ education: 'low', ofTwo: true }));
    expect(one).toBeGreaterThan(leaves({ education: 'high', ofTwo: true }));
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
