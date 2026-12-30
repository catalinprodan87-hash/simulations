/* What is said of someone close, on the screens and on the map. Nothing is said that the reader did not give or this life did not show. */
import type { Names, Person, PersonId, YearRecord } from './types';

export const roleOf = (id: PersonId): Person['role'] => (id === 'mother' || id === 'father' ? id : id.startsWith('partner') ? 'partner' : 'child');

/** "Ana", or "Your partner", "Your child, 12", "Your mother". Someone who has died or left is not among `people` any more. */
export function called(id: PersonId, people: readonly Person[], names: Names): string {
  const name = names[id]?.trim();
  if (name) return name;
  const role = roleOf(id);
  const age = role === 'child' ? people.find((p) => p.id === id)?.age : undefined;
  return `Your ${role}${age === undefined ? '' : `, ${age}`}`;
}

/** The names the reader gave to those a sentence is about: "Ana", "Ana and Radu"; empty when none has one. */
export function namesOf(who: readonly PersonId[] | undefined, names: Names): string {
  const given = (who ?? []).map((id) => names[id]?.trim()).filter((n): n is string => !!n);
  return given.length < 2 ? given.join('') : `${given.slice(0, -1).join(', ')} and ${given[given.length - 1]}`;
}

export function livesWords({ role, lives }: Person): string {
  switch (lives) {
    case 'withYou': return 'Lives with you';
    case 'otherParent': return 'Lives with their other parent';
    case 'abroad': return 'Lives abroad';
    // Where a parent lives is not asked: only that it is not with the reader.
    case 'own': return role === 'mother' || role === 'father' ? 'Does not live with you' : 'Has a home of their own';
  }
}

const DOES: Record<NonNullable<Person['does']>, string> = {
  small: 'Not at kindergarten yet',
  kindergarten: 'Goes to kindergarten',
  school: 'Goes to school',
  student: 'Studies',
  working: 'Has paid work',
  out: 'Has no paid work',
  retired: 'Is retired',
  home: 'Has no income of their own',
};
export const doesWords = ({ does }: Person): string | undefined => does && DOES[does];

const HELP = { you: 'You give it.', paid: 'It is paid for.', none: 'You neither give it nor pay for it.' };
export const helpWords = ({ needsHelp }: Person): string | undefined => needsHelp && `Needs help every day. ${HELP[needsHelp]}`;

/** Illness that began in this life: nobody's health in 2026 is asked but the reader's. */
export const illWords = ({ ill }: Person): string | undefined => (ill ? 'Has a long-lasting illness that limits daily life' : undefined);

/** What the reader did not tell and the app filled in. */
export function assumedWords(person: Person): string | undefined {
  const usual = person.role === 'partner' ? 'the partner of someone your age' : 'a parent of someone your age';
  const parts = (person.assumed ?? []).map((a) =>
    a === 'age' ? `their age, as usual for ${usual}`
    : a === 'does' ? 'what they do today, drawn by luck as often as people of that age do it'
    : 'that they already needed daily help in 2026, drawn by luck as often as people of that age do',
  );
  return parts.length ? `The app filled this in: ${parts.join('; ')}.` : undefined;
}

/** Someone who was part of this life and is not any more. */
export type Gone = { person: Person; how: 'died' | 'separated' | 'gone'; year: number };

/** Those who have died or left since 2026, up to the last of these years, in the order in which they went. */
export function goneFrom(records: readonly YearRecord[]): Gone[] {
  const now = new Set(records[records.length - 1].view.people.map((p) => p.id));
  const out: Gone[] = [];
  records.forEach((r, i) => {
    for (const person of records[i - 1]?.view.people ?? []) {
      if (now.has(person.id) || r.view.people.some((p) => p.id === person.id)) continue;
      const kinds = r.events.filter((e) => e.who?.includes(person.id)).map((e) => e.kind);
      const how = kinds.some((k) => k === 'partnerDied' || k === 'parentDied') ? 'died' : kinds.includes('separated') ? 'separated' : 'gone';
      out.push({ person, how, year: r.view.year });
    }
  });
  return out;
}

export const goneWords = ({ how, year }: Gone): string =>
  how === 'died' ? `Died in ${year}` : how === 'separated' ? `You separated in ${year}` : `Not part of your life since ${year}`;

/** What has happened to them since 2026, as it was told. */
export const happenedTo = (id: PersonId, records: readonly YearRecord[]): { year: number; text: string }[] =>
  records.flatMap((r) => r.events.filter((e) => e.who?.includes(id)).map((e) => ({ year: r.view.year, text: e.text })));
