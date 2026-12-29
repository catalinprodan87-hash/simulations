/* The years and futures. Apart from the data shapes in schema.ts, so that the worker does not carry the library that checks them. */

export const FIRST_YEAR = 2026;
export const LAST_YEAR = 2040;
export const YEARS: readonly number[] = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);

export const FUTURE_IDS = ['ai-boom', 'fractured', 'managed'] as const;

export type FutureId = (typeof FUTURE_IDS)[number];
/** A simulated year, 2026–2040. */
export type Year = number;
