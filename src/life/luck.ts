/* Luck: a number from 0 to 1 for one event in one year of one life. It depends only on the seed, the event and the year,
 * never on what was drawn before, so the same life in another future, or with another choice, keeps the same luck. */
import type { LifeNumber, Year } from '../data/schema';
import { LIFE_NUMBERS, type LifeNumberId } from './numbers';

function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return mix(h);
}

function mix(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return h ^ (h >>> 16);
}

const combine = (seedHash: number, keyHash: number, year: number) =>
  (mix(seedHash ^ mix((keyHash + Math.imul(year, 0x9e3779b9)) | 0)) >>> 0) / 4294967296;

export const luck = (seed: string, key: string, year: Year): number => combine(hashText(seed), hashText(key), year);

const keyHashes = new Map<string, number>();
/** The luck of one life: the same numbers as `luck`, faster when many are drawn. Keys must come from a fixed list. */
export function luckOf(seed: string): (key: string, year: Year) => number {
  const seedHash = hashText(seed);
  return (key, year) => {
    let k = keyHashes.get(key);
    if (k === undefined) keyHashes.set(key, (k = hashText(key)));
    return combine(seedHash, k, year);
  };
}

/** How many standard deviations from the middle a share u of people lies (Acklam's approximation). */
export function normal(u: number): number {
  if (u > 0.5) return -normal(1 - u);
  if (u < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(Math.max(u, 1e-12)));
    return (
      (((((-0.007784894002430293 * q - 0.3223964580411365) * q - 2.400758277161838) * q - 2.549732539343734) * q + 4.374664141464968) * q + 2.938163982698783) /
      ((((0.007784695709041462 * q + 0.3224671290700398) * q + 2.445134137142996) * q + 3.754408661907416) * q + 1)
    );
  }
  const q = u - 0.5;
  const r = q * q;
  return (
    ((((((-39.69683028665376 * r + 220.9460984245205) * r - 275.9285104469687) * r + 138.357751867269) * r - 30.66479806614716) * r + 2.506628277459239) * q) /
    (((((-54.47609879822406 * r + 161.5858368580409) * r - 155.6989798598866) * r + 66.80131188771972) * r - 13.28068155288572) * r + 1)
  );
}

const Z90 = 1.2815515655446004;
/** The furthest people counted: about the 1st and the 99th of 100. */
const Z99 = 2.33;

/**
 * The value of the person at share u (0 to 1) of all people: 10% of people are below `low`, half below `mid`, 90% below `high`,
 * with a bell curve on each side of the middle. A number whose whole range is on one side of zero never crosses it.
 */
export function quantile(n: LifeNumber, u: number): number {
  const z = Math.max(-Z99, Math.min(Z99, normal(u)));
  const v = n.mid + (z * (z < 0 ? n.mid - n.low : n.high - n.mid)) / Z90;
  if (n.low >= 0) return Math.max(0, v);
  if (n.high <= 0) return Math.min(0, v);
  return v;
}

/** The share (0 to 1) of all people whose value lies below v: the other way round from `quantile`. */
export function shareBelow(n: LifeNumber, v: number): number {
  let [from, to] = [0, 1];
  if (quantile(n, 0) >= v) return 0;
  if (quantile(n, 1) < v) return 1;
  for (let k = 0; k < 40; k++) {
    const u = (from + to) / 2;
    if (quantile(n, u) < v) from = u;
    else to = u;
  }
  return to;
}

/** The average of all people, which lies above the middle when the high side is wider. */
export const average = (n: LifeNumber): number => n.mid + ((n.high - n.mid - (n.mid - n.low)) / Z90) * 0.3989422804;

/** The same spread with its average moved to zero: for numbers defined as a difference from the average. */
export function aroundAverage(n: LifeNumber, u: number): number {
  const z = Math.max(-Z99, Math.min(Z99, normal(u)));
  return n.mid + (z * (z < 0 ? n.mid - n.low : n.high - n.mid)) / Z90 - average(n);
}

/** This life's own value: drawn for numbers that differ between people, the middle for averages. */
export const drawn = (n: LifeNumber, id: LifeNumberId, seed: string): number =>
  LIFE_NUMBERS[id].spread === 'people' ? quantile(n, luck(seed, id, 0)) : n.mid;

/** A new life's luck. */
export function newSeed(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('-');
}
