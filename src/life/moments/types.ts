/*
 * What can happen between the reader and the people close to them, as data: one entry for each moment, in couple.ts, child.ts and you.ts.
 * An entry says whom it is about, what a life remembers from then on, which numbers its rate comes from, what it says and which answers
 * the reader has. The engine (engine/memory.ts) reads these entries; tests/life/moments.test.ts checks them all.
 */
import type { Chance, Factor } from '../factors';
import type { LifeNumberId } from '../numbers';

/** What a reader can leave out of their life, asked once at the start. */
export const TOPICS = ['otherPeople', 'lowMood', 'bullying', 'drugs', 'teenParent'] as const;
export type Topic = (typeof TOPICS)[number];

export const MOMENT_IDS = [
  'argueMore', 'getOnAgain', 'talkOfBreak', 'someoneInterested', 'partnerMetSomeone', 'outsideEnds', 'wedding',
  'marksFall', 'marksRise', 'newFriends', 'firstLove', 'skipsSchool', 'backAtSchool', 'badCompany', 'leavesCompany', 'growsDistant', 'closeAgain',
  'bullied', 'bullyingEnds', 'usesDrugs', 'stopsDrugs', 'wantsToQuit', 'quitsSchool', 'staysAtSchool', 'whichSchool', 'teenParent',
  'feelLow', 'feelBetter',
] as const;
export type MomentId = (typeof MOMENT_IDS)[number];

/** `letBe` is an answer like the others: it is what most people do most of the time. */
export const ANSWER_IDS = ['letBe', 'talk', 'time', 'counsel', 'leave', 'lessons', 'limits', 'talkSchool', 'changeSchool', 'keepAway', 'see', 'marry', 'theory', 'trade', 'theirChoice', 'helpBaby'] as const;
export type AnswerId = (typeof ANSWER_IDS)[number];

/** The factors whose levels are answers: their shares say how often people do each, their odds what it changes. */
export type AnswerFactor = Extract<Factor, 'care' | `for${string}`>;

/** What a life remembers, by the name of its factor. `school` has three steps and is moved by one. */
export type Remembered = Extract<Factor, 'closeness' | 'outside' | 'mood' | 'school' | 'near' | 'company' | 'skips' | 'bullied' | 'drugs'>;

export type Answer = {
  id: AnswerId;
  /** On the button: "Talk it through". */
  title: string;
  /** What it is and takes, in one sentence; hours and money are added from `hours` and `cost`. */
  what: string;
  hours?: LifeNumberId;
  cost?: LifeNumberId;
  /** `cost` is paid once, or each month as long as it goes on. */
  paid?: 'once' | 'monthly';
};

export type Moment = {
  id: MomentId;
  about: 'you' | 'couple' | 'child';
  topic?: Topic;
  /** Ages of the child, both included. */
  ages?: readonly [number, number];
  /**
   * Where its rate comes from.
   * 'begins': the share of people in `level` and how fast they leave it (`ends`) give how often it begins, so that the share stays what it is.
   * 'ends': the same the other way. 'rate': a number of its own. 'follows': it comes from another moment, or at a fixed age.
   */
  how:
    | { kind: 'begins' | 'ends'; remembers: Remembered; level: string; ends: LifeNumberId; chance?: Chance }
    | { kind: 'rate'; rate: readonly LifeNumberId[]; chance?: Chance }
    | { kind: 'follows' };
  /**
   * One or two sentences. `{child}`: "Your child", or "Your child of 14" where there are several. `{partner}`: "your partner". `saying` fills them in.
   * At the start of a sentence a capital comes by itself. Nobody's pronoun is assumed.
   */
  says: string;
  /** What it says instead where it starts from this level: of two steps in the same direction. */
  saysFrom?: Partial<Record<string, string>>;
  /** Play stops here and the reader decides. Left out for an ordinary moment. */
  asks?: { question: string; answers: readonly Answer[]; /** Whose levels the answers are. */ factor?: AnswerFactor };
  /** A Romanian help line that fits (help.ts). */
  help?: HelpId;
};

export const HELP_IDS = ['child', 'violence', 'drugs', 'mood', 'emergency'] as const;
export type HelpId = (typeof HELP_IDS)[number];
