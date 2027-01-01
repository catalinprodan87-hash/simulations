import type { Answer, Moment } from './types';

const letBe: Answer = { id: 'letBe', title: 'Let it be', what: 'You say what you think about it and change nothing else for now.' };
const time: Answer = { id: 'time', title: 'Talk more and spend more time together', what: 'You talk with your child about it and keep time in the week for the two of you.', hours: 'answer.time.hours' };
const limits: Answer = { id: 'limits', title: 'Set limits', what: 'You agree when to be home, with whom and what follows when that is not kept.' };
const talkSchool: Answer = { id: 'talkSchool', title: 'Talk to the school', what: 'You go to the teachers and the school counsellor and stay in touch with them.', hours: 'answer.school.hours' };
const changeSchool: Answer = { id: 'changeSchool', title: 'Change the school', what: 'Your child goes to another school in the city.' };

const AT_SCHOOL = [7, 18] as const;
const TEENS = [12, 18] as const;

export const CHILD: readonly Moment[] = [
  {
    id: 'marksFall', about: 'child', ages: AT_SCHOOL,
    how: { kind: 'begins', remembers: 'school', level: 'badly', ends: 'ends.marks', chance: 'marksDown' },
    says: '{child} gets worse marks at school than before.',
    asks: {
      question: 'What do you do?', factor: 'forMarks',
      answers: [letBe, { ...time, title: 'Help with school yourself', what: 'You sit down with your child and the school work every week.' }, { id: 'lessons', title: 'Pay for private lessons', what: 'A teacher helps your child every week during the school year.', cost: 'answer.lessons.cost', paid: 'monthly' }, { ...talkSchool, title: 'Talk to the teachers' }],
    },
  },
  {
    id: 'marksRise', about: 'child', ages: AT_SCHOOL,
    how: { kind: 'ends', remembers: 'school', level: 'badly', ends: 'ends.marks', chance: 'marksUp' },
    says: '{child} gets better marks at school than before.',
  },
  {
    id: 'newFriends', about: 'child', ages: [6, 18],
    how: { kind: 'rate', rate: ['moment.newFriends'] },
    says: '{child} has made new friends and is often out with them.',
  },
  {
    id: 'firstLove', about: 'child', ages: [13, 18],
    how: { kind: 'rate', rate: ['moment.firstLove'] },
    says: '{child} is in love for the first time.',
  },
  {
    id: 'growsDistant', about: 'child', ages: [11, 18],
    how: { kind: 'begins', remembers: 'near', level: 'distant', ends: 'ends.near' },
    says: '{child} tells you less than before, and it is hard to talk.',
  },
  {
    id: 'closeAgain', about: 'child', ages: [11, 18],
    how: { kind: 'ends', remembers: 'near', level: 'distant', ends: 'ends.near' },
    says: '{child} talks to you again about what goes on.',
  },
  {
    id: 'skipsSchool', about: 'child', ages: TEENS,
    how: { kind: 'begins', remembers: 'skips', level: 'yes', ends: 'ends.skips', chance: 'skip' },
    says: 'The school tells you that {child} has been skipping classes for weeks.',
    asks: { question: 'What do you do?', factor: 'forSkips', answers: [letBe, time, limits, talkSchool] },
  },
  {
    id: 'backAtSchool', about: 'child', ages: TEENS,
    how: { kind: 'ends', remembers: 'skips', level: 'yes', ends: 'ends.skips', chance: 'stopSkip' },
    says: '{child} goes to school every day again.',
  },
  {
    id: 'badCompany', about: 'child', ages: TEENS,
    how: { kind: 'begins', remembers: 'company', level: 'bad', ends: 'ends.company', chance: 'badCompany' },
    says: '{child} spends most evenings with friends who get into trouble.',
    asks: { question: 'What do you do?', factor: 'forCompany', answers: [letBe, time, limits, changeSchool] },
    help: 'child',
  },
  {
    id: 'leavesCompany', about: 'child', ages: TEENS,
    how: { kind: 'ends', remembers: 'company', level: 'bad', ends: 'ends.company', chance: 'leaveCompany' },
    says: '{child} no longer sees the friends who got into trouble.',
  },
  {
    id: 'bullied', about: 'child', topic: 'bullying', ages: [7, 18],
    how: { kind: 'begins', remembers: 'bullied', level: 'yes', ends: 'ends.bullied', chance: 'bully' },
    says: 'You learn that {child} is bullied at school.',
    asks: { question: 'What do you do?', factor: 'forBullied', answers: [letBe, time, talkSchool, changeSchool] },
    help: 'child',
  },
  {
    id: 'bullyingEnds', about: 'child', topic: 'bullying', ages: [7, 18],
    how: { kind: 'ends', remembers: 'bullied', level: 'yes', ends: 'ends.bullied', chance: 'stopBullied' },
    says: '{child} is no longer bullied at school.',
  },
  {
    id: 'usesDrugs', about: 'child', topic: 'drugs', ages: [14, 18],
    how: { kind: 'begins', remembers: 'drugs', level: 'yes', ends: 'ends.drugs', chance: 'drug' },
    says: 'You find out that {child} has used drugs with friends.',
    asks: {
      question: 'What do you do?', factor: 'forDrugs',
      answers: [letBe, time, limits, { id: 'counsel', title: 'Go to a counsellor', what: 'You and your child go to a free centre that advises families about drugs.', hours: 'answer.counsel.hours' }],
    },
    help: 'drugs',
  },
  {
    id: 'stopsDrugs', about: 'child', topic: 'drugs', ages: [14, 18],
    how: { kind: 'ends', remembers: 'drugs', level: 'yes', ends: 'ends.drugs', chance: 'stopDrugs' },
    says: '{child} has not used drugs for a year, as far as you know.',
  },
  {
    id: 'whichSchool', about: 'child', ages: [15, 15],
    how: { kind: 'follows' },
    says: '{child} sits the exam after eight classes and has to choose a high school.',
    asks: {
      question: 'Which school do you support?',
      answers: [
        { id: 'theory', title: 'One that leads to university', what: 'A high school with a long programme. Its places go by the marks in the exam.' },
        { id: 'trade', title: 'A technical or trade school', what: 'A school that also teaches a trade.' },
        { id: 'theirChoice', title: 'Let your child choose', what: 'You leave the choice to your child.' },
      ],
    },
  },
  {
    id: 'wantsToQuit', about: 'child', ages: [15, 18],
    how: { kind: 'rate', rate: ['moment.wantsToQuit'], chance: 'quit' },
    says: '{child} wants to leave school without finishing it.',
    asks: { question: 'What do you do?', factor: 'forQuit', answers: [{ ...letBe, title: 'Leave it to your child', what: 'You say what you think and let your child decide.' }, time, talkSchool, changeSchool] },
  },
  { id: 'quitsSchool', about: 'child', ages: [15, 19], how: { kind: 'follows' }, says: '{child} leaves school without finishing it.' },
  { id: 'staysAtSchool', about: 'child', ages: [15, 19], how: { kind: 'follows' }, says: '{child} stays at school after all.' },
  {
    id: 'teenParent', about: 'child', topic: 'teenParent', ages: [15, 19],
    how: { kind: 'rate', rate: ['moment.teenParent'], chance: 'teenParent' },
    says: '{child} is going to be a parent and will keep the baby.',
    asks: {
      question: 'What do you do?',
      answers: [
        { id: 'helpBaby', title: 'Help with the baby', what: 'The baby lives with you, you share the care, and your child can go on with school.' },
        { id: 'letBe', title: 'Leave it to them', what: 'The young parents and the other family look after the baby.' },
      ],
    },
    help: 'child',
  },
];
