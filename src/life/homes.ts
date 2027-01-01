/* What a flat usually costs in each neighbourhood, to rent and to buy: the one place where rent and price are worked out. */
import { FIRST_YEAR, type Year } from '../data/years';
import type { LifeNumberId, PlaceId } from './numbers';
import type { LifeContext } from './types';

type Numbers = Pick<LifeContext, 'numbers' | 'world'>;

/** A number given in %, as a share. */
const share = (ctx: Numbers, id: LifeNumberId) => (ctx.numbers[id]?.mid ?? 0) / 100;
const at = (ctx: Numbers, year: Year) => Math.max(0, Math.min(ctx.world.rent.length - 1, year - FIRST_YEAR));
const rentOf = (ctx: Numbers, year: Year) => ctx.world.rent[at(ctx, year)];

/** Average rent of a two-room flat in the city, or of a family's flat, in euros of 2026 a month. */
export const cityRent = (ctx: Numbers, year: Year, family = false): number => rentOf(ctx, year) * (family ? 1 + share(ctx, 'rent.family') : 1);

/** The same in one neighbourhood. */
export const usualRent = (ctx: Numbers, place: PlaceId, year: Year, family = false): number => cityRent(ctx, year, family) * share(ctx, `rent.${place}`);

/** How much larger a family's flat is than a two-room one, as a price: the `size` of `usualPrice`. */
export const homeSize = (ctx: Numbers, family: boolean): number => (family ? 1 + share(ctx, 'home.family') : 1);

/**
 * Price of a two-room flat in a neighbourhood, or of one `size` times as dear, in euros of 2026. It follows part of the change in the
 * city's rents, but for what recessions do to them: to prices these do something else, and more.
 */
export function usualPrice(ctx: Numbers, place: PlaceId, year: Year, size = 1): number {
  const { rents, homes } = ctx.world.recessions ?? {};
  const i = at(ctx, year);
  const rent = rentOf(ctx, year) / (rents?.[i] || 1);
  return (ctx.numbers[`price.${place}`]?.mid ?? 0) * size * Math.max(0, 1 + share(ctx, 'home.priceFollowsRent') * (rent / rentOf(ctx, FIRST_YEAR) - 1)) * Math.max(0, homes?.[i] ?? 1);
}
