/* Small helpers for the sentences of a calculated life. */
import { LIFE_NUMBERS, type LifeNumberId } from './numbers';
import type { LifeView, Ref, SavePlan } from './types';

/** Rounded so that it reads as a calculation, not as an exact forecast. Keeps the sign, never -0. */
export function rounded(value: number): number {
  const v = Math.abs(value);
  const step = v < 200 ? 5 : v < 2000 ? 10 : v < 20000 ? 100 : 1000;
  return Math.sign(value) * Math.round(v / step) * step + 0;
}

/** "€1,250", without a sign: the sentence around it says "short" or "less". */
export const eur = (value: number): string => `€${Math.abs(rounded(value)).toLocaleString('en-GB')}`;

/**
 * Why money left each month does not become savings of the same size. `share`: the part of it that is saved, in %; `known`: it is this
 * life's own and has shown itself, else it is the one in the middle. `plan`: the plan that holds, and `share` already follows it.
 */
export function savedWords({ share, known }: { share: number; known: boolean }, plan: SavePlan = 'usual'): string {
  if (plan === 0) return 'You plan to save nothing of what is left each month: it counts as spent on other things.';
  if (plan !== 'usual') {
    const plans = `You plan to save ${PART_WORDS[plan]} of what is left each month`;
    if (!known) return `${plans}. In the middle, people keep ${percent((100 * share) / plan)} of such a plan, so ${percent(share)} is saved, and the rest counts as spent on other things.`;
    return share === 0 ? `${plans}, and nothing is really saved. It counts as spent on other things.` : `${plans}, and ${share < 0.5 ? 'less than 1%' : `about ${percent(share)}`} is really saved. The rest counts as spent on other things.`;
  }
  if (!known) return `In the middle, ${percent(share)} of what is left each month is saved, and the rest counts as spent on other things.`;
  const all = 'of what is left each month is saved';
  return share === 0 ? `None ${all}: it counts as spent on other things.` : `${share < 0.5 ? 'Less than 1%' : `About ${percent(share)}`} ${all}, and the rest counts as spent on other things.`;
}

const PART_WORDS = { 25: 'a quarter', 50: 'half', 75: 'three quarters' } as const;

/** Whether money left is said as "short": by the amount shown, so nobody reads "€0 short". */
export const isShort = (left: number): boolean => rounded(left) < 0;

/** "about €1,250", or "nothing" when it rounds to zero. */
export const about = (value: number): string => (Math.abs(value) < 2.5 ? 'nothing' : `about ${eur(value)}`);

/** ", for about €1,250 a month", or nothing at all when the amount rounds to zero. */
export const monthly = (lead: string, value: number, end = ' a month'): string => (Math.abs(value) < 2.5 ? '' : `${lead} about ${eur(value)}${end}`);

/** "12", or "3.4" below ten. */
export const plain = (value: number): string => {
  const v = Math.abs(value);
  return v < 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v));
};

export const percent = (value: number) => `${plain(value)}%`;

export const numbers = (...ids: LifeNumberId[]): Ref[] => ids.filter((id) => id in LIFE_NUMBERS).map((number) => ({ number }));
export const city = (...indicators: string[]): Ref[] =>
  indicators.map((indicator) => ({ indicator, level: indicator === 'conflictIntensity' ? 'romania' : 'bucharest' }));

/** Whom someone in their parents' home lives with: the one who lives, when the reader told about them; both otherwise. */
export function theirParents({ people }: Pick<LifeView, 'people'>): 'your parents' | 'your mother' | 'your father' {
  const living = people.filter((p) => p.role === 'mother' || p.role === 'father');
  return living.length === 1 ? `your ${living[0].role as 'mother' | 'father'}` : 'your parents';
}
