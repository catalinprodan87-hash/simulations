/*
 * What makes one person's odds differ from another's of the same age and gender. This table is the contract between the questions,
 * the research (life.json) and the engine (odds.ts): which answers or circumstances there are, and which chance each of them moves.
 *
 * The first level of a factor is the one the others are compared with (1 time). For every other level there are
 *   share.<factor>.<level>[.<group>]   how many people are in it, in %, for each group named by `given`
 *                                      education also ends in .working: the share among people of that age with work
 *   odds.<chance>.<factor>.<level>     how many times as likely it then is, with the other factors of that chance already counted;
 *                                      ending in .woman and .man for the pairs of `BY_GENDER`, and a second one in .80plus for
 *                                      those of `BY_AGE`
 */
export const EDUCATIONS = ['high', 'middle', 'low'] as const;
export type Education = (typeof EDUCATIONS)[number];

const AGES = ['.under35', '.35to54', '.55plus'] as const;
const SCHOOLING = ['.high', '.middle', '.low'] as const;
const GENDERS = ['.woman', '.man'] as const;
const each = <const A extends string, const B extends string>(a: readonly A[], b: readonly B[]) => a.flatMap((x) => b.map((y) => `${x}${y}` as `${A}${B}`));

export const GROUPS = {
  none: [''],
  age: AGES,
  education: SCHOOLING,
  genderEducation: each(GENDERS, SCHOOLING),
  ageEducation: each(AGES, SCHOOLING),
  ageGenderEducation: each(AGES, each(GENDERS, SCHOOLING)),
} as const;
export type Given = keyof typeof GROUPS;
const bandOf = (age: number) => (age < 35 ? 0 : age < 55 ? 1 : 2);
export const ageGroup = (age: number) => AGES[bandOf(age)];

/** The groups of `given` that someone belongs to: what the ids of a share end in. For another gender those of women and men, of which the average counts. */
export function groupsAt(given: Given, { age, gender, education }: { age: number; gender: 'woman' | 'man' | 'other'; education: Education }): string[] {
  const sexes = gender === 'other' ? GENDERS : [`.${gender}`];
  switch (given) {
    case 'none': return [''];
    case 'age': return [ageGroup(age)];
    case 'education': return [`.${education}`];
    case 'genderEducation': return sexes.map((g) => `${g}.${education}`);
    case 'ageEducation': return [`${ageGroup(age)}.${education}`];
    case 'ageGenderEducation': return sexes.map((g) => `${ageGroup(age)}${g}.${education}`);
  }
}

const factor = <const L extends readonly string[], const G extends Given>(levels: L, given: G, what: string, names: { [K in L[number]]: string }) => ({ levels, given, what, names });

/** `names`: how a level is told in a sentence about a group ("people with a university degree"). */
export const FACTORS = {
  // Answers
  education: factor(EDUCATIONS, 'age', 'Education', { high: 'a university degree', middle: 'high school or a trade', low: 'ten classes or fewer at school' }),
  contract: factor(['permanent', 'temporary', 'self'], 'education', 'Contract', { permanent: 'a permanent contract', temporary: 'a temporary contract', self: 'work for themselves or without a contract' }),
  smoking: factor(['never', 'stopped', 'daily'], 'ageGenderEducation', 'Smoking', { never: 'never smoked', stopped: 'smoked before, or only now and then', daily: 'smoke every day' }),
  alcohol: factor(['little', 'heavy'], 'genderEducation', 'Alcohol', { little: 'drink little or nothing', heavy: 'drink a lot at least once a week' }),
  sport: factor(['little', 'often'], 'ageEducation', 'Exercise', { little: 'exercise little', often: 'exercise every week' }),
  sleep: factor(['enough', 'short'], 'education', 'Sleep', { enough: 'sleep six hours or more', short: 'sleep less than six hours' }),
  mood: factor(['well', 'low'], 'ageEducation', 'Mood', { well: 'mostly feel well', low: 'rarely felt happy lately' }),
  lonely: factor(['no', 'yes'], 'education', 'Loneliness', { no: 'are seldom lonely', yes: 'are often lonely' }),
  childhood: factor(['fine', 'hard'], 'education', 'Childhood', { fine: 'had enough as a child', hard: 'grew up with too little money' }),
  married: factor(['yes', 'no'], 'age', 'Married', { yes: 'are married', no: 'live together unmarried' }),
  closeness: factor(['close', 'tense', 'break'], 'none', 'The two of you', { close: 'get on well', tense: 'often argue', break: 'talk about separating' }),
  school: factor(['well', 'middling', 'badly'], 'education', 'School', { well: 'do well at school', middling: 'do so-so at school', badly: 'do badly at school' }),
  // Circumstances the life itself knows once it runs; the first two are also asked
  tenure: factor(['5plus', '1to4', 'under1'], 'age', 'Years in the job', { '5plus': 'five years or more in the job', '1to4': 'one to four years in the job', under1: 'less than a year in the job' }),
  together: factor(['15plus', '5to14', 'under5'], 'age', 'Years together', { '15plus': 'fifteen years or more together', '5to14': 'five to fourteen years together', under5: 'less than five years together' }),
  debts: factor(['no', 'yes'], 'education', 'Debts', { no: 'no debts they struggle with', yes: 'debts they struggle with' }),
  jobless: factor(['no', 'yes'], 'education', 'Work of the couple', { no: 'neither of the two is out of work', yes: 'one of the two is out of work' }),
  // What a life remembers from release 6 on (engine/memory.ts). Of a couple:
  outside: factor(['no', 'yes'], 'none', 'Someone else', { no: 'nobody else', yes: 'one of the two sees someone else' }),
  baby: factor(['no', 'yes'], 'age', 'A small child', { no: 'no child under three at home', yes: 'a child under three at home' }),
  // of the reader:
  out: factor(['no', 'yes'], 'age', 'Out of work', { no: 'are not looking for work', yes: 'are out of work and look for it' }),
  parted: factor(['no', 'yes'], 'age', 'A loss', { no: 'lost no partner lately', yes: 'separated or lost their partner in the last two years' }),
  sick: factor(['no', 'yes'], 'age', 'Illness', { no: 'no long-lasting illness', yes: 'a long-lasting illness' }),
  spare: factor(['enough', 'little'], 'education', 'Money to spend', { enough: 'money for more than the basics', little: 'hardly any money for more than the basics' }),
  // of a child at school, besides `school`:
  home: factor(['calm', 'tense', 'parted'], 'none', 'At home', { calm: 'parents who get on', tense: 'parents who often argue', parted: 'parents who live apart' }),
  near: factor(['close', 'distant'], 'none', 'You and your child', { close: 'talk easily with a parent', distant: 'find it hard to talk with a parent' }),
  company: factor(['good', 'bad'], 'none', 'Friends', { good: 'friends who keep out of trouble', bad: 'friends who get into trouble' }),
  skips: factor(['no', 'yes'], 'none', 'Skipping school', { no: 'seldom skip school', yes: 'often skip school' }),
  bullied: factor(['no', 'yes'], 'none', 'Bullying', { no: 'are not bullied', yes: 'are bullied at school' }),
  drugs: factor(['no', 'yes'], 'none', 'Drugs', { no: 'use no drugs', yes: 'used drugs in the last year' }),
  track: factor(['theory', 'trade'], 'none', 'High school', { theory: 'a high school that leads to university', trade: 'a technical or trade school' }),
  // What the reader did about it, one of the answers of a moment (moments.ts). The shares say how often people do each of them.
  care: factor(['letBe', 'talk', 'time', 'counsel'], 'none', 'When a couple argues, what they did', { letBe: 'let it be', talk: 'talk it through', time: 'make time for each other', counsel: 'go to a counsellor together' }),
  forMarks: factor(['letBe', 'time', 'lessons', 'talkSchool'], 'none', 'When marks fell, what the parents did', { letBe: 'let it be', time: 'help with school themselves', lessons: 'pay for private lessons', talkSchool: 'talk to the teachers' }),
  forSkips: factor(['letBe', 'time', 'limits', 'talkSchool'], 'none', 'When a child skipped school, what the parents did', { letBe: 'let it be', time: 'spend more time with their child', limits: 'set limits', talkSchool: 'work with the school' }),
  forCompany: factor(['letBe', 'time', 'limits', 'changeSchool'], 'none', 'When a child was in bad company, what the parents did', { letBe: 'let it be', time: 'spend more time with their child', limits: 'set limits', changeSchool: 'change the school' }),
  forBullied: factor(['letBe', 'time', 'talkSchool', 'changeSchool'], 'none', 'When a child was bullied, what the parents did', { letBe: 'let it be', time: 'spend more time with their child', talkSchool: 'work with the school', changeSchool: 'change the school' }),
  forDrugs: factor(['letBe', 'time', 'limits', 'counsel'], 'none', 'When a child used drugs, what the parents did', { letBe: 'let it be', time: 'spend more time with their child', limits: 'set limits', counsel: 'go to a counsellor' }),
  forQuit: factor(['letBe', 'time', 'talkSchool', 'changeSchool'], 'none', 'When a child wanted to leave school, what the parents did', { letBe: 'leave it to their child', time: 'spend more time with their child', talkSchool: 'work with the school', changeSchool: 'change the school' }),
} as const;
export type Factor = keyof typeof FACTORS;
export type LevelOf<F extends Factor> = (typeof FACTORS)[F]['levels'][number];
type Other<F extends Factor> = (typeof FACTORS)[F]['levels'] extends readonly [string, ...infer R extends string[]] ? R[number] : never;

/**
 * Which factors move which chance. `study`: a child of 19 goes on to study; its education is that of the parents. `among`: whom the
 * published rate is about where that is not everybody of an age. Only people with work can lose a job, and from 55 on they have a degree
 * far more often than the others.
 */
export const CHANCES = {
  loseJob: { factors: ['education', 'contract', 'tenure'], what: 'losing the job', among: 'working' },
  findJob: { factors: ['education'], what: 'finding work' },
  ill: { factors: ['education', 'smoking', 'alcohol', 'sport', 'sleep', 'mood', 'childhood', 'debts'], what: 'a new long-lasting illness' },
  die: { factors: ['education', 'smoking', 'alcohol', 'sport', 'lonely'], what: 'dying' },
  separate: { factors: ['education', 'married', 'together', 'closeness', 'jobless', 'debts', 'outside'], what: 'separating' },
  study: { factors: ['education', 'school', 'track'], what: 'going on to study' },
  // What moves a life's memory (moments.ts). `education` of a child's chances is that of the parents.
  argue: { factors: ['jobless', 'debts', 'mood', 'baby'], what: 'a couple beginning to argue often' },
  mend: { factors: ['care'], what: 'a couple getting on better again' },
  wantBreak: { factors: ['care', 'outside'], what: 'a couple that argues beginning to talk about separating' },
  partnerMeets: { factors: ['closeness'], what: 'the partner meeting someone else' },
  low: { factors: ['education', 'out', 'parted', 'sick', 'lonely', 'debts', 'spare', 'closeness', 'outside'], what: 'beginning to feel low' },
  marksDown: { factors: ['education', 'home', 'near', 'company', 'skips', 'bullied'], what: 'marks going down' },
  marksUp: { factors: ['forMarks'], what: 'marks getting better' },
  skip: { factors: ['education', 'school', 'home', 'company', 'bullied'], what: 'beginning to skip school' },
  badCompany: { factors: ['school', 'home', 'near'], what: 'getting into bad company' },
  bully: { factors: ['education', 'near'], what: 'beginning to be bullied' },
  drug: { factors: ['home', 'near', 'company', 'skips'], what: 'beginning to use drugs' },
  quit: { factors: ['education', 'school', 'skips'], what: 'wanting to leave school' },
  teenParent: { factors: ['education', 'school'], what: 'becoming a parent before 20' },
  stopSkip: { factors: ['forSkips'], what: 'going to school again' },
  leaveCompany: { factors: ['forCompany'], what: 'leaving bad company' },
  stopBullied: { factors: ['forBullied'], what: 'bullying coming to an end' },
  stopDrugs: { factors: ['forDrugs'], what: 'using no drugs any more' },
  quits: { factors: ['education', 'forQuit'], what: 'leaving school after wanting to' },
} as const satisfies Record<string, { factors: readonly Factor[]; what: string; among?: 'working' }>;
export type Chance = keyof typeof CHANCES;

/** The factors whose risk differs so much between women and men that each has a number of their own. For another gender the average of the two counts. */
export const BY_GENDER = { die: ['education'] } as const satisfies { [C in Chance]?: readonly (typeof CHANCES)[C]['factors'][number][] };
export const ODDS_GENDERS = ['.woman', '.man'] as const;
/** The factors whose risk is another one in old age, from `OLD` on: smokers who live that long die nearly as late as the others. */
export const BY_AGE = { die: ['smoking'] } as const satisfies { [C in Chance]?: readonly (typeof CHANCES)[C]['factors'][number][] };
export const OLD = 80;
export const ODDS_AGES = ['', '.80plus'] as const;
type Listed<T, C extends Chance, F> = C extends keyof T ? (T[C] extends readonly (infer G)[] ? (F extends G ? true : false) : false) : false;
type End<C extends Chance, F> = Listed<typeof BY_GENDER, C, F> extends true ? (typeof ODDS_GENDERS)[number] : Listed<typeof BY_AGE, C, F> extends true ? (typeof ODDS_AGES)[number] : '';
const isIn = (of: { [C in Chance]?: readonly Factor[] }, c: Chance, f: Factor) => of[c]?.includes(f) ?? false;
/** What the ids of a factor of a chance end in. */
export const oddsEnds = (c: Chance, f: Factor): readonly string[] => (isIn(BY_GENDER, c, f) ? ODDS_GENDERS : isIn(BY_AGE, c, f) ? ODDS_AGES : ['']);

/** What the ids of the education of people with work end in. */
export const WORKING = '.working';
export type ShareId = { [F in Factor]: `share.${F}.${Other<F>}${(typeof GROUPS)[(typeof FACTORS)[F]['given']][number]}` }[Factor] | `share.education.${Other<'education'>}${(typeof GROUPS)['age'][number]}${typeof WORKING}`;
export type OddsId = { [C in Chance]: { [F in (typeof CHANCES)[C]['factors'][number]]: `odds.${C}.${F}.${Other<F>}${End<C, F>}` }[(typeof CHANCES)[C]['factors'][number]] }[Chance];

export const shareId = (f: Factor, level: string, group = '') => `share.${f}.${level}${group}` as ShareId;
export const oddsId = (c: Chance, f: Factor, level: string, end = '') => `odds.${c}.${f}.${level}${end}` as OddsId;

const GROUP_WORDS: Record<string, string> = {
  '': 'all adults it is about', '.under35': 'people under 35', '.35to54': 'people of 35 to 54', '.55plus': 'people of 55 and over',
  '.high': 'people with a university degree', '.middle': 'people with high school or a trade', '.low': 'people with ten classes or fewer',
};
const AGE_WORDS: Record<string, string> = { '.under35': 'under 35', '.35to54': 'at 35 to 54', '.55plus': 'from 55' };
/** "women, people with a university degree, under 35" */
function groupWords(g: string): string {
  const age = AGES.find((a) => g.startsWith(a) && g !== a);
  const rest = age ? g.slice(age.length) : g;
  const who = rest.startsWith('.woman') ? `women, ${GROUP_WORDS[rest.slice(6)]}` : rest.startsWith('.man') ? `men, ${GROUP_WORDS[rest.slice(4)]}` : GROUP_WORDS[rest];
  return age ? `${who}, ${AGE_WORDS[age]}` : who;
}

type Spec = { unit: string; spread: 'average'; what: string };
const others = (f: Factor) => FACTORS[f].levels.slice(1) as readonly string[];
const nameOf = (f: Factor, level: string) => (FACTORS[f].names as Record<string, string>)[level];

export const SHARE_NUMBERS = Object.fromEntries([
  ...(Object.keys(FACTORS) as Factor[]).flatMap((f) => others(f).flatMap((l) => GROUPS[FACTORS[f].given].map((g) => [shareId(f, l, g), { unit: '%', spread: 'average', what: `${FACTORS[f].what}, “${nameOf(f, l)}”: share of ${groupWords(g)}` }]))),
  ...others('education').flatMap((l) => GROUPS.age.map((g) => [shareId('education', l, `${g}${WORKING}`), { unit: '%', spread: 'average', what: `${FACTORS.education.what}, “${nameOf('education', l)}”: share of ${groupWords(g)} with work` }])),
]) as Record<ShareId, Spec>;

export const ODDS_NUMBERS = Object.fromEntries(
  (Object.keys(CHANCES) as Chance[]).flatMap((c) => CHANCES[c].factors.flatMap((f) => others(f).flatMap((l) => oddsEnds(c, f).map((end) => [oddsId(c, f, l, end), { unit: 'times', spread: 'average', what: `Chance of ${CHANCES[c].what} with “${nameOf(f, l)}”, compared with “${nameOf(f, FACTORS[f].levels[0])}”${end === '.woman' ? ': women' : end === '.man' ? ': men' : end === '.80plus' ? ', from 80 years' : oddsEnds(c, f).includes('.80plus') ? ', up to 79 years' : ''}` }])))),
) as Record<OddsId, Spec>;

/** What the question offers: a couple that talks about separating is asked about in the life itself. */
export const TOLD_CLOSENESS = ['close', 'tense'] as const;

/**
 * What the reader said about themselves beyond the first questions. Everything may be left out: the average of people like them then
 * counts, worked out from what they did say.
 */
export type Start = {
  education?: Education;
  contract?: LevelOf<'contract'>;
  /** Whole years in today's job. */
  tenure?: number;
  /** Owed besides a home loan, in euros. */
  debts?: number;
  smoking?: LevelOf<'smoking'>;
  alcohol?: LevelOf<'alcohol'>;
  sport?: LevelOf<'sport'>;
  sleep?: LevelOf<'sleep'>;
  mood?: LevelOf<'mood'>;
  lonely?: LevelOf<'lonely'>;
  childhood?: LevelOf<'childhood'>;
  /** Family or friends who could help with money in a bad year. */
  help?: boolean;
  /** Today's partner. */
  partnerEducation?: Education;
  partnerContract?: LevelOf<'contract'>;
  partnerIll?: boolean;
  /** Whole years living together. */
  together?: number;
  married?: LevelOf<'married'>;
  closeness?: (typeof TOLD_CLOSENESS)[number];
  /** One for each of `Character.children`, in the same order; null where it was skipped or the child is not at school. */
  school?: (LevelOf<'school'> | null)[];
};
export const START_LEVELS = { education: EDUCATIONS, contract: FACTORS.contract.levels, smoking: FACTORS.smoking.levels, alcohol: FACTORS.alcohol.levels, sport: FACTORS.sport.levels, sleep: FACTORS.sleep.levels, mood: FACTORS.mood.levels, lonely: FACTORS.lonely.levels, childhood: FACTORS.childhood.levels, married: FACTORS.married.levels, closeness: TOLD_CLOSENESS, school: FACTORS.school.levels } as const;
