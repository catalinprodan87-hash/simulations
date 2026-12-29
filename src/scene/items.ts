import type { Place } from '../data/schema';
import type { CityThing, MapInput } from '../life/types';
import { commute } from './describe';

/** One label of the map. 'home' and 'thing' are buttons; the others are plain words that the description repeats. */
export type LabelItem = {
  id: string;
  kind: 'home' | 'you' | 'without' | 'work' | 'abroad' | 'thing';
  text: string;
  rank: number;
  keep?: boolean;
  thing?: CityThing;
};

export const thingLabelId = (id: string) => `thing-${id}`;

/** Every label of one year, in the order they are read. The rank says which one wins when there is little room. */
export function labelItems(input: MapInput, stop: Place['stop']): LabelItem[] {
  const { view, without, things } = input;
  const out: LabelItem[] = [{ id: 'home', kind: 'home', text: view.abroad ? 'The home you left' : 'Home', rank: 100, keep: true }];
  if (view.abroad) out.push({ id: 'abroad', kind: 'abroad', text: 'You live abroad', rank: 95, keep: true });
  else out.push({ id: 'you', kind: 'you', text: `You, ${view.age}`, rank: 92 });
  if (without && !without.abroad) out.push({ id: 'without', kind: 'without', text: 'Home, without your changes', rank: 80, keep: true });
  for (const thing of things) {
    const rank = thing.isNew ? 90 : 20 + (thing.headline.year - 2026);
    out.push({ id: thingLabelId(thing.id), kind: 'thing', text: thing.label, rank, keep: thing.isNew, thing });
  }
  const way = commute(input, stop.kind);
  if (way) out.push({ id: 'work', kind: 'work', text: way, rank: 60, keep: true });
  return out;
}
