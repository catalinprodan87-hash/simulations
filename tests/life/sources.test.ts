// @vitest-environment node
// "Where does this come from?" on the real data: whatever a life says or shows can be traced to something that is there.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { context, lifeData, sim } from '../../scripts/life-measure';
import { getIndicator } from '../../src/data/query';
import { FUTURE_IDS, type Assumption, type FutureId, type Source, type Year } from '../../src/data/schema';
import { actionCosts, actionWhy, optionsIn } from '../../src/life/actions';
import { liveTo } from '../../src/life/engine';
import { ACTION_IDS } from '../../src/life/numbers';
import { MATTERS, type Character, type Choices, type Ref } from '../../src/life/types';
import { futuresRefs, hundredRefs } from '../../src/ui/life/endRefs';
import { meterRefs } from '../../src/ui/life/meterRefs';
import { person } from './testNumbers';

vi.setConfig({ testTimeout: 120_000 });

const read = <T>(file: string) => JSON.parse(readFileSync(`public/simulations/mankind-2040/${file}`, 'utf8')) as T;
const sources = new Set(read<Source[]>('sources.json').map((s) => s.id));
const assumptions = new Set(read<Assumption[]>('assumptions.json').map((a) => a.id));
const told = (x: { source?: string; assumption?: string }) => (x.source !== undefined && sources.has(x.source)) || (x.assumption !== undefined && assumptions.has(x.assumption));
const byId = new Map(lifeData.numbers.map((n) => [n.id, n]));

/** What the panel could not show for these; empty when all is well. */
function untold(refs: Ref[], future: FutureId, year: Year): string[] {
  return refs.flatMap((r) => {
    if ('number' in r) {
      const n = byId.get(r.number);
      return n && told(n) ? [] : [r.number];
    }
    const point = getIndicator(sim, future, r.level, r.indicator, year);
    return point && told(point) ? [] : [`${r.level}/${r.indicator} ${year}`];
  });
}

const PEOPLE: Record<string, Character> = {
  'a student of 18': person({ age: 18, work: 'student', lastWork: 'tech', pay: 0, savings: 0, home: 'parents', parents: { mother: 'unknown', father: 'unknown' } }),
  'five children, no income': person({ age: 38, work: 'looking', lastWork: 'care', pay: 0, savings: 0, children: [17, 12, 7, 3, 0], homePay: 1250 }),
  'a couple with a loan': person({ gender: 'man', partner: true, partnerPay: 1500, home: 'loan', homePay: 475, children: [4], savings: 55_000, parents: { mother: 'unknown', father: 'unknown' } }),
  'someone of 60 with savings': person({ gender: 'other', age: 60, work: 'tech', pay: 5500, savings: 120_000, parents: { mother: 'unknown' } }),
  '75, ill, no income': person({ age: 75, work: 'retired', pay: 0, savings: 0, home: 'own', ill: true, parents: {} }),
  '90 with a partner and a loan': person({ gender: 'man', age: 90, work: 'retired', pay: 400, partner: true, partnerPay: 0, home: 'loan', homePay: 1250, savings: 1000 }),
};
const SEEDS = Array.from({ length: 12 }, (_, k) => `s${k}`);
/** Each seed makes other choices, so that every change of the game is tried by someone. */
const choicesOf = (k: number): Choices => Object.fromEntries([2026, 2028, 2030, 2033, 2036].map((y, i) => [y, ACTION_IDS[(k * 5 + i) % ACTION_IDS.length]]));

describe.each(Object.entries(PEOPLE))('every number can be traced: %s', (_, character) => {
  it.each(FUTURE_IDS)('%s', (future) => {
    const ctx = context(future);
    const wrong = new Set<string>();
    const check = (what: string, refs: Ref[], year: Year, text = '') => {
      for (const u of untold(refs, future, year)) wrong.add(`${what}: ${u} is not there`);
      if (/[€%]/.test(text) && refs.length === 0) wrong.add(`${what}: "${text}" has no source to open`);
    };
    SEEDS.forEach((seed, k) => {
      const choices = choicesOf(k);
      const life = { character, seed };
      const records = liveTo(life, ctx, choices, 2040);
      const lived = records.map((r) => r.view);
      records.forEach(({ view, events }, i) => {
        for (const e of events) check('event', e.refs, view.year, e.text);
        for (const m of MATTERS) {
          const { refs, lines } = meterRefs(m, lived.slice(0, i + 1), character);
          check(`meter ${m}`, refs, view.year);
          if (refs.length + lines.length === 0) wrong.add(`meter ${m} says nothing`);
        }
        if (i % 4 !== 0 || view.year === 2040) return;
        for (const { id } of optionsIn(life, ctx, choices, view.year).filter((o) => o.possible)) {
          const [costs, why] = [actionCosts(id, view, ctx), actionWhy(id, view, ctx, view.year)];
          check(`cost of ${id}`, costs.refs, view.year, costs.text);
          check(`why ${id}`, why.refs, view.year, why.text);
        }
      });
      const there = FUTURE_IDS.map((f) => ({ title: f, records: f === future ? records : liveTo(life, context(f), choices, 2040) }));
      const { refs } = futuresRefs(there, character, true);
      for (const f of FUTURE_IDS) for (const u of untold(refs, f, 2040)) wrong.add(`the three futures: ${u} is not there`);
    });
    check('the 100 lives', hundredRefs(character, ctx.numbers).refs, 2040);
    expect([...wrong]).toEqual([]);
  });
});
