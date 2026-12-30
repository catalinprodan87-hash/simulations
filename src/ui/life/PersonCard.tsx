/* Someone close to you: what a tap on their name opens, from the list and from the map. */
import { assumedWords, doesWords, goneFrom, goneWords, happenedTo, helpWords, illWords, livesWords, roleOf } from '../../life/peopleWords';
import { isSaving } from '../../life/saved';
import { getSession, updateSession } from '../../life/session';
import type { Names, PersonId, YearRecord } from '../../life/types';
import { eur } from '../../life/words';

const MAX_NAME = 24;

type Props = {
  simId: string;
  id: PersonId;
  /** Every year from 2026 to the one on show. */
  records: YearRecord[];
  names: Names;
};

export function PersonCard({ simId, id, records, names }: Props) {
  const person = records[records.length - 1].view.people.find((p) => p.id === id);
  const gone = person ? undefined : goneFrom(records).find((g) => g.person.id === id);
  if (!person && !gone) return null;
  const happened = happenedTo(id, records);
  const facts = person
    ? [
        `Your ${roleOf(id)}, aged ${person.age}`,
        livesWords(person),
        doesWords(person),
        person.pay !== undefined && person.pay >= 2.5 ? `Brings in about ${eur(person.pay)} a month` : undefined,
        illWords(person),
        helpWords(person)?.replace(/\.$/, ''),
      ]
    : [`Your ${roleOf(id)}`, goneWords(gone!)];
  const filled = person && assumedWords(person);

  const rename = (name: string) => {
    const { [id]: _, ...rest } = getSession(simId).names;
    updateSession(simId, { names: name.trim() ? { ...rest, [id]: name } : rest });
  };

  return (
    <div className="closeup">
      {facts.filter(Boolean).map((f) => <p key={f}>{f}.</p>)}
      {filled && <p className="game__small">{filled}</p>}
      {person?.role === 'child' && person.does === 'out' && (person.lives === 'own' || person.lives === 'abroad') && <p className="game__small">No figure says who pays for them, so it is not counted here.</p>}
      {happened.length === 0 ? (
        records.length > 1 && <p>Nothing has happened to them since 2026.</p>
      ) : (
        <ul className="closeup__since" role="list">
          {happened.map((e, i) => <li key={i}><strong>{e.year}:</strong> {e.text}</li>)}
        </ul>
      )}
      <label className="closeup__label" htmlFor="person-name">Name</label>
      <input id="person-name" className="closeup__name" type="text" maxLength={MAX_NAME} autoComplete="off" spellCheck={false}
        aria-describedby="person-name-hint" value={names[id] ?? ''} onChange={(e) => rename(e.target.value)} />
      <p id="person-name-hint" className="game__small">
        You can leave it empty, up to {MAX_NAME} characters. It is shown beside the text and never changes a number. It is not sent
        anywhere. {isSaving(simId) ? 'It is saved on this device with this life.' : 'It is kept only while this page is open, unless you save this life on this device.'}
      </p>
    </div>
  );
}
