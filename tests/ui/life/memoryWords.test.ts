import { describe, expect, it } from 'vitest';
import type { LifeEvent, LifeView, Person, PersonId, PersonMemory, YearRecord } from '../../../src/life/types';
import { memoryWords, moodWords } from '../../../src/ui/life/memoryWords';

const event = (moment: LifeEvent['moment'], who: PersonId): LifeEvent => ({ kind: 'moment', moment, text: 'x.', turning: true, refs: [], who: [who] });
/** One year after the other, from 2026. */
const years = (id: PersonId, memories: (PersonMemory | undefined)[], events: Record<number, LifeEvent[]> = {}, over: Partial<Person> = {}): YearRecord[] =>
  memories.map((memory, i) => ({
    events: events[2026 + i] ?? [],
    view: { year: 2026 + i, health: { ill: false }, people: [{ id, role: id.startsWith('partner') ? 'partner' : 'child', age: 14, lives: 'withYou', does: 'school', ...(memory ? { memory } : {}), ...over }] } as unknown as LifeView,
  }));
const said = (...args: Parameters<typeof years>) => memoryWords(args[0], years(...args)).map((m) => m.text);

describe('the two of you', () => {
  it('says nothing that is not known', () => {
    expect(said('partner1', [undefined, undefined])).toEqual([]);
    expect(said('partner1', [{ married: 'yes' }])).toEqual(['You are married']);
  });
  it('says since when, only where the years show it', () => {
    expect(said('partner1', [{ closeness: 'tense' }, { closeness: 'tense' }])).toEqual(['You and your partner often argue']);
    expect(said('partner1', [{}, { closeness: 'tense' }, { closeness: 'tense' }])).toEqual(['You and your partner often argue, since 2027']);
    expect(said('partner1', [{}, { closeness: 'tense' }, { closeness: 'break' }])).toEqual(['You and your partner talk about separating, since 2028']);
    // They went on arguing all the time.
    expect(said('partner1', [{}, { closeness: 'tense' }, { closeness: 'break' }, { closeness: 'tense' }])).toEqual(['You and your partner often argue, since 2027']);
    expect(said('partner1', [{ closeness: 'close' }])).toEqual(['You and your partner get on well']);
    expect(said('partner1', [{}, { closeness: 'tense' }, { closeness: 'close' }])).toEqual(['You and your partner get on well again, since 2028']);
  });
  it('says who sees someone else: the partner whom the reader found out about, or the reader', () => {
    expect(said('partner1', [{}, { outside: 'yes' }], { 2027: [event('partnerMetSomeone', 'partner1')] })).toEqual(['Your partner sees someone else, since 2027']);
    expect(said('partner1', [{}, { outside: 'yes' }])).toEqual(['You see someone else, since 2027']);
    expect(said('partner1', [{}, { outside: 'yes' }, { outside: 'no' }])).toEqual(['You no longer see someone else, since 2028']);
    expect(said('partner1', [{}, { outside: 'yes' }, { outside: 'no' }], { 2027: [event('partnerMetSomeone', 'partner1')] })).toEqual(['Your partner no longer sees someone else, since 2028']);
    expect(said('partner1', [{ outside: 'no' }])).toEqual([]);
  });
  it('says a wedding and the years together on the card, not in the list', () => {
    const all = memoryWords('partner1', years('partner1', [{ married: 'no', years: 0 }, { married: 'yes', years: 1 }]));
    expect(all).toEqual([{ text: 'You are married, since 2027', short: false }, { text: 'You have lived together for 1 year', short: false }]);
  });
});

describe('a child', () => {
  it('is told in the same plain way for what is hard and for what has ended', () => {
    expect(said('child1', [{ school: 'middling' }, { school: 'badly', skips: 'yes', bullied: 'yes', company: 'bad', drugs: 'yes', near: 'distant' }])).toEqual([
      'Does badly at school, since 2027', 'Often skips school, since 2027', 'Is bullied at school, since 2027', 'Spends most evenings with friends who get into trouble, since 2027',
      'Has used drugs with friends, as you know since 2027', 'Tells you less than before, since 2027',
    ]);
    expect(said('child1', [{}, { skips: 'yes', bullied: 'yes', company: 'bad', drugs: 'yes', near: 'distant' }, { skips: 'no', bullied: 'no', company: 'good', drugs: 'no', near: 'close' }])).toEqual([
      'Goes to school every day again, since 2028', 'Is no longer bullied at school, since 2028', 'No longer sees the friends who got into trouble, since 2028',
      'Has not used drugs for a year or more, as far as you know', 'Talks to you again about what goes on, since 2028',
    ]);
  });
  it('who left school, or has a child, is told with the year and no more', () => {
    expect(said('child1', [{}, { track: 'trade', leftSchool: true, baby: 'withYou' }, { leftSchool: true, baby: 'elsewhere' }])).toEqual(['Left school in 2027 without finishing it', 'Has a child of their own, born in 2027, who does not live with you']);
    expect(said('child1', [{ track: 'theory' }])).toEqual(['Goes to a high school that leads to university']);
    expect(said('child1', [{ track: 'theory' }], {}, { does: 'student' })).toEqual(['Went to a high school that leads to university']);
  });
  it('who is not there any more has no lines', () => expect(memoryWords('child2', years('child1', [{ school: 'well' }]))).toEqual([]));
});

describe('your mood', () => {
  const mood = (...all: (LifeView['health']['mood'] | undefined)[]) => moodWords(all.map((m, i) => ({ events: [], view: { year: 2026 + i, people: [], health: { ill: false, ...(m ? { mood: m } : {}) } } as unknown as LifeView })));
  it('is said only where it is known', () => {
    expect(mood(undefined, undefined)).toBeUndefined();
    expect(mood('well')).toEqual({ text: 'You mostly feel well', low: false });
    expect(mood('low', 'low')).toEqual({ text: 'You rarely feel happy', low: true });
    expect(mood(undefined, 'low', 'low')).toEqual({ text: 'You feel low on most days, since 2027', low: true });
    expect(mood('well', 'low', 'well')).toEqual({ text: 'You feel better again on most days, since 2028', low: false });
  });
});
