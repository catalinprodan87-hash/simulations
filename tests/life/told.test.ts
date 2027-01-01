// @vitest-environment node
/*
 * Random lives with the numbers of the app: what the sentences of a year say must be what that year shows, and nothing of a partner's
 * work, the home or the people around the reader changes without a word. More lives than in a normal run:
 *   LIVES=6000 npx vitest run tests/life/told.test.ts
 */
import { expect, it } from 'vitest';
import { FUTURE_IDS, type Year } from '../../src/data/years';
import { actionWhy } from '../../src/life/actions';
import { ifInLife, liveTo } from '../../src/life/engine';
import { luck } from '../../src/life/luck';
import { IF_EVENTS, type AndIf, type Life, type LifeContext, type YearRecord } from '../../src/life/types';
import { answered } from './answered';
import { MEMORY } from './memoryNumbers';
import { anyone, choicesOf, contexts, wrongs } from './randomLives';
import { testContext } from './testNumbers';

const LIVES = Number(process.env.LIVES ?? 300);

type Found = Map<string, { count: number; first: string }>;

/** Every year of a life beside the one before it; what is wrong goes into `found`. */
function check(found: Found, life: Life, ctx: LifeContext, lived: YearRecord[], about: string) {
  const stopped = new Set<string>();
  for (let i = 1; i < lived.length; i++) {
    for (const what of wrongs(life.character, lived[i - 1], lived[i], stopped, (id, v) => actionWhy(id, v, ctx, v.year).text)) {
      const f = found.get(what);
      if (f) f.count++;
      else found.set(what, { count: 1, first: `${life.seed} ${ctx.world.future} ${lived[i].view.year} left ${lived[i - 1].view.money.left.toFixed(0)} to ${lived[i].view.money.left.toFixed(0)}, savings ${lived[i].view.money.savings.toFixed(0)}: ${lived[i].events.map((e) => e.text).join(' | ')} :: ${JSON.stringify(life.character)} ${about}` });
    }
  }
}
const said = (found: Found) => [...found].map(([what, f]) => `${what}: ${f.count} times; ${f.first}`);

it(`${LIVES} random lives: every sentence agrees with its year, and nothing changes without a word`, () => {
  const found: Found = new Map();
  let years = 0;
  for (let k = 0; k < LIVES; k++) {
    const life = { character: anyone(`told${k}`), seed: `told${k}` };
    const ctx = contexts[FUTURE_IDS[k % 3]];
    const choices = choicesOf(life, ctx);
    const lived = liveTo(life, ctx, choices, 2040);
    years += lived.length - 1;
    check(found, life, ctx, lived, JSON.stringify(choices));
  }
  expect(years).toBe(14 * LIVES);
  expect(said(found)).toEqual([]);
}, 600_000);

it(`${LIVES / 2} random lives with answers to what they ask, with much happening: the same holds`, () => {
  const found: Found = new Map();
  let answers = 0;
  for (let k = 0; k < LIVES / 2; k++) {
    const first = { character: anyone(`asked${k}`), seed: `asked${k}` };
    const ctx = k % 2 ? contexts[FUTURE_IDS[k % 3]] : testContext(FUTURE_IDS[k % 3], MEMORY);
    const choices = choicesOf(first, ctx);
    const { life, lived } = answered(first, ctx, choices);
    answers += Object.values(life.answers ?? {}).flatMap((a) => Object.keys(a!)).length;
    check(found, life, ctx, lived, JSON.stringify([choices, life.answers]));
  }
  expect(answers).toBeGreaterThan(LIVES / 2);
  expect(said(found)).toEqual([]);
}, 600_000);

it(`"And if?" in ${LIVES} random lives with changes: the same holds with it, and nothing before that year is touched`, () => {
  const found: Found = new Map();
  const made = new Set<string>();
  for (let k = 0; k < LIVES; k++) {
    const life = { character: anyone(`if${k}`), seed: `if${k}` };
    const ctx = contexts[FUTURE_IDS[k % 3]];
    const choices = choicesOf(life, ctx);
    const own = liveTo(life, ctx, choices, 2040);
    const q: AndIf = { event: IF_EVENTS[k % IF_EVENTS.length], year: (2027 + Math.floor(luck(life.seed, 'asked', 2026) * 14)) as Year };
    const { years, place } = ifInLife(life, ctx, choices, q);
    expect(years.slice(0, q.year - 2026), `${life.seed} before ${q.year}`).toEqual(own.slice(0, q.year - 2026));
    if (place === 'made') {
      made.add(q.event);
      expect(years[q.year - 2026], `${life.seed}: ${q.event} in ${q.year} shows`).not.toEqual(own[q.year - 2026]);
    } else expect(years, `${life.seed}: ${q.event} in ${q.year} is ${place}`).toEqual(own);
    check(found, life, ctx, years, `${JSON.stringify(q)} ${JSON.stringify(choices)}`);
  }
  expect([...made].sort()).toEqual([...IF_EVENTS].sort());
  expect(said(found)).toEqual([]);
}, 600_000);
