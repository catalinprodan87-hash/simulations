// @vitest-environment node
/*
 * Someone who lives in Titan and never moves lives the life of version 1, to the last cent and word. version1.json holds the test
 * numbers and city numbers of that day and a fingerprint of 36 lives in each future, made with the code of version 1 (commit 81a27ab).
 * Moves abroad are left out: they now earn a pension there.
 *
 * Some of these lives differ from version 1, because a rule or a sentence of it was wrong. Each has its new fingerprint, and in `changed` the first
 * year that differs and why. What was corrected:
 * 1. What a year offers is judged by the state the reader saw, before pay moves and before last year's course has ended.
 * 2. The fees of selling and buying a home are paid out of the money of that deal, not out of the part of the year's money that people
 *    would have spent.
 * 3. Whoever buys a home with a loan puts their savings into it and borrows what is missing, not the most that a bank lends.
 * 4. A separation halves what the two saved together, not only the home.
 * 5. Words only: an illness is told by what it takes off the pay, a quiet year names every source of an income that changed, and a sale
 *    names a loan only where there was one.
 *
 * What played lives of version 3 corrected in the words of a debt, a month that goes short and a pension is put back by oldWords.ts.
 *
 * Since version 3 partners, children and parents have lives of their own, so only the lives in which there was never anybody
 * are compared: three of the 36. version2.test.ts does the same for 48 more people.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { FUTURE_IDS, type FutureId, type LifeNumber } from '../../src/data/schema';
import { liveTo } from '../../src/life/engine';
import { LIFE_NUMBER_IDS } from '../../src/life/numbers';
import type { Character, Choices, CityWorld, LifeContext, YearRecord } from '../../src/life/types';
import { oldWords } from './oldWords';
import { TEST_VALUES, oldTenure } from './testNumbers';

type Frozen = {
  numbers: Record<string, [number, number, number]>;
  worlds: Record<FutureId, CityWorld>;
  lives: { character: Omit<Character, 'place'>; seed: string; choices: Choices; lived: Record<FutureId, string>; changed?: Partial<Record<FutureId, string>> }[];
};
const v1 = JSON.parse(readFileSync('tests/life/version1.json', 'utf8')) as Frozen;

/** The numbers of version 1 where it had them; what is new takes today's test values, but nobody in Titan travels longer than before, and years in a job count as they did then. */
const then = oldTenure(v1.numbers['act.raise.newJobRisk']) as Record<string, [number, number, number]>;
const numbers = Object.fromEntries(
  LIFE_NUMBER_IDS.map((id) => {
    const [low, mid, high] = id === 'commute.titan' ? [0, 0, 0] : (then[id] ?? v1.numbers[id === 'price.titan' ? 'home.price' : id] ?? TEST_VALUES[id]);
    return [id, { id, low, mid, high, confidence: 'speculative', assumption: 'a-life-test', note: 'Test value.' } satisfies LifeNumber];
  }),
) as LifeContext['numbers'];

const round = (_: string, v: unknown) => (typeof v === 'number' ? Number(v.toPrecision(10)) : v);
function fingerprint(years: YearRecord[]): string {
  const asBefore = oldWords(years, Infinity).map(({ view: { people: _people, ...view }, ...rest }) => ({ view, ...rest })).map((r) => {
    const { place: _place, worth: _worth, cheaper: _cheaper, owed: _owed, ...home } = r.view.home;
    // The sentence about an income that changes beside other news is new; it changes nothing in the life.
    // Which part of the money left is saved is shown now, and what the money of the month and of the year is for; it was always so.
    const { saves: _saves, plan: _plan, bills: _bills, ...money } = r.view.money;
    const { flow: _flow, ...rest } = r;
    return { ...rest, events: r.events.filter((e) => e.kind !== 'income'), view: { ...r.view, home, money } };
  });
  return createHash('sha256').update(JSON.stringify(asBefore, round).replaceAll('"price.titan"', '"home.price"')).digest('hex').slice(0, 16);
}

it.each(FUTURE_IDS)('in Titan and without a move, every life is the one of version 1: %s', (future) => {
  const ctx: LifeContext = { numbers, dropped: new Set(), world: v1.worlds[future] };
  expect(v1.lives.length).toBe(36);
  let alone = 0;
  for (const { character, seed, choices, lived } of v1.lives) {
    const years = liveTo({ character: { ...character, place: 'titan' }, seed }, ctx, choices, 2040);
    if ((character as { parentsAlive?: number }).parentsAlive || years.some((r) => r.view.people.length > 0)) continue;
    alone++;
    expect(fingerprint(years), seed).toBe(lived[future]);
  }
  expect(alone).toBeGreaterThanOrEqual(3);
});
