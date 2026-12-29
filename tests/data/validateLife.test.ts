// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { checkLife, checkPlace, checkThings } from '../../scripts/validate-life';
import { LifeDataSchema, type CityThingDef, type Headline, type LifeData, type LifeNumber, type Place } from '../../src/data/schema';
import { LIFE_NUMBER_IDS } from '../../src/life/numbers';

const refs = { sources: new Set(['s1']), assumptions: new Set(['a1']) };
const number = (id: string, over: Partial<LifeNumber> = {}) =>
  ({ id, low: 1, mid: 2, high: 3, confidence: 'estimate', source: 's1', note: 'From the table.', ...over }) as LifeNumber;
const full = (): LifeData => ({ numbers: LIFE_NUMBER_IDS.map((id) => number(id)), droppedActions: [] });
const errorsOf = (life: LifeData) => {
  const errors: string[] = [];
  checkLife(life, refs, errors);
  return errors;
};

describe('checkLife', () => {
  it('accepts a complete file', () => {
    const life = full();
    expect(LifeDataSchema.safeParse(life).success).toBe(true);
    expect(errorsOf(life)).toEqual([]);
  });

  it('names a missing, a repeated and an unknown number', () => {
    const life = full();
    life.numbers = life.numbers.filter((n) => n.id !== 'jobLoss.base');
    life.numbers.push(number('pay.tech'), number('pay.wizard'));
    const errors = errorsOf(life).join('\n');
    expect(errors).toContain('jobLoss.base is missing');
    expect(errors).toContain('pay.tech is there twice');
    expect(errors).toContain('pay.wizard is not a known number');
  });

  it('lets the numbers of a dropped action be missing, and only those', () => {
    const life = full();
    life.numbers = life.numbers.filter((n) => !n.id.startsWith('act.check.'));
    expect(errorsOf(life).length).toBeGreaterThan(0);
    life.droppedActions = [{ id: 'check', reason: 'No usable study.' }];
    expect(errorsOf(life)).toEqual([]);
  });

  it.each([
    [{ low: 5 }, 'low ≤ mid ≤ high'],
    [{ low: 2, mid: 2, high: 2 }, 'differs between people'],
    [{ source: undefined }, 'no source or assumption'],
    [{ source: 'nope' }, "unknown source 'nope'"],
    [{ assumption: 'nope' }, "unknown assumption 'nope'"],
    [{ confidence: 'projection', source: undefined, assumption: 'a1' }, 'projection without a source'],
    [{ confidence: 'speculative' }, 'speculative without an assumption'],
  ] as [Partial<LifeNumber>, string][])('rejects %o', (over, message) => {
    const life = full();
    life.numbers = life.numbers.map((n) => (n.id === 'pay.tech' ? { ...n, ...over } : n));
    expect(errorsOf(life).join('\n')).toContain(message);
  });
});

describe('checkThings', () => {
  const headline = { year: 2030, level: 'bucharest', theme: 'x', title: 'New nurseries open', blurb: '' } as Headline;
  const thing: CityThingDef = { id: 'nursery', kind: 'nursery', future: 'managed', label: 'New nursery', from: 2030, headline: 'New nurseries open' };
  const run = (...things: CityThingDef[]) => {
    const errors: string[] = [];
    checkThings(things, { managed: [headline], 'ai-boom': undefined, fractured: [] }, errors);
    return errors;
  };

  it('accepts an object tied to its headline', () => expect(run(thing)).toEqual([]));
  it('rejects a wrong year, another future, a repeat and an end before the start', () => {
    expect(run({ ...thing, from: 2031 })[0]).toContain('no Bucharest headline');
    expect(run({ ...thing, future: 'fractured' })[0]).toContain('no Bucharest headline');
    expect(run(thing, thing)[0]).toContain('twice');
    expect(run({ ...thing, to: 2029 })[0]).toContain('before it starts');
  });
});

describe('checkPlace', () => {
  const at = (start: number, cheaper: number, bought: number) => {
    const errors: string[] = [];
    checkPlace({ buildings: [{}, {}, {}], homes: { start, cheaper, bought } } as unknown as Place, errors);
    return errors;
  };
  it('needs three different, existing homes', () => {
    expect(at(0, 1, 2)).toEqual([]);
    expect(at(0, 1, 1)[0]).toContain('different buildings');
    expect(at(0, 1, 3)[0]).toContain('points at building 3');
  });
});
