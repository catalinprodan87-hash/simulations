/* What the world of a life is called: the title of its written future, or "a drawn world". */
import type { FutureId } from '../data/years';
import { FUTURE_IDS } from '../data/years';
import { wholeShares } from '../life/shares';

type Named = readonly { id: string; title: string }[];

/** For the middle of a sentence: "You are in 2031, in …". */
export const worldName = (futures: Named, id: string): string => (id === 'drawn' ? 'a drawn world' : futures.find((f) => f.id === id)?.title ?? id);
/** For a heading. */
export const worldTitle = (futures: Named, id: string): string => (id === 'drawn' ? 'A drawn world' : worldName(futures, id));

/** "44% AI Boom, 36% Fractured World and 20% Managed Transition", in the order of the futures. One of less than 1% is left out. */
export function sharesInWords(futures: Named, weights: Record<FutureId, number>): string {
  const whole = wholeShares(weights);
  const there = futures.filter(({ id }) => FUTURE_IDS.some((f) => f === id && whole[f] > 0)).map(({ id, title }) => ({ name: title.split(',')[0], share: whole[id as FutureId] }));
  if (there.length === 1) return `almost only ${there[0].name}`;
  const parts = there.map(({ name, share }) => `${share}% ${name}`);
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
