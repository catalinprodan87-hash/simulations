/* Small helpers for the sentences of a calculated life. */
import { LIFE_NUMBERS, type LifeNumberId } from './numbers';
import type { Ref } from './types';

/** "€1,250": rounded so that it reads as a calculation, not as an exact forecast. */
export function eur(value: number): string {
  const v = Math.abs(value);
  const step = v < 200 ? 5 : v < 2000 ? 10 : v < 20000 ? 100 : 1000;
  return `€${(Math.round(v / step) * step).toLocaleString('en-GB')}`;
}

/** "12", or "3.4" below ten. */
export const plain = (value: number): string => {
  const v = Math.abs(value);
  return v < 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v));
};

export const percent = (value: number) => `${plain(value)}%`;

export const numbers = (...ids: LifeNumberId[]): Ref[] => ids.filter((id) => id in LIFE_NUMBERS).map((number) => ({ number }));
export const city = (...indicators: string[]): Ref[] =>
  indicators.map((indicator) => ({ indicator, level: indicator === 'conflictIntensity' ? 'romania' : 'bucharest' }));
