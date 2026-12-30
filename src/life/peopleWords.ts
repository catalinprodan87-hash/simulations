/* What someone close is called on the screens and on the map. Nothing is said that the reader did not give or this life did not show. */
import type { Names, Person, PersonId } from './types';

const roleOf = (id: PersonId): Person['role'] => (id === 'mother' || id === 'father' ? id : id.startsWith('partner') ? 'partner' : 'child');

/** "Ana", or "Your partner", "Your child, 12", "Your mother". Someone who has died or left is not among `people` any more. */
export function called(id: PersonId, people: readonly Person[], names: Names): string {
  const name = names[id]?.trim();
  if (name) return name;
  const role = roleOf(id);
  const age = role === 'child' ? people.find((p) => p.id === id)?.age : undefined;
  return `Your ${role}${age === undefined ? '' : `, ${age}`}`;
}
