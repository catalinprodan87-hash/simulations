/* The character questions: their chapters, their order, their answers, which of them a person gets, and when the answers make a Character. */
import type { Factor, Start } from '../../life/factors';
import { TOPICS, type Topic } from '../../life/moments';
import { MATTERS, MAX_MATTERS, WORKS, WORK_KINDS } from '../../life/types';
import { OLDEST_PARENT, PARENTS, PARTNER_AGES, type Which } from '../../life/engine/state';
import type { Character, Gender, Matter, PlaceId, Tenure, Work, WorkKind } from '../../life/types';

/**
 * The answers so far. `surprised`: the person came from "Surprise me" and is new to the reader. `partnerAgeUnknown`: "I don't
 * know" was the answer. `askPartnerAge`: a partner came into the household after the last question was seen. `skipped`: questions
 * passed over one by one; `left`: chapters of which everything that can be skipped was left out. `editing`: the question opened from
 * the summary, which is where the reader goes back to.
 */
export type Draft = Partial<Character> & {
  surprised?: boolean; partnerAgeUnknown?: boolean; askPartnerAge?: boolean; skipped?: QuestionId[]; left?: ChapterId[]; editing?: QuestionId;
};

export type ChapterId = 'you' | 'job' | 'purse' | 'habits' | 'people' | 'past';
export type QuestionId =
  | 'gender' | 'age' | 'work' | 'pay' | 'household' | 'partnerAge' | 'partnerPay' | 'children' | 'place' | 'home' | 'savings' | 'health' | 'parents' | 'leaveOut' | 'matters'
  | keyof Start;
export type StepId = ChapterId | QuestionId;
export type Question = { id: QuestionId; title: string };

export type Chapter = {
  id: ChapterId;
  title: string;
  /** The factors these answers set: CHANCES says which chances they move. */
  factors: readonly Factor[];
  /** What else they move, in plain words. */
  also: string;
  /** Which of its questions the game cannot start a life without. */
  needs?: string;
  /** Where skipping does not mean the average of people like you. */
  apart?: string;
  questions: readonly Question[];
};

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'you', title: 'You', factors: [],
    also: 'Your age and gender set the usual chance of almost everything that can happen, from losing a job to falling ill. Your neighbourhood and your home set what living there costs, what a move changes and how long the trip to work takes.',
    needs: 'The game needs all four. What you pay for your home is the only part you can leave out.',
    questions: [
      { id: 'gender', title: 'Who are you?' },
      { id: 'age', title: 'How old are you today?' },
      { id: 'place', title: 'Which neighbourhood do you live in?' },
      { id: 'home', title: 'What is your home?' },
    ],
  },
  {
    id: 'job', title: 'Education and work', factors: ['education', 'contract', 'tenure'],
    also: 'Your kind of work also sets how much of it AI can take over, and what a new job pays.',
    needs: 'The game needs one of them: what you do.',
    questions: [
      { id: 'education', title: 'What is the highest level of education you have finished?' },
      { id: 'work', title: 'What do you do?' },
      { id: 'contract', title: 'What kind of contract do you have?' },
      { id: 'tenure', title: 'How many years have you been in this job?' },
    ],
  },
  {
    id: 'purse', title: 'Money', factors: ['debts'],
    also: 'What comes in, what you have saved and what you owe also set what is left each month and what you can afford.',
    needs: 'The game needs two of them: what comes in and what you have saved.',
    apart: 'If you skip your debts, you also start without any.',
    questions: [
      { id: 'pay', title: 'What comes in for you each month, after tax?' },
      { id: 'savings', title: 'How much have you saved?' },
      { id: 'debts', title: 'How much do you owe, besides a home loan?' },
    ],
  },
  {
    id: 'habits', title: 'Health and habits', factors: ['smoking', 'alcohol', 'sport', 'sleep', 'mood', 'lonely'],
    also: 'An illness you already have changes your chance of dying too. How often you feel lonely sets how close you are to friends when the game starts.',
    apart: 'If you skip the first one, about illness, you start without one.',
    questions: [
      { id: 'health', title: 'Do you have a long-lasting illness or health problem?' },
      { id: 'smoking', title: 'Do you smoke?' },
      { id: 'alcohol', title: 'How often do you drink a lot at one time?' },
      { id: 'sport', title: 'Do you exercise every week?' },
      { id: 'sleep', title: 'How long do you usually sleep at night?' },
      { id: 'mood', title: 'How often have you felt happy in the last four weeks?' },
      { id: 'lonely', title: 'How often do you feel lonely?' },
    ],
  },
  {
    id: 'people', title: 'Your people', factors: ['married', 'together', 'closeness', 'school'],
    also: 'What you say about your partner sets their own chances, such as losing a job. The ages of your children and parents set what they cost, and when someone may need help or die.',
    needs: 'The game needs to know who you live with. With a partner or children it also needs the children’s ages and what comes in for your partner.',
    apart: 'If you skip your partner’s health, your partner starts without a long-lasting illness. If you skip your parents, the game leaves them out.',
    questions: [
      { id: 'household', title: 'Who do you live with?' },
      { id: 'partnerAge', title: 'How old is your partner?' },
      { id: 'partnerPay', title: 'What comes in for your partner each month?' },
      { id: 'partnerEducation', title: 'What is the highest level of education your partner has finished?' },
      { id: 'partnerContract', title: 'What kind of contract does your partner have?' },
      { id: 'partnerIll', title: 'Does your partner have a long-lasting illness or health problem?' },
      { id: 'together', title: 'How many years have you lived together?' },
      { id: 'married', title: 'Are you married to each other?' },
      { id: 'closeness', title: 'How do the two of you get on?' },
      { id: 'children', title: 'How old are your children?' },
      { id: 'school', title: 'How is school going?' },
      { id: 'parents', title: 'Are your parents living?' },
    ],
  },
  {
    id: 'past', title: 'Your past and support', factors: ['childhood'],
    also: 'Someone who could help with money changes what happens in a year when you run short.',
    apart: 'If you skip the second one, the game counts on no help.',
    questions: [
      { id: 'childhood', title: 'How was money at home when you were about 14?' },
      { id: 'help', title: 'Could family or friends help you with money in a bad year?' },
    ],
  },
];
/** One page after the last chapter, outside all of them: only for a character the reader makes. */
const LEAVE_OUT: Question = { id: 'leaveOut', title: 'Is there something you do not want in this life?' };
const LAST: Question = { id: 'matters', title: 'What matters most to you?' };
export const QUESTIONS: readonly Question[] = [...CHAPTERS.flatMap((c) => c.questions), LEAVE_OUT, LAST];

/** Every screen before the choice of a future, in order: each chapter's own page, then its questions. The session keeps the place in this list. */
export const STEPS: readonly StepId[] = [...CHAPTERS.flatMap((c): StepId[] => [c.id, ...c.questions.map((q) => q.id)]), 'leaveOut', 'matters'];

export const chapterOf = (id: StepId): Chapter | undefined => CHAPTERS.find((c) => c.id === id || c.questions.some((q) => q.id === id));

export type Option<T> = { value: T; label: string };

export const MIN_AGE = 18;
export const MAX_AGE = 90;
export const MAX_CHILDREN = 5;
export const MAX_CHILD_AGE = 25;
export const MIN_PARENT_GAP = 14;
export { OLDEST_PARENT, PARENTS };
export const [MIN_PARTNER_AGE, MAX_PARTNER_AGE] = PARTNER_AGES;

export type Parent = Which;

export const GENDER_OPTIONS: Option<Gender>[] = [
  { value: 'woman', label: 'Woman' },
  { value: 'man', label: 'Man' },
  { value: 'other', label: 'Another gender' },
];

const WORK_NAMES: Record<Work, string> = {
  office: 'Office',
  tech: 'Tech and IT',
  trades: 'Trades (building, repair, factory)',
  transport: 'Transport',
  care: 'Health and care',
  education: 'Education',
  services: 'Shops and services',
  public: 'Public sector',
  looking: 'Looking for work',
  student: 'Student',
  retired: 'Retired',
};
export const WORK_OPTIONS: Option<Work>[] = WORKS.map((w) => ({ value: w, label: WORK_NAMES[w] }));
export const WORK_KIND_OPTIONS: Option<WorkKind>[] = WORK_KINDS.map((w) => ({ value: w, label: WORK_NAMES[w] }));

/*
 * Net euros a month. The middle of each range is stored; the two open ends are stored as €400 (under €500)
 * and €5,500 (over €4,500).
 */
export const PAY_RANGES: Option<number>[] = [
  { value: 0, label: 'Nothing' },
  { value: 400, label: 'Under €500' },
  { value: 650, label: '€500 to €800' },
  { value: 1000, label: '€800 to €1,200' },
  { value: 1500, label: '€1,200 to €1,800' },
  { value: 2300, label: '€1,800 to €2,800' },
  { value: 3650, label: '€2,800 to €4,500' },
  { value: 5500, label: 'Over €4,500' },
];
const PAY_STARTS = [500, 800, 1200, 1800, 2800, 4500];
/** The value stored for the range that an amount falls in. */
export const payRange = (amount: number): number => PAY_RANGES[amount <= 0 ? 0 : 1 + PAY_STARTS.filter((from) => amount >= from).length].value;

const EDUCATION_OPTIONS: Option<NonNullable<Start['education']>>[] = [
  { value: 'high', label: 'A university degree' },
  { value: 'middle', label: 'High school or a trade school, with or without a course after it' },
  { value: 'low', label: 'Ten classes or fewer' },
];
const CONTRACT_OPTIONS: Option<NonNullable<Start['contract']>>[] = [
  { value: 'permanent', label: 'Permanent' },
  { value: 'temporary', label: 'Temporary, until a set date' },
  { value: 'self', label: 'I work for myself, or without a contract' },
];
const YES_NO: Option<boolean>[] = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
];

/**
 * The new questions answered from a list: each answer is a level of its factor (src/life/factors.ts), in the words in which its share was
 * measured (docs/mankind-2040/life-numbers/odds-*.json). Half of those who smoke now and then are counted with those who stopped.
 */
export const START_OPTIONS = {
  education: EDUCATION_OPTIONS,
  contract: CONTRACT_OPTIONS,
  // Euros. The middle of each range is stored, and 40,000 for the open end.
  debts: [
    { value: 0, label: 'Nothing' },
    { value: 500, label: 'Up to €1,000' },
    { value: 3000, label: '€1,000 to €5,000' },
    { value: 10000, label: '€5,000 to €15,000' },
    { value: 22500, label: '€15,000 to €30,000' },
    { value: 40000, label: 'Over €30,000' },
  ],
  smoking: [
    { value: 'never', label: 'I never have' },
    { value: 'stopped', label: 'I smoked before, or only now and then' },
    { value: 'daily', label: 'Every day' },
  ],
  alcohol: [
    { value: 'little', label: 'Never, or less than once a week' },
    { value: 'heavy', label: 'Once a week or more' },
  ],
  sport: [
    { value: 'often', label: 'Every week' },
    { value: 'little', label: 'Less often, or not at all' },
  ],
  sleep: [
    { value: 'enough', label: 'Six hours or more' },
    { value: 'short', label: 'Less than six hours' },
  ],
  mood: [
    { value: 'well', label: 'Sometimes, or more often' },
    { value: 'low', label: 'Rarely or never' },
  ],
  lonely: [
    { value: 'no', label: 'Never, seldom or now and then' },
    { value: 'yes', label: 'Often' },
  ],
  childhood: [
    { value: 'fine', label: 'Good, or enough to get by' },
    { value: 'hard', label: 'Bad, there was often too little' },
  ],
  help: YES_NO,
  partnerEducation: EDUCATION_OPTIONS,
  partnerContract: CONTRACT_OPTIONS.map((o) => (o.value === 'self' ? { ...o, label: 'Works for themselves, or without a contract' } : o)),
  partnerIll: YES_NO,
  married: [
    { value: 'yes', label: 'Yes' },
    { value: 'no', label: 'No' },
  ],
  closeness: [
    { value: 'close', label: 'We get on well, even if we argue now and then' },
    { value: 'tense', label: 'We often argue' },
  ],
} as const satisfies { [K in Exclude<keyof Start, 'tenure' | 'together' | 'school'>]: Option<NonNullable<Start[K]>>[] };
export type PickId = keyof typeof START_OPTIONS;
export const isPick = (id: QuestionId): id is PickId => id in START_OPTIONS;

export const SCHOOL_OPTIONS: Option<'well' | 'middling' | 'badly'>[] = [
  { value: 'well', label: 'Well' },
  { value: 'middling', label: 'So-so' },
  { value: 'badly', label: 'Badly' },
];

const START_IDS = [...Object.keys(START_OPTIONS), 'tenure', 'together', 'school'] as (keyof Start)[];
const isStart = (id: QuestionId): id is keyof Start => (START_IDS as string[]).includes(id);
/** A life can start without an answer to it. `health` and `parents` have "I’d rather not say" in place of "Skip". */
export const isOptional = (id: QuestionId): boolean => isStart(id) || id === 'health' || id === 'parents';

/*
 * Euros. The middle of each range is stored; the ends are stored as €0 (almost nothing) and €120,000 (over €80,000).
 */
export const SAVINGS_RANGES: Option<number>[] = [
  { value: 0, label: 'Almost nothing' },
  { value: 1000, label: 'Up to €2,000' },
  { value: 6000, label: '€2,000 to €10,000' },
  { value: 20000, label: '€10,000 to €30,000' },
  { value: 55000, label: '€30,000 to €80,000' },
  { value: 120000, label: 'Over €80,000' },
];

export type Household = 'alone' | 'partner' | 'partnerChildren' | 'children' | 'parents';
export const HOUSEHOLD_OPTIONS: Option<Exclude<Household, 'parents'>>[] = [
  { value: 'alone', label: 'On my own' },
  { value: 'partner', label: 'With a partner' },
  { value: 'partnerChildren', label: 'Partner and children' },
  { value: 'children', label: 'Children without a partner' },
];

/** "With my parents" is a home of its own kind, and says whom they live with too. */
export const HOME_OPTIONS: Option<Tenure>[] = [
  { value: 'rent', label: 'I rent' },
  { value: 'loan', label: 'I own it with a loan' },
  { value: 'own', label: 'I own it without a loan' },
  { value: 'parents', label: 'I live with my parents, in their home' },
];

/** Asked of tenants and of people paying a home loan. */
export const paysForHome = (home: Tenure | undefined): home is 'rent' | 'loan' => home === 'rent' || home === 'loan';

export type IllAnswer = 'yes' | 'no' | 'unsaid';
export const ILL_OPTIONS: Option<IllAnswer>[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'unsaid', label: 'I’d rather not say' },
];

export const TOPIC_WORDS: Record<Topic, string> = {
  otherPeople: 'Another person beside a couple',
  lowMood: 'Feeling low for a long time',
  bullying: 'A child who is bullied',
  drugs: 'A child who uses drugs',
  teenParent: 'A child who becomes a parent before 20',
};
export const TOPIC_OPTIONS: Option<Topic>[] = TOPICS.map((t) => ({ value: t, label: TOPIC_WORDS[t] }));

export const MATTER_NAMES: Record<Matter, string> = {
  money: 'Money',
  work: 'My work',
  time: 'Free time',
  home: 'A home of my own',
  health: 'Health',
  family: 'Family',
  friends: 'Friends',
  learning: 'Learning',
  safety: 'Feeling safe',
};
export const MATTER_OPTIONS: Option<Matter>[] = MATTERS.map((m) => ({ value: m, label: MATTER_NAMES[m] }));

/*
 * The draft says who someone lives with through `partner`, `children` and `home`:
 * an empty list means no children, a missing list means "children, ages not given yet".
 */
export function householdOf(d: Draft): Household | undefined {
  if (d.home === 'parents') return 'parents';
  if (d.partner === undefined) return undefined;
  const kids = d.children === undefined || d.children.length > 0;
  if (d.partner) return kids ? 'partnerChildren' : 'partner';
  return kids ? 'children' : 'alone';
}

/** An answer to one of the questions that may be skipped; without a value it is skipped. */
export function withStart<K extends keyof Start>(d: Draft, key: K, value: Start[K] | undefined): Draft {
  const skipped = (d.skipped ?? []).filter((q) => q !== key);
  const { [key]: _old, ...others } = d.start ?? {};
  return withParts(d, value === undefined ? others : { ...others, [key]: value }, value === undefined ? [...skipped, key] : skipped);
}
function withParts(d: Draft, start: Start, skipped: QuestionId[] = d.skipped ?? []): Draft {
  const { start: _start, skipped: _skipped, ...rest } = d;
  return { ...rest, ...(Object.keys(start).length > 0 ? { start } : {}), ...(skipped.length > 0 ? { skipped } : {}) };
}
/** These are open again, as if they had never been asked. */
function forget(d: Draft, ids: readonly (keyof Start)[]): Draft {
  const keep = (id: string) => !(ids as readonly string[]).includes(id);
  return withParts(d, Object.fromEntries(Object.entries(d.start ?? {}).filter(([id]) => keep(id))), d.skipped?.filter(keep));
}
const OF_THE_JOB = ['contract', 'tenure'] as const;
const OF_THE_PARTNER = ['partnerEducation', 'partnerContract', 'partnerIll', 'together', 'married', 'closeness'] as const;

/** Another kind of work. A contract and years in the job belong to a job. */
export function withWork(d: Draft, work: Work): Draft {
  const next: Draft = { ...(isJob(work) ? d : forget(d, OF_THE_JOB)), work };
  // The kind of work means something else for someone who studies and someone who looks for work.
  if (work !== d.work) delete next.lastWork;
  return next;
}

const withoutPartner = (d: Draft): Draft => {
  const { partnerAge: _age, partnerAgeUnknown: _unknown, askPartnerAge: _ask, ...rest } = forget(d, OF_THE_PARTNER);
  return rest;
};

export function withHousehold(d: Draft, h: Exclude<Household, 'parents'>): Draft {
  const partner = h === 'partner' || h === 'partnerChildren';
  let next: Draft = { ...(partner ? d : withoutPartner(d)), partner };
  if (partner && !d.partner) next.askPartnerAge = true;
  if (h === 'partnerChildren' || h === 'children') {
    if (!d.children?.length) delete next.children;
  } else next = { ...forget(next, ['school']), children: [] };
  return next;
}

/** A home with the amount paid for it. Living with parents says whom they live with too; moving out of there leaves that open again. */
export function withHome(d: Draft, home: Tenure, homePay?: number): Draft {
  const next: Draft = home === 'parents' ? { ...withoutPartner(forget(d, ['school'])), partner: false, children: [], home } : { ...d, home };
  if (home !== 'parents' && d.home === 'parents') {
    delete next.partner;
    delete next.children;
  }
  if (paysForHome(home)) next.homePay = homePay;
  else delete next.homePay;
  return next;
}

/** The children's ages with how school goes for each, null where that was not said or the child is not at school. */
export function withChildren(d: Draft, children: { age: number; school: SchoolLevel | null }[]): Draft {
  const { children: _old, ...rest } = d;
  const school = children.map((c) => (atSchool(c.age) ? c.school : null));
  const next = school.some((s) => s !== null) ? { ...rest, start: { ...rest.start, school } } : 'school' in (rest.start ?? {}) ? forget(rest, ['school']) : rest;
  // An empty list would mean "no children".
  return children.length > 0 ? { ...next, children: children.map((c) => c.age) } : next;
}

/** "Skip this chapter": everything in it that can be left out is, also what was answered before. */
export function withoutChapter(d: Draft, id: ChapterId): Draft {
  const optional = CHAPTERS.find((c) => c.id === id)!.questions.map((q) => q.id).filter(isOptional);
  const next = forget(d, optional.filter(isStart));
  for (const key of ['ill', 'parents'] as const) if (optional.includes(key === 'ill' ? 'health' : key)) delete next[key];
  return { ...next, left: [...(d.left ?? []).filter((c) => c !== id), id] };
}
/** The chapter is asked in full after all. */
export function withChapter(d: Draft, id: ChapterId): Draft {
  const { left = [], ...rest } = d;
  const others = left.filter((c) => c !== id);
  return others.length > 0 ? { ...rest, left: others } : rest;
}

/**
 * Another neighbourhood. The ranges for a rent or a loan payment differ from one to the next, so an amount given for the old one does
 * not carry over when its range is not there: the home is then asked again.
 */
export function withPlace(d: Draft, place: PlaceId, ranges: (place: PlaceId) => Option<number>[]): Draft {
  const next: Draft = { ...d, place };
  if (d.homePay === undefined || place === d.place) return next;
  const label = (p: PlaceId | undefined) => p && ranges(p).find((r) => r.value === d.homePay)?.label;
  if (label(place) === undefined || label(place) !== label(d.place)) {
    delete next.home;
    delete next.homePay;
  }
  return next;
}

/** Out of work or studying: what kind of work is behind it or ahead of it. */
export const hasKind = (work: Work | undefined): boolean => work === 'looking' || work === 'student';
export const isJob = (work: Work | undefined): boolean => (WORK_KINDS as readonly (Work | undefined)[]).includes(work);

/** Rule by law: school from 6; in the year of 19 it is over (life/engine/state.ts). */
export const atSchool = (age: number): boolean => age >= 6 && age <= 18;
export type SchoolLevel = 'well' | 'middling' | 'badly';

/** Something comes in for them and they are below the retirement age of a man, so it can be pay. Who they are is not asked. */
export const partnerMayWork = (d: Draft): boolean => !!d.partner && !!d.partnerPay && (d.partnerAge ?? d.age ?? 0) < 65;

/** Whether a question is about this person at all, as far as the answers so far can tell. */
function applies(d: Draft, id: QuestionId): boolean {
  const h = householdOf(d);
  switch (id) {
    case 'contract': case 'tenure': return isJob(d.work);
    case 'household': return h !== 'parents';
    case 'partnerAge': case 'partnerPay': case 'partnerEducation': case 'partnerIll': case 'together': case 'married': case 'closeness': return d.partner === true;
    case 'partnerContract': return partnerMayWork(d);
    case 'children': return h === 'partnerChildren' || h === 'children' || (h === 'parents' && !!d.children?.length);
    case 'school': return !!d.children?.some(atSchool);
    // A made-up person leaves nothing out.
    case 'leaveOut': return !d.surprised;
    default: return true;
  }
}

const saidAt = (d: Draft, id: QuestionId): boolean =>
  id === 'health' ? d.ill !== undefined : id === 'parents' ? d.parents !== undefined : isStart(id) && d.start?.[id] !== undefined;
/** One of the questions that may be skipped, with an answer. */
export const said = (d: Draft, id: QuestionId): boolean => isOptional(id) && applies(d, id) && saidAt(d, id);

const leftOut = (d: Draft, id: QuestionId): boolean => isOptional(id) && !!d.left?.includes(chapterOf(id)!.id) && !saidAt(d, id);

/** The questions this person gets, without those of a chapter they skipped. */
export const asked = (d: Draft): Question[] => QUESTIONS.filter(({ id }) => applies(d, id) && (!leftOut(d, id) || d.editing === id));

/** Every question about this person, skipped or not: what the summary tells. */
export const about = (d: Draft, c: Chapter): QuestionId[] => c.questions.map((q) => q.id).filter((id) => applies(d, id));

/** The screens this person gets: a page for each chapter, and the questions. */
export function steps(d: Draft): StepId[] {
  const ids = new Set<StepId>(asked(d).map((q) => q.id));
  return STEPS.filter((id) => ids.has(id) || CHAPTERS.some((c) => c.id === id));
}

/** How many questions a chapter has, at least and at most, as far as the answers so far can tell. */
export function questionCount(d: Draft, c: Chapter): { least: number; most: number } {
  const count = (all: boolean) => {
    const guess: Draft = { ...d, work: d.work ?? (all ? 'office' : 'retired') };
    if (d.home !== 'parents' && d.partner === undefined) Object.assign(guess, all ? { partner: true, children: [10] } : { partner: false, children: [] });
    else guess.children ??= [all ? 10 : 1];
    if (guess.partner) guess.partnerPay ??= all ? 1000 : 0;
    return about(guess, c).length;
  };
  return { least: count(false), most: count(true) };
}

export const validAge = (age: number | undefined): age is number =>
  age !== undefined && Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE;

export const validPartnerAge = (age: number | undefined): age is number =>
  age !== undefined && Number.isInteger(age) && age >= MIN_PARTNER_AGE && age <= MAX_PARTNER_AGE;

/** A parent's age for someone of this age. */
export const validParentAge = (parent: number, age: number) => Number.isInteger(parent) && parent >= age + MIN_PARENT_GAP && parent <= OLDEST_PARENT;

export const validChildAge = (k: number) => Number.isInteger(k) && k >= 0 && k <= MAX_CHILD_AGE;

/** The oldest a child of someone this age can be. */
export const oldestChildAt = (age: number) => Math.min(MAX_CHILD_AGE, age - MIN_PARENT_GAP);

/** Whole years in today's job, from 16 on. */
export const mostYearsInJob = (d: Draft): number => Math.max(0, (d.age ?? MAX_AGE) - 16);
/** Whole years together, while both were at least as old as the youngest parent here. */
export const mostYearsTogether = (d: Draft): number => Math.max(0, Math.min(d.age ?? MAX_AGE, d.partnerAge ?? MAX_PARTNER_AGE) - MIN_PARENT_GAP);
export const mostYears = (d: Draft, id: 'tenure' | 'together'): number => (id === 'tenure' ? mostYearsInJob(d) : mostYearsTogether(d));
export const validYears = (years: number, most: number): boolean => Number.isInteger(years) && years >= 0 && years <= most;

export function answered(d: Draft, id: QuestionId): boolean {
  if (leftOut(d, id)) return true;
  if (isStart(id)) {
    // An answer that no longer fits, after a change of age, is asked again. Whoever has seen the last question has skipped the others.
    if ((id === 'tenure' || id === 'together') && saidAt(d, id)) return validYears(d.start![id]!, mostYears(d, id));
    return saidAt(d, id) || !!d.skipped?.includes(id) || d.matters !== undefined;
  }
  switch (id) {
    case 'gender': return d.gender !== undefined;
    case 'age': return validAge(d.age);
    case 'work': return d.work !== undefined && (!hasKind(d.work) || d.lastWork !== undefined);
    case 'pay': return d.pay !== undefined;
    case 'household': return householdOf(d) !== undefined;
    case 'partnerAge':
      return validPartnerAge(d.partnerAge) || !!d.partnerAgeUnknown || (d.partnerAge === undefined && !d.askPartnerAge && !!d.matters?.length);
    case 'partnerPay': return d.partnerPay !== undefined;
    case 'children': {
      const k = d.children ?? [];
      return validAge(d.age) && k.length > 0 && k.length <= MAX_CHILDREN && k.every((c) => validChildAge(c) && c <= oldestChildAt(d.age!));
    }
    case 'place': return d.place !== undefined;
    case 'home': return d.home !== undefined;
    case 'savings': return d.savings !== undefined;
    // Like the parents below: "I'd rather not say" leaves no value behind.
    case 'health': return 'ill' in d || !!d.matters?.length;
    // "I'd rather not say" leaves no value behind; reaching the last question shows it was answered.
    case 'parents': {
      if (!d.parents) return 'parents' in d || !!d.matters?.length;
      const ages = PARENTS.flatMap((p) => (d.parents![p] === undefined ? [] : [d.parents![p]!]));
      // Someone who lives with their parents has at least one.
      if (d.home === 'parents' && ages.length === 0) return false;
      return ages.every((a) => a === 'unknown' || (validAge(d.age) && validParentAge(a, d.age)));
    }
    case 'matters': return !!d.matters?.length && d.matters.length <= MAX_MATTERS;
    // Ticks alone do not answer it: going on from it is what leads to the last question.
    case 'leaveOut': return d.matters !== undefined;
    default: return true;
  }
}

/** What was said beyond the first questions and still applies, for the Character. */
function startOf(d: Draft): Start {
  const start = Object.fromEntries(START_IDS.filter((id) => said(d, id)).map((id) => [id, d.start![id]])) as Start;
  if (start.school) {
    const school = d.children!.map((age, i) => (atSchool(age) ? (start.school![i] ?? null) : null));
    if (school.some((s) => s !== null)) start.school = school;
    else delete start.school;
  }
  return start;
}

/** The Character these answers make, or null while something is missing or no longer fits. */
export function toCharacter(d: Draft): Character | null {
  if (!asked(d).every((q) => answered(d, q.id))) return null;
  const start = startOf(d);
  return {
    gender: d.gender!,
    age: d.age!,
    work: d.work!,
    ...(hasKind(d.work) ? { lastWork: d.lastWork! } : {}),
    pay: d.pay!,
    partner: d.partner ?? false,
    ...(d.partner && d.partnerAge !== undefined ? { partnerAge: d.partnerAge } : {}),
    partnerPay: d.partner ? d.partnerPay! : 0,
    children: [...(d.children ?? [])],
    ...(d.parents === undefined ? {} : { parents: d.parents }),
    place: d.place!,
    home: d.home!,
    savings: d.savings!,
    ...(paysForHome(d.home) && d.homePay !== undefined ? { homePay: d.homePay } : {}),
    ...(d.ill === undefined ? {} : { ill: d.ill }),
    ...(Object.keys(start).length > 0 ? { start } : {}),
    ...(!d.surprised && d.leaveOut?.length ? { leaveOut: [...d.leaveOut] } : {}),
    matters: [...d.matters!],
  };
}
