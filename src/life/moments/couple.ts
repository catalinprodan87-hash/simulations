import type { Answer, Moment } from './types';

const letBe: Answer = { id: 'letBe', title: 'Let it be', what: 'You do nothing about it for now.' };
const talk: Answer = { id: 'talk', title: 'Talk it through', what: 'You two talk about what is wrong, more than once.' };
const time: Answer = { id: 'time', title: 'Make time for each other', what: 'You keep time in the week for the two of you.', hours: 'answer.time.hours' };
const counsel: Answer = { id: 'counsel', title: 'Go to a counsellor together', what: 'You two see a couples counsellor for some months.', hours: 'answer.counsel.hours', cost: 'answer.counsel.cost', paid: 'once' };
const leave: Answer = { id: 'leave', title: 'Separate', what: 'You end it. What you have together is shared, and children you have live mostly with one of you.' };

export const COUPLE: readonly Moment[] = [
  {
    id: 'argueMore', about: 'couple',
    how: { kind: 'begins', remembers: 'closeness', level: 'tense', ends: 'ends.tense', chance: 'argue' },
    says: 'You and {partner} argue more often than before.',
    asks: { question: 'What do you do?', factor: 'care', answers: [letBe, talk, time, counsel, leave] },
    help: 'violence',
  },
  {
    id: 'getOnAgain', about: 'couple',
    how: { kind: 'ends', remembers: 'closeness', level: 'tense', ends: 'ends.tense', chance: 'mend' },
    says: 'You and {partner} argue less and get on well again.',
    saysFrom: { break: 'You and {partner} no longer speak of separating, but you still argue often.' },
  },
  {
    id: 'talkOfBreak', about: 'couple',
    how: { kind: 'begins', remembers: 'closeness', level: 'break', ends: 'ends.break', chance: 'wantBreak' },
    says: '{partner} says that it cannot go on like this and speaks of separating.',
    asks: { question: 'What do you do?', factor: 'care', answers: [letBe, talk, time, counsel, leave] },
    help: 'violence',
  },
  {
    id: 'someoneInterested', about: 'couple', topic: 'otherPeople',
    how: { kind: 'rate', rate: ['moment.someoneInterested'] },
    says: 'Someone you know shows that they would like to be more than a friend.',
    asks: {
      question: 'What do you do?',
      answers: [
        { id: 'keepAway', title: 'Keep your distance', what: 'You let them know that there is nothing in it.' },
        { id: 'see', title: 'See them', what: 'You begin to see each other, and your partner does not know.' },
        leave,
      ],
    },
  },
  {
    id: 'partnerMetSomeone', about: 'couple', topic: 'otherPeople',
    how: { kind: 'begins', remembers: 'outside', level: 'yes', ends: 'ends.outside', chance: 'partnerMeets' },
    says: 'You find out that {partner} is seeing someone else.',
    asks: { question: 'What do you do?', factor: 'care', answers: [{ ...letBe, title: 'Wait', what: 'You say nothing for now and wait.' }, talk, time, counsel, leave] },
  },
  {
    id: 'outsideEnds', about: 'couple', topic: 'otherPeople',
    how: { kind: 'ends', remembers: 'outside', level: 'yes', ends: 'ends.outside' },
    says: 'There is nobody else any more, and you and {partner} are still together.',
  },
  {
    id: 'wedding', about: 'couple',
    how: { kind: 'rate', rate: ['moment.wedAtOnce', 'moment.wedUnder35', 'moment.wed35to54', 'moment.wed55plus'] },
    says: 'You and {partner} speak of getting married.',
    asks: {
      question: 'Do you marry?',
      answers: [
        { id: 'marry', title: 'Marry', what: 'You marry this year.', cost: 'wedding.cost', paid: 'once' },
        { id: 'letBe', title: 'Not now', what: 'You stay together as you are.' },
      ],
    },
  },
];
