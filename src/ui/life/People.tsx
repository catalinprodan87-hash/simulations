/* "Your people": everyone close to the reader in this life, and those who have died or left since 2026. Each one opens a card. */
import { called, doesWords, goneFrom, goneWords, livesWords, roleOf } from '../../life/peopleWords';
import { memoryWords } from './memoryWords';
import type { Names, Person, PersonId, YearRecord } from '../../life/types';

type Props = {
  /** Every year from 2026 to the one on show. */
  records: YearRecord[];
  names: Names;
  onPerson: (id: PersonId) => void;
  className?: string;
};

export function People({ records, names, onPerson, className }: Props) {
  const { people } = records[records.length - 1].view;
  const gone = goneFrom(records);
  const about = (p: Person) => {
    const who = names[p.id]?.trim() ? `Your ${roleOf(p.id)}, ${p.age}` : p.role === 'child' ? undefined : String(p.age);
    return [who, livesWords(p), doesWords(p)].filter(Boolean).join(' · ');
  };
  const row = (id: PersonId, name: string, text: string, memory: string[] = []) => (
    <li key={id}>
      <button type="button" className="people__one" data-person={id} onClick={() => onPerson(id)}>
        <span className="people__name">{name}</span>
        <span className="people__about">{text}</span>
        {memory.map((m) => <span key={m} className="people__about">{m}</span>)}
      </button>
    </li>
  );
  return (
    <section className={className ? `people ${className}` : 'people'} aria-labelledby="people-title">
      <h2 className="game__h2" id="people-title">Your people</h2>
      {people.length + gone.length === 0 ? (
        <p>Nobody else is part of this life.</p>
      ) : (
        <ul role="list">
          {people.map((p) => row(p.id, called(p.id, people, names), about(p), memoryWords(p.id, records).filter((m) => m.short).map((m) => m.text)))}
          {gone.map((g) => row(g.person.id, called(g.person.id, [], names), goneWords(g)))}
        </ul>
      )}
    </section>
  );
}
