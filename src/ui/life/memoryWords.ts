/*
 * What this life knows of a partner, a child and the reader's own mood, in plain words, and since when where the years show it. What
 * nobody told and no moment showed is not there, so it is never claimed. No word of blame, pity or diagnosis.
 */
import { FIRST_YEAR, type Year } from '../../data/years';
import type { PersonId, PersonMemory, YearRecord } from '../../life/types';

/** The year in which the last unbroken run of years with this began. Undefined where it was so in 2026 already, or is not so now. */
function since(records: readonly YearRecord[], is: (r: YearRecord) => boolean): Year | undefined {
  let k = records.length;
  while (k > 0 && is(records[k - 1])) k--;
  return k === records.length || records[k].view.year === FIRST_YEAR ? undefined : records[k].view.year;
}
const sinceWords = (year: Year | undefined) => (year === undefined ? '' : `, since ${year}`);

/** What is told of somebody: `short` is what their row in the list says too. */
export type Remembers = { text: string; short: boolean };

export function memoryWords(id: PersonId, records: readonly YearRecord[]): Remembers[] {
  const of = (r: YearRecord): PersonMemory => r.view.people.find((p) => p.id === id)?.memory ?? {};
  const now = records[records.length - 1].view.people.find((p) => p.id === id);
  const memory = now?.memory;
  if (!now || !memory) return [];
  const from = (is: (m: PersonMemory) => boolean) => since(records, (r) => is(of(r)));
  /** What stands as it is now, with its year. */
  const held = <K extends keyof PersonMemory>(key: K) => from((m) => m[key] === memory[key]);
  const out: Remembers[] = [];
  const say = (text: string, short = true) => void out.push({ text, short });

  if (now.role === 'partner') {
    const { closeness, outside, married, years } = memory;
    // Who talks about separating still argues, so the arguing counts from where it began.
    if (closeness === 'tense') say(`You and your partner often argue${sinceWords(from((m) => m.closeness === 'tense' || m.closeness === 'break'))}`);
    if (closeness === 'break') say(`You and your partner talk about separating${sinceWords(held('closeness'))}`);
    if (closeness === 'close') {
      const year = held('closeness');
      say(`You and your partner get on well${year === undefined ? '' : ` again, since ${year}`}`);
    }
    if (outside) {
      // Whose it is, or was, shows in the last year in which it began: the reader found out about their partner, or chose it.
      const began = records.filter((r, i) => of(r).outside === 'yes' && (i === 0 || of(records[i - 1]).outside !== 'yes')).pop();
      const theirs = began?.events.some((e) => e.moment === 'partnerMetSomeone');
      if (outside === 'yes') say(`${theirs ? 'Your partner sees' : 'You see'} someone else${sinceWords(held('outside'))}`);
      else if (began) say(`${theirs ? 'Your partner no longer sees' : 'You no longer see'} someone else${sinceWords(held('outside'))}`);
    }
    if (married) say(married === 'yes' ? `You are married${sinceWords(held('married'))}` : 'You live together unmarried', false);
    if (years !== undefined) say(years < 1 ? 'You have lived together for less than a year' : `You have lived together for ${years} ${years === 1 ? 'year' : 'years'}`, false);
    return out;
  }

  const { school, skips, company, bullied, drugs, near, track, leftSchool, baby } = memory;
  if (school) say(`Does ${{ well: 'well', middling: 'so-so', badly: 'badly' }[school]} at school${sinceWords(held('school'))}`);
  if (skips) say(`${skips === 'yes' ? 'Often skips school' : 'Goes to school every day again'}${sinceWords(held('skips'))}`);
  if (bullied) say(`${bullied === 'yes' ? 'Is bullied at school' : 'Is no longer bullied at school'}${sinceWords(held('bullied'))}`);
  if (company) say(`${company === 'bad' ? 'Spends most evenings with friends who get into trouble' : 'No longer sees the friends who got into trouble'}${sinceWords(held('company'))}`);
  if (drugs) {
    const year = held('drugs');
    say(drugs === 'yes' ? `Has used drugs with friends${year === undefined ? '' : `, as you know since ${year}`}` : 'Has not used drugs for a year or more, as far as you know');
  }
  if (near) say(`${near === 'distant' ? 'Tells you less than before' : 'Talks to you again about what goes on'}${sinceWords(held('near'))}`);
  if (leftSchool) {
    const year = held('leftSchool');
    say(`Left school${year === undefined ? '' : ` in ${year}`} without finishing it`);
  }
  if (track) say(`${now.does === 'school' ? 'Goes' : 'Went'} to a ${track === 'trade' ? 'technical or trade school' : 'high school that leads to university'}`, false);
  if (baby) {
    const born = from((m) => m.baby !== undefined);
    say(`Has a child of their own${born === undefined ? '' : `, born in ${born}`}, who ${baby === 'withYou' ? 'lives with you' : 'does not live with you'}`);
  }
  return out;
}

/** The reader's own mood, or nothing while it is not known or was left out. */
export function moodWords(records: readonly YearRecord[]): { text: string; low: boolean } | undefined {
  const { mood } = records[records.length - 1].view.health;
  if (!mood) return undefined;
  const year = since(records, (r) => r.view.health.mood === mood);
  if (mood === 'low') return { text: year === undefined ? 'You rarely feel happy' : `You feel low on most days, since ${year}`, low: true };
  return { text: year === undefined ? 'You mostly feel well' : `You feel better again on most days, since ${year}`, low: false };
}
