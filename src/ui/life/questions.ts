/* The character questions: their order, their answers, which of them a person gets, and when the answers make a Character. */
import { MATTERS, MAX_MATTERS, WORKS, WORK_KINDS } from '../../life/types';
import { OLDEST_PARENT, PARTNER_AGES } from '../../life/engine/state';
import type { Character, Gender, Matter, PlaceId, Tenure, Work, WorkKind } from '../../life/types';

/**
 * The answers so far. `surprised`: the person came from "Surprise me" and is new to the reader. `partnerAgeUnknown`: "I don't
 * know" was the answer. `askPartnerAge`: a partner came into the household after the last question was seen.
 */
export type Draft = Partial<Character> & { surprised?: boolean; partnerAgeUnknown?: boolean; askPartnerAge?: boolean };

export type Question = { id: QuestionId; title: string };
export type QuestionId =
  | 'gender' | 'age' | 'work' | 'pay' | 'household' | 'partnerAge' | 'partnerPay' | 'children' | 'place' | 'home' | 'savings' | 'health' | 'parents' | 'matters';

export const QUESTIONS: readonly Question[] = [
  { id: 'gender', title: 'Who are you?' },
  { id: 'age', title: 'How old are you today?' },
  { id: 'work', title: 'What do you do?' },
  { id: 'pay', title: 'What comes in for you each month, after tax?' },
  { id: 'household', title: 'Who do you live with?' },
  { id: 'partnerAge', title: 'How old is your partner?' },
  { id: 'partnerPay', title: 'What comes in for your partner each month?' },
  { id: 'children', title: 'How old are your children?' },
  { id: 'place', title: 'Which neighbourhood do you live in?' },
  { id: 'home', title: 'What is your home?' },
  { id: 'savings', title: 'How much have you saved?' },
  { id: 'health', title: 'Do you have a long-lasting illness or health problem?' },
  { id: 'parents', title: 'Are your parents living?' },
  { id: 'matters', title: 'What matters most to you?' },
];

export type Option<T> = { value: T; label: string };

export const MIN_AGE = 18;
export const MAX_AGE = 90;
export const MAX_CHILDREN = 5;
export const MAX_CHILD_AGE = 25;
export const MIN_PARENT_GAP = 14;
export { OLDEST_PARENT };
export const [MIN_PARTNER_AGE, MAX_PARTNER_AGE] = PARTNER_AGES;

export const PARENTS = ['mother', 'father'] as const;
export type Parent = (typeof PARENTS)[number];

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
export const HOUSEHOLD_OPTIONS: Option<Household>[] = [
  { value: 'alone', label: 'On my own' },
  { value: 'partner', label: 'With a partner' },
  { value: 'partnerChildren', label: 'Partner and children' },
  { value: 'children', label: 'Children without a partner' },
  { value: 'parents', label: 'With my parents' },
];

/** "With my parents" is a home of its own kind, chosen with the household. */
export const HOME_OPTIONS: Option<Exclude<Tenure, 'parents'>>[] = [
  { value: 'rent', label: 'I rent' },
  { value: 'loan', label: 'I own it with a loan' },
  { value: 'own', label: 'I own it without a loan' },
];

/** Asked of tenants and of people paying a home loan. */
export const paysForHome = (home: Tenure | undefined): home is 'rent' | 'loan' => home === 'rent' || home === 'loan';

export type IllAnswer = 'yes' | 'no' | 'unsaid';
export const ILL_OPTIONS: Option<IllAnswer>[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'unsaid', label: 'I’d rather not say' },
];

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

export function withHousehold(d: Draft, h: Household): Draft {
  const next: Draft = { ...d, partner: h === 'partner' || h === 'partnerChildren' };
  if (!next.partner) {
    delete next.partnerAge;
    delete next.partnerAgeUnknown;
    delete next.askPartnerAge;
  } else if (!d.partner) next.askPartnerAge = true;
  if (h === 'partnerChildren' || h === 'children') {
    if (!d.children?.length) delete next.children;
  } else next.children = [];
  if (h === 'parents') {
    next.home = 'parents';
    delete next.homePay;
  } else if (d.home === 'parents') delete next.home;
  return next;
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

/** The questions this person gets, as far as the answers so far can tell. */
export function asked(d: Draft): Question[] {
  const h = householdOf(d);
  return QUESTIONS.filter(({ id }) => {
    if (id === 'partnerAge' || id === 'partnerPay') return d.partner === true;
    if (id === 'children') return h === 'partnerChildren' || h === 'children' || (h === 'parents' && !!d.children?.length);
    if (id === 'home') return h !== 'parents';
    return true;
  });
}

/** Out of work or studying: what kind of work is behind it or ahead of it. */
export const hasKind = (work: Work | undefined): boolean => work === 'looking' || work === 'student';

export const validAge = (age: number | undefined): age is number =>
  age !== undefined && Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE;

export const validPartnerAge = (age: number | undefined): age is number =>
  age !== undefined && Number.isInteger(age) && age >= MIN_PARTNER_AGE && age <= MAX_PARTNER_AGE;

/** A parent's age for someone of this age. */
export const validParentAge = (parent: number, age: number) => Number.isInteger(parent) && parent >= age + MIN_PARENT_GAP && parent <= OLDEST_PARENT;

export const validChildAge = (k: number) => Number.isInteger(k) && k >= 0 && k <= MAX_CHILD_AGE;

/** The oldest a child of someone this age can be. */
export const oldestChildAt = (age: number) => Math.min(MAX_CHILD_AGE, age - MIN_PARENT_GAP);

export function answered(d: Draft, id: QuestionId): boolean {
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
  }
}

/** The Character these answers make, or null while something is missing or no longer fits. */
export function toCharacter(d: Draft): Character | null {
  if (!asked(d).every((q) => answered(d, q.id))) return null;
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
    matters: [...d.matters!],
  };
}
