import type { Place } from '../data/schema';
import { called } from '../life/peopleWords';
import type { CityThing, MapInput, PersonId } from '../life/types';
import { commute } from './describe';
import { atHome, personLabelId } from './household';

/** One label of the map. 'home', 'person' and 'thing' are buttons, and 'you' and 'work' where they open something; the others are plain words that the description repeats. */
export type LabelItem = {
  id: string;
  kind: 'home' | 'you' | 'person' | 'without' | 'work' | 'abroad' | 'thing';
  text: string;
  rank: number;
  keep?: boolean;
  thing?: CityThing;
  person?: PersonId;
};

export const thingLabelId = (id: string) => `thing-${id}`;

/** Every label of one year, in the order they are read. The rank says which one wins when there is little room. */
export function labelItems(input: MapInput, stop: Place['stop']): LabelItem[] {
  const { view, without, things } = input;
  const out: LabelItem[] = [{ id: 'home', kind: 'home', text: view.abroad ? 'The home you left' : 'Home', rank: 100, keep: true }];
  if (view.abroad) out.push({ id: 'abroad', kind: 'abroad', text: 'You live abroad', rank: 95, keep: true });
  else out.push({ id: 'you', kind: 'you', text: `You, ${view.age}`, rank: 92 });
  atHome(view).forEach(({ id }, i) => out.push({ id: personLabelId(id), kind: 'person', text: called(id, view.people, input.names ?? {}), rank: 58 - i, person: id }));
  if (without && !without.abroad) out.push({ id: 'without', kind: 'without', text: 'Home, without your changes', rank: 80, keep: true });
  for (const thing of things) {
    const rank = thing.isNew ? 90 : 20 + (thing.headline.year - 2026);
    out.push({ id: thingLabelId(thing.id), kind: 'thing', text: thing.label, rank, keep: thing.isNew, thing });
  }
  const way = commute(input, stop.kind);
  if (way) out.push({ id: 'work', kind: 'work', text: way, rank: 60, keep: true });
  return out;
}

type On = { onHome: () => void; onThing: (thing: CityThing) => void; onPerson: (id: PersonId) => void; onArea?: (area: 'you' | 'work') => void };
/** What a tap on a label, on its row in the list, or on what it names in the picture opens. The plain words open nothing. */
export function press({ kind, thing, person }: LabelItem, { onHome, onThing, onPerson, onArea }: On) {
  if (thing) onThing(thing);
  else if (person) onPerson(person);
  else if (kind === 'home') onHome();
  else if (kind === 'you' || kind === 'work') onArea?.(kind);
}
