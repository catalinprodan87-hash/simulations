/* The six neighbourhoods as a reader sees them: where each one is, what a flat costs there and how long the trip to work takes. */
import { FIRST_YEAR, type Year } from '../../data/schema';
import { tripFrom } from '../../life/actions';
import { PLACE_IDS, PLACE_NAMES, type LifeNumberId, type PlaceId } from '../../life/numbers';
import type { LifeContext, LifeView, Ref } from '../../life/types';
import { city, eur, numbers, plain } from '../../life/words';
import type { Option } from './questions';

/** The metro lines that stop in each neighbourhood today. */
const TRANSPORT: Record<PlaceId, string> = {
  aviatiei: 'metro M2',
  obor: 'metro M1',
  titan: 'metro M1',
  berceni: 'metro M2',
  rahova: 'trams, no metro',
  'drumul-taberei': 'metro M5',
};

/** What the usual flat of the adverts is, where it is not an ordinary one (assumption `a-life-place-adverts`). */
const FLAT_NOTES: Partial<Record<PlaceId, string>> = {
  aviatiei: 'The usual flat advertised in Aviației is mostly a newer one.',
};

export type PlaceFacts = { id: PlaceId; name: string; where: string; rent: string; price: string; trip: string; note?: string };

/** Usual rent of a two-room flat there, in euros a month. */
const usualRent = (ctx: LifeContext, place: PlaceId, year: Year = FIRST_YEAR) => (ctx.world.rent[year - FIRST_YEAR] * ctx.numbers[`rent.${place}`].mid) / 100;
/** Usual price of a two-room flat there: it follows the city's rents, as in the model. */
const usualPrice = (ctx: LifeContext, place: PlaceId, year: Year) =>
  ctx.numbers[`price.${place}`].mid * (1 + (ctx.numbers['home.priceFollowsRent'].mid / 100) * (ctx.world.rent[year - FIRST_YEAR] / ctx.world.rent[0] - 1));

/** The six in a year. 2026 is the same in all three futures, so for that year any of their contexts will do. */
export function placeFacts(ctx: LifeContext, year: Year = FIRST_YEAR): PlaceFacts[] {
  return PLACE_IDS.map((id, i) => {
    const trip = plain(tripFrom(id, ctx, year));
    const more = Number(trip) - Number(plain(ctx.world.commuteMinutes[year - FIRST_YEAR]));
    return {
      id,
      name: PLACE_NAMES[id],
      // The list holds one neighbourhood of each sector, in their order.
      where: `Sector ${i + 1}, ${TRANSPORT[id]}`,
      rent: `${eur(usualRent(ctx, id, year))} a month`,
      price: eur(usualPrice(ctx, id, year)),
      trip: `${trip} minutes, ${more === 0 ? 'the city average' : `${plain(more)} ${more > 0 ? 'more' : 'less'} than the city average`}`,
      ...(FLAT_NOTES[id] ? { note: FLAT_NOTES[id] } : {}),
    };
  });
}

/** What the numbers of the list come from. */
export const PLACE_REFS: Ref[] = [
  ...city('avgRentEur', 'commuteMinutes'),
  ...numbers(...PLACE_IDS.flatMap((p): LifeNumberId[] => [`rent.${p}`, `price.${p}`, `commute.${p}`])),
];

/** What the numbers of one of them come from, in a later year. */
export const placeRefs = (p: PlaceId): Ref[] => [...city('avgRentEur', 'commuteMinutes'), ...numbers(`rent.${p}`, `price.${p}`, 'home.priceFollowsRent', `commute.${p}`)];

/*
 * The ranges for a rent or a loan payment, as shares of the usual rent there, so that the usual one falls near the middle in every
 * neighbourhood. They serve for a loan too: the usual payment of today's loans falls in the second or third range in all six.
 */
const EDGES = [0.46, 0.73, 1.01, 1.38, 1.83];

/**
 * Rent, or a home loan payment, in euros a month for the whole home. The middle of each range is stored. The two open ends are stored
 * as four fifths of the lowest edge and five quarters of the highest one.
 */
export function homePayRanges(ctx: LifeContext, place: PlaceId): Option<number>[] {
  const usual = usualRent(ctx, place);
  const edges = EDGES.map((share) => Math.round((usual * share) / 50) * 50);
  const euros = (v: number) => `€${v.toLocaleString('en-GB')}`;
  const near = (v: number) => Math.round(v / 10) * 10;
  const last = edges.length - 1;
  return [
    { value: near(edges[0] * 0.8), label: `Under ${euros(edges[0])}` },
    ...edges.slice(1).map((to, i) => ({ value: (edges[i] + to) / 2, label: `${euros(edges[i])} to ${euros(to)}` })),
    { value: near(edges[last] * 1.25), label: `Over ${euros(edges[last])}` },
  ];
}

/** Where someone lives: a neighbourhood, or western Europe. */
export const livesIn = (view: LifeView): string => (view.abroad ? 'western Europe' : PLACE_NAMES[view.home.place]);

/**
 * How much longer or shorter the trip to work is after a move, in minutes; nothing for someone who does not travel to work any more.
 * The difference is under two hours a week, too small to count in the 100 lives, so the card always says it.
 */
export function tripAfterMove(to: PlaceId, view: LifeView, ctx: LifeContext): string | undefined {
  const { status, chance } = view.work;
  if (status === 'retired' || (status === 'out' && chance === 0)) return undefined;
  const [here, there] = [view.home.place, to].map((p) => Number(plain(tripFrom(p, ctx, view.year))));
  const d = Math.abs(there - here);
  if (d === 0) return `as long as from ${PLACE_NAMES[view.home.place]}, on average`;
  return `${plain(d)} ${d === 1 ? 'minute' : 'minutes'} ${there > here ? 'longer' : 'shorter'} each way, on average`;
}

/** An owner's move from or to Aviației compares its newer flats with the older ones elsewhere. */
export const partlyTheBuilding = (to: PlaceId, view: LifeView): string | undefined =>
  to === 'aviatiei' || view.home.place === 'aviatiei'
    ? 'The price in Aviației is that of the usual flat advertised there, mostly a newer one. An older flat there is worth less, so part of the difference is the building.'
    : undefined;
