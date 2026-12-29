// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { checkCity, checkLife, checkPlace, checkThings } from '../../scripts/validate-life';
import { CitySchema, CityThingDefSchema, LifeDataSchema, type City, type CityLine, type CityThingDef, type FutureId, type Headline, type LifeData, type LifeNumber, type Place } from '../../src/data/schema';
import { LIFE_NUMBER_IDS, PLACE_IDS, PLACE_METRO, PLACE_NAMES, type PlaceId } from '../../src/life/numbers';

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

describe('objects and neighbourhoods', () => {
  const headline = { year: 2029, level: 'bucharest', theme: 'x', title: 'Shelters', blurb: '' } as Headline;
  const shelter: CityThingDef = { id: 'shelter', kind: 'shelter', future: 'managed', label: 'Metro shelter', from: 2029, headline: 'Shelters', places: ['titan', 'obor'] };
  const run = (thing: CityThingDef) => {
    const errors: string[] = [];
    checkThings([thing], { managed: [headline], 'ai-boom': [], fractured: [] }, errors);
    return errors;
  };
  it('accepts known neighbourhoods and no others', () => {
    expect(CityThingDefSchema.safeParse(shelter).success).toBe(true);
    expect(run(shelter)).toEqual([]);
    expect(CityThingDefSchema.safeParse({ ...shelter, places: ['pipera'] }).success).toBe(false);
    expect(CityThingDefSchema.safeParse({ ...shelter, places: [] }).success).toBe(false);
    expect(run({ ...shelter, places: ['titan', 'titan'] })[0]).toContain('twice');
  });
  it('lets no metro shelter stand where there is no metro', () => {
    expect(run({ ...shelter, places: ['titan', 'rahova'] })[0]).toContain('cannot stand in rahova');
    expect(run({ ...shelter, places: undefined })[0]).toContain('cannot stand in rahova');
  });
});

const aPlace = (id: PlaceId = 'titan', over: Partial<Place> = {}) =>
  ({ id, name: PLACE_NAMES[id], sector: PLACE_IDS.indexOf(id) + 1, buildings: [{}, {}, {}], homes: { start: 0, cheaper: 1, bought: 2 }, stop: { kind: id === 'rahova' ? 'tram' : 'metro', name: `${id} stop`, at: [0, 0] }, ...over }) as unknown as Place;

describe('checkPlace', () => {
  const run = (id: PlaceId, place: Place) => {
    const errors: string[] = [];
    checkPlace(id, place, errors);
    return errors;
  };
  const at = (start: number, cheaper: number, bought: number) => run('titan', aPlace('titan', { homes: { start, cheaper, bought } }));
  it('needs three different, existing homes', () => {
    expect(at(0, 1, 2)).toEqual([]);
    expect(at(0, 1, 1)[0]).toContain('different buildings');
    expect(at(0, 1, 3)[0]).toContain('points at building 3');
  });
  it('needs the right neighbourhood in the file, with its name and sector', () => {
    for (const id of PLACE_IDS) expect(run(id, aPlace(id))).toEqual([]);
    expect(run('obor', aPlace('titan')).join()).toContain("places/obor.json: holds 'titan'");
    expect(run('obor', aPlace('obor', { sector: 3 }))[0]).toContain('sector 3');
    expect(run('obor', aPlace('obor', { name: 'Oborul' }))[0]).toContain("'Oborul'");
  });
  it('never takes a metro for Rahova', () => {
    expect(run('rahova', aPlace('rahova', { stop: { kind: 'metro', name: 'Rahova', at: [0, 0] } }))[0]).toContain('no metro');
  });
});

describe('checkCity', () => {
  const headline = { year: 2033, level: 'bucharest', theme: 'x', title: 'M6 opens', blurb: '' } as Headline;
  const places = PLACE_IDS.map((id) => aPlace(id));
  const line = (over: Partial<CityLine>): CityLine => ({ id: 'm1', name: 'M1', colour: '#112233', paths: [[[0, 0], [1, 1]]], stations: places.map((p) => ({ name: p.stop.name, at: [0, 0] })), ...over });
  const serving = (name: string) => line({ id: name.toLowerCase(), name, stations: [{ name: `${name} end`, at: [0, 0] }, ...places.filter((p) => PLACE_METRO[p.id] === name).map((p) => ({ name: p.stop.name, at: [0, 0] as [number, number] }))] });
  const today = ['M1', 'M2', 'M5'].map(serving);
  const city = (over: Partial<City> = {}): City => ({
    attribution: 'x', centre: [26.1, 44.4], water: [], river: [],
    lines: [...today, line({ id: 'm6', name: 'M6', opens: [{ future: 'managed', year: 2033, headline: 'M6 opens' }], approximate: true })],
    places: places.map(({ id, name, sector, stop }) => ({ id, name, sector, at: [0, 0], stop: { kind: stop.kind, name: stop.name } })),
    ...over,
  });
  const run = (c: City) => {
    const errors: string[] = [];
    checkCity(c, { managed: [headline], 'ai-boom': [], fractured: undefined }, places, errors);
    return errors;
  };
  const opening = (o: { future: FutureId; year: number; headline: string }[]) => run(city({ lines: [...today, line({ id: 'm6', opens: o as CityLine['opens'] })] }));

  it('accepts lines tied to their headline and the six places', () => {
    expect(CitySchema.safeParse(city()).success).toBe(true);
    expect(run(city())).toEqual([]);
  });
  it('rejects an opening without its headline in that future and year, and two in one future', () => {
    const o = { future: 'managed' as const, year: 2033, headline: 'M6 opens' };
    expect(opening([{ ...o, year: 2034 }])[0]).toContain('no Bucharest headline');
    expect(opening([{ ...o, headline: 'M6' }])[0]).toContain('no Bucharest headline');
    expect(opening([{ ...o, future: 'ai-boom' }])[0]).toContain('no Bucharest headline');
    expect(opening([o, o])[0]).toContain('twice in one future');
    // A future whose headlines are not written yet is reported elsewhere.
    expect(opening([{ ...o, future: 'fractured' }])).toEqual([]);
  });
  it('rejects a repeated line and a missing, repeated or different place', () => {
    const c = city();
    expect(run({ ...c, lines: [line({}), line({})] })[0]).toContain("'m1' is there twice");
    expect(run({ ...c, places: c.places.slice(1) })[0]).toContain("'aviatiei' is there 0 times");
    expect(run({ ...c, places: [...c.places, c.places[0]] })[0]).toContain('2 times');
    expect(run({ ...c, places: c.places.map((p) => ({ ...p, stop: { ...p.stop, name: 'Another' } })) })[0]).toContain('bake-city.ts again');
  });
  it('rejects a metro stop that no line of today serves', () => {
    expect(run(city({ lines: [line({ stations: [{ name: 'titan stop', at: [0, 0] }, { name: 'x', at: [0, 0] }] })] })).join('\n')).toContain("the metro of 'obor'");
  });
  it('rejects a neighbourhood whose metro is not the one the app names', () => {
    const [m1, ...others] = today;
    expect(run(city({ lines: [{ ...m1, name: 'M3' }, ...others] }))).toEqual([
      expect.stringContaining("the metro of 'obor' is M3, but the app says M1"), expect.stringContaining("the metro of 'titan' is M3, but the app says M1"),
    ]);
  });
});
