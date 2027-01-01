// @vitest-environment node
import { chosenIn } from '../../src/life/choices';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FUTURE_IDS, type FutureId, type Year } from '../../src/data/years';
import { hundred, liveTo, tryAction } from '../../src/life/engine';
import { act } from '../../src/life/engine/act';
import { moneyOf } from '../../src/life/engine/money';
import { stateAt } from '../../src/life/engine/run';
import { movePay } from '../../src/life/engine/step';
import type { LifeNumber } from '../../src/data/schema';
import type { ActionId, LifeNumberId } from '../../src/life/numbers';
import type { Character, Choices, CityWorld, LifeContext, YearRecord } from '../../src/life/types';
import { oldWords } from './oldWords';
import { TEST_VALUES, oldTenure } from './testNumbers';

type Three = [number, number, number];
type Old = Omit<Character, 'parents'> & { parentsAlive?: 0 | 1 | 2 };
type One = { character: Old; seed: string; choices: Choices };
const read = (file: string) => JSON.parse(readFileSync(`${__dirname}/${file}`, 'utf8'));
/** Made with the code of version 2, before people had lives of their own (tests/life/version2.json). */
const made = read('version2.json') as {
  numbers: Record<string, Three>;
  kinds: string[];
  alone: (One & { lived: Record<FutureId, string>; lives?: { tried: ActionId; prints: Record<FutureId, string> } })[];
  family: (One & { events: Record<FutureId, string[]> })[];
};
const { worlds } = read('version1.json') as { worlds: Record<FutureId, CityWorld> };

const NOBODY: Partial<Record<LifeNumberId, Three>> = { 'ordinary.partnerUnder40': [0, 0, 0], 'ordinary.partnerOver40': [0, 0, 0], 'ordinary.partnerOver60': [0, 0, 0] };
/** Version 2's numbers as they were, and today's test numbers for what is new; years in a job count as they did then. */
const contextOf = (f: FutureId, over: Partial<Record<LifeNumberId, Three>> = {}): LifeContext => ({
  numbers: Object.fromEntries(
    Object.entries({ ...TEST_VALUES, ...made.numbers, ...oldTenure(made.numbers['act.raise.newJobRisk']), ...over }).map(([id, [low, mid, high]]) => [id, { id, low, mid, high, confidence: 'speculative', assumption: 'a-life-test', note: 'Test value.' }]),
  ) as unknown as Record<LifeNumberId, LifeNumber>,
  dropped: new Set(),
  world: worlds[f],
});
/**
 * Whoever lived in the parents' home with neither of them living, which the questions do not allow, lived there as with parents in
 * version 2. Today that holds for someone who did not say; whoever says so pays what the home costs (played.test.ts).
 */
const today = ({ parentsAlive, ...c }: Old): Character => ({ ...c, ...(parentsAlive === undefined || (parentsAlive === 0 && c.home === 'parents') ? {} : { parents: parentsAlive === 0 ? {} : { mother: 'unknown', father: 'unknown' } }) });

const round = (_: string, v: unknown) => (typeof v === 'number' ? Number(v.toPrecision(10)) : v);
const print = (x: unknown) => createHash('sha256').update(JSON.stringify(x, round)).digest('hex').slice(0, 16);
/** What version 2 could show: the list of people is new, and empty for someone who has nobody; so is what the money is for. */
function asBefore(years: YearRecord[], payOfMove: (year: Year) => number) {
  return oldWords(years, (made.numbers['little.money'] ?? TEST_VALUES['little.money'])[1], payOfMove).map(({ view: { people, money: { saves: _saves, plan: _plan, bills: _bills, ...money }, ...view }, flow: _flow, ...rest }) => {
    expect(people).toEqual([]);
    expect(money.helpPaid ?? 0).toBe(0);
    expect(money.childrenCost ?? 0).toBe(0);
    // In the same order as then: the fingerprint is one of the text.
    const { year, age, alive, abroad, work, household, home, ...others } = view;
    return { view: { year, age, alive, abroad, work, household, home, money, ...others }, ...rest };
  });
}

describe('someone without a partner, children or parents who meets nobody', () => {
  it.each(FUTURE_IDS)('%s: lives the life of version 2, number for number and word for word', (f) => {
    const ctx = contextOf(f, NOBODY);
    for (const { character, seed, choices, lived } of made.alone) {
      const life = { character: today(character), seed };
      const payOfMove = (year: Year) => {
        const { run, state } = stateAt(life, ctx, choices, year);
        movePay(run, state, state.i, undefined);
        act(run, state, chosenIn(choices, year)[0], undefined);
        return moneyOf(run, state, state.i + 1).own;
      };
      expect(print(asBefore(liveTo(life, ctx, choices, 2040), payOfMove)), seed).toBe(lived[f]);
    }
  });

  it.each(FUTURE_IDS)('%s: has the same 100 lives and the same result of a change', (f) => {
    const ctx = contextOf(f, NOBODY);
    const some = made.alone.filter((x) => x.lives);
    expect(some.length).toBeGreaterThan(10);
    for (const { character, seed, choices, lives } of some) {
      const c = today(character);
      expect(print([hundred(c, ctx), tryAction({ character: c, seed }, ctx, choices, 2029, lives!.tried)]), seed).toBe(lives!.prints[f]);
    }
  });
});

describe('someone with a partner, children or parents', () => {
  // With a partner of their own age and no parent in need of help, no chance of version 2 has moved.
  const SAME: Partial<Record<LifeNumberId, Three>> = { 'partner.olderMan': [0, 0, 0], 'help.now65to74': [0, 0, 0], 'help.now75to84': [0, 0, 0], 'help.now85plus': [0, 0, 0] };

  it.each(FUTURE_IDS)('%s: what version 2 already drew happens in the same years', (f) => {
    const ctx = contextOf(f, SAME);
    let seen = 0;
    for (const { character, seed, choices, events } of made.family) {
      const now = liveTo({ character: today(character), seed }, ctx, choices, 2040).flatMap((r) => r.events.filter((e) => made.kinds.includes(e.kind)).map((e) => `${r.view.year} ${e.kind}`));
      expect(now, seed).toEqual(events[f]);
      seen += now.length;
    }
    expect(seen).toBeGreaterThan(100);
  });
});
