/* Someone close to you: what a tap on their name opens, from the list and from the map. */
import { called } from '../../life/peopleWords';
import type { LifeView, Names, PersonId } from '../../life/types';

type Props = {
  id: PersonId;
  /** Every year from 2026 to the one on show. */
  lived: LifeView[];
  names: Names;
};

export function PersonCard({ id, lived, names }: Props) {
  const person = lived[lived.length - 1].people.find((p) => p.id === id);
  return person ? <p>{called(id, [person], names)}, {person.age}</p> : null;
}
