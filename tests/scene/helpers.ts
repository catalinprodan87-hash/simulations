import { readFileSync } from 'node:fs';
import { CitySchema, PlaceSchema, type City, type CityThingDef, type FutureId, type Headline, type Place, type SimulationData } from '../../src/data/schema';
import type { HomeSpot, PlaceId } from '../../src/life/numbers';
import type { CityThing, LifeView, Person } from '../../src/life/types';
import type { MapYear } from '../../src/scene/props';

const read = (file: string): unknown => JSON.parse(readFileSync(`${process.cwd()}/public/simulations/mankind-2040/${file}`, 'utf8'));
export const placeText = (id: PlaceId) => readFileSync(`${process.cwd()}/public/simulations/mankind-2040/places/${id}.json`, 'utf8');
export const cityText = () => readFileSync(`${process.cwd()}/public/simulations/mankind-2040/city.json`, 'utf8');
export const thePlace = (id: PlaceId): Place => PlaceSchema.parse(read(`places/${id}.json`));
export const theCity = (): City => CitySchema.parse(read('city.json'));
export const titan = () => thePlace('titan');
/** The home of a life in a neighbourhood. */
export const homeIn = (place: PlaceId, spot: HomeSpot = 'start') => ({ ...aView().home, spot, place });
export const cityThings = () => read('city-things.json') as CityThingDef[];
export const headlinesOf = (f: FutureId) => read(`futures/${f}/headlines.json`) as Headline[];
/** The app's own data, only the parts the map reads. */
export const realSim = (): SimulationData =>
  ({ futures: Object.fromEntries((['ai-boom', 'fractured', 'managed'] as const).map((f) => [f, { headlines: headlinesOf(f), indicators: read(`futures/${f}/indicators.json`) }])) }) as unknown as SimulationData;

export const aPartner: Person = { id: 'partner1', role: 'partner', age: 39, lives: 'withYou', does: 'working', pay: 800 };
export const aChild = (n: number, age: number, over: Partial<Person> = {}): Person => ({ id: `child${n}`, role: 'child', age, lives: 'withYou', does: 'school', ...over });
export const aParent = (role: 'mother' | 'father', over: Partial<Person> = {}): Person => ({ id: role, role, age: 70, lives: 'withYou', does: 'retired', ...over });
/** 0 to 8 people in one home: a partner, then children and both parents. */
export const aHousehold = (n: number): Person[] => [aPartner, aChild(1, 17), aChild(2, 9), aChild(3, 1), aParent('mother'), aParent('father'), aChild(4, 5), aChild(5, 0)].slice(0, n);

export const aView = (over: Partial<LifeView> = {}): LifeView => ({
  year: 2030,
  age: 38,
  alive: true,
  abroad: false,
  work: { status: 'working', kind: 'office', pay: 900, lossRisk: 3, fourDay: false, remote: false, side: false },
  household: { partner: true, partnerPay: 800, children: [4, 9] },
  home: { place: 'titan', tenure: 'rent', spot: 'start', owned: 0, cost: 500, share: 35 },
  money: { income: 1700, home: 500, energy: 100, living: 700, left: 400, savings: 2000, saves: { share: 6, known: true, back: 0 } },
  free: 20,
  health: { ill: false },
  levels: { family: 50, friends: 50, learning: 50, safety: 50 },
  people: [aPartner, aChild(1, 9), aChild(2, 4)],
  ...over,
});

export const aThing = (id: string, over: Partial<CityThing> = {}): CityThing => ({
  id,
  kind: 'cooling',
  label: `Label ${id}`,
  headline: { title: `Title ${id}`, blurb: 'Text', year: 2029 },
  isNew: false,
  ...over,
});

export const anInput = (over: Partial<MapYear> = {}): MapYear => ({
  future: 'managed',
  tone: 3,
  year: 2030,
  view: aView(),
  things: [],
  mood: { haze: 0.3, lit: 0.6, heat: false, blackout: false },
  ...over,
});
