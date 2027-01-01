/*
 * "Why?" in words: how likely something was, for whom, and what each step made of it. The numbers are those of the engine; here they are
 * only rounded, in a way that leaves them fitting each other: usual, steps and the chance they lead to.
 */
import type { Odds } from '../../life/engine';
import { momentOf, type MomentId } from '../../life/moments';
import type { EventKind, LifeEvent, Ref, Why, WhyStep } from '../../life/types';

export type WhyAbout = {
  /** "losing a job", after "The chance of". */
  what: string;
  /** Whose chance it is: always that of a group. */
  like: string;
  /** Behind the usual rate, where the name of the chance does not say it. */
  per?: string;
  /** The answers told are those about the partner. */
  partner?: true;
  /** Someone dies. */
  death?: true;
};

const YOU = 'people like you';
const THEM = 'people like your partner';
const LOSE: WhyAbout = { what: 'losing a job', like: YOU, per: 'in a year' };
const FIND: WhyAbout = { what: 'finding work within a year', like: YOU };
const ILL: WhyAbout = { what: 'getting a long-lasting illness', like: YOU, per: 'in a year' };
const DIE = { what: 'dying', per: 'in a year', death: true } as const;
const SEPARATE: WhyAbout = { what: 'separating', like: 'couples like you', per: 'in a year' };
const of = (about: WhyAbout, like: string): WhyAbout => ({ ...about, like, partner: true });

const OF_EVENTS: Partial<Record<EventKind, WhyAbout>> = {
  jobLost: LOSE, partnerJobLost: of(LOSE, THEM),
  jobFound: FIND, firstJob: FIND, stillOut: FIND, partnerJobFound: of(FIND, THEM), partnerStillOut: of(FIND, THEM),
  ill: ILL, partnerIll: of(ILL, THEM),
  separated: SEPARATE,
  metPartner: { what: 'starting to live with a partner', like: YOU, per: 'in a year' },
  // Both are told of a couple that tries: a child is born, or none is this year.
  childBorn: { what: 'having a child within a year', like: 'couples like you' }, action: { what: 'having a child within a year', like: 'couples like you' },
  childStudies: { what: 'going on to study', like: 'children like yours' },
  parentNeedsHelp: { what: 'starting to need help every day', like: 'people like them', per: 'in a year' },
  partnerDied: { ...DIE, like: THEM, partner: true },
};
/** Of the moments: `MomentId` by `MomentId`, so that a new one cannot go without words. */
const OF_MOMENTS: Record<MomentId, string> = {
  argueMore: 'beginning to argue often', getOnAgain: 'getting on better again', talkOfBreak: 'beginning to talk about separating', someoneInterested: 'someone else showing interest',
  partnerMetSomeone: 'a partner meeting someone else', outsideEnds: 'it ending with someone else', wedding: 'speaking of getting married',
  marksFall: 'marks going down', marksRise: 'marks getting better', newFriends: 'making new friends', firstLove: 'being in love for the first time',
  skipsSchool: 'beginning to skip school', backAtSchool: 'going to school again', badCompany: 'getting into bad company', leavesCompany: 'leaving bad company',
  growsDistant: 'beginning to tell a parent less', closeAgain: 'talking with a parent again', bullied: 'beginning to be bullied', bullyingEnds: 'bullying coming to an end',
  usesDrugs: 'beginning to use drugs', stopsDrugs: 'using no drugs any more', wantsToQuit: 'wanting to leave school', quitsSchool: 'leaving school after wanting to',
  staysAtSchool: 'staying at school after wanting to leave', whichSchool: 'choosing a high school', teenParent: 'becoming a parent before 20',
  feelLow: 'beginning to feel low', feelBetter: 'feeling better again',
};
const LIKE = { you: YOU, couple: 'couples like you', child: 'children like yours' } as const;
const OF_ODDS: Record<Odds['id'], WhyAbout> = { loseJob: LOSE, findJob: FIND, ill: ILL, separate: SEPARATE, partnerLosesJob: of(LOSE, THEM) };

export const aboutOdds = (id: Odds['id']): WhyAbout => OF_ODDS[id];
export function aboutEvent({ kind, who = [], moment }: Pick<LifeEvent, 'kind' | 'who' | 'moment'>): WhyAbout {
  if (kind === 'moment' && moment) return { what: OF_MOMENTS[moment], like: LIKE[momentOf(moment).about], per: 'in a year' };
  const parent = who.length === 1 && (who[0] === 'mother' || who[0] === 'father') ? `people like your ${who[0]}` : undefined;
  if (kind === 'parentDied') return { ...DIE, like: parent ?? 'people like your parents' };
  const about = OF_EVENTS[kind] ?? { what: 'this', like: YOU };
  return kind === 'parentNeedsHelp' && parent ? { ...about, like: parent } : about;
}

/** How far a rounded number may stand from its own, and two of them from what the steps between them come to. */
const [OWN, APART] = [0.2, 0.15];
const SCALES = [100, 1000, 10_000, 100_000];
/** Shares of 100 as whole numbers "of 100", or of more people where that would show 0, or not what lies between the two. */
export function countsOf(...shares: number[]): { of: number; counts: number[] } {
  const at = (scale: number) => ({ of: scale, counts: shares.map((s) => Math.round((s * scale) / 100)) });
  const near = (a: number, b: number, most: number) => Math.abs(a / b - 1) <= most;
  const good = ({ of: scale, counts }: ReturnType<typeof at>) =>
    counts.every((c, i) => shares[i] <= 0 || (c >= 1 && (c < scale || shares[i] >= 100) && near(c * (100 / scale), shares[i], OWN))) &&
    counts.every((c, i) => i === 0 || shares[0] <= 0 || shares[i] <= 0 || near(c / counts[0], shares[i] / shares[0], APART));
  return SCALES.map(at).find(good) ?? at(SCALES[SCALES.length - 1]);
}
const many = (v: number) => v.toLocaleString('en-GB');
/** Below this share, in %, a chance is said as "1 in 200" or "3 in 1,000"; from `LARGE` on always "of 100". */
const [SMALL, LARGE] = [2, 10];
/** Whether "k in 1,000" stands close enough to a share: within a tenth of it. */
const ofThousand = (share: number) => Math.round(share * 10) >= 1 && Math.abs(Math.round(share * 10) / (share * 10) - 1) <= 0.1;
/**
 * Shares of 100 in words a reader can picture, without "about": "2 of 100", "a third", "1 in 200", "3 in 1,000", "1 in 590". Small ones
 * told together are told the same way, so that they can be compared.
 */
export function shareWords(...shares: number[]): string[] {
  const { of: scale, counts } = countsOf(...shares);
  const plain = (i: number) => (scale === 100 && counts[i] >= 32 && counts[i] <= 34 ? 'a third' : `${many(counts[i])} of ${many(scale)}`);
  if (shares.every((s) => s <= 0 || s >= SMALL)) return shares.map((_, i) => plain(i));
  const small = shares.filter((s) => s > 0 && s < LARGE);
  const thousands = small.every(ofThousand);
  const even = thousands && small.every((s) => 1000 % Math.round(s * 10) === 0);
  return shares.map((s) => {
    if (s <= 0 || s >= LARGE) return shareWords(s)[0];
    if (even) return `1 in ${many(1000 / Math.round(s * 10))}`;
    return thousands ? `${many(Math.round(s * 10))} in 1,000` : `1 in ${many(Number((100 / s).toPrecision(2)))}`;
  });
}

/** "2.4", "1.35", "0.67": as many digits as leave the product of the steps where it belongs. */
export const timesOf = (times: number): string => String(Number(times >= 10 ? times.toFixed(0) : times >= 2 ? times.toFixed(1) : times >= 0.1 ? times.toFixed(2) : times.toPrecision(2)));
const isPlain = (times: number) => timesOf(times) === '1';
/** Below this a step is "a little". */
const LITTLE = 0.05;
/** "More likely: 2.4 times" */
export const stepWords = (times: number): string =>
  `${Math.abs(times - 1) < LITTLE ? 'A little ' : ''}${times > 1 ? 'more' : 'less'} likely: ${timesOf(times)} times`.replace(/^./, (c) => c.toUpperCase());

export type WhyGroup = { from: WhyStep['from']; steps: WhyStep[] };
const ORDER = ['you', 'life', 'world', 'choice'] as const;
export type WhyTold = {
  /** Two sentences: the usual rate, and that of the group. */
  usual: string;
  own?: string;
  groups: WhyGroup[];
  /** What the steps too small to show come to, when that shows. */
  rest?: { times: number; refs: Ref[] };
  /** All steps in one, where there is more than one to see. */
  all?: string;
  /** The steps come to more than the most the game gives. */
  held?: string;
};

export function tellWhy({ usual, who, steps, chance }: Why, { like, per }: WhyAbout, when: string): WhyTold {
  // Not luck any more, but where the model stops.
  const [group, because] = who.split(', because ');
  if (because) return { usual: `${because.replace(/^./, (c) => c.toUpperCase())}.`, groups: [] };

  const [first, now] = shareWords(usual, chance);
  // "a third of people", but "2 of 100 people".
  const firstOf = first === 'a third' ? 'a third of' : first;
  // Two or more things at once: a named few are no group to count in, and what is named says when.
  const usualSaid = /^(a|an|\d+) /.test(group)
    ? `Usually about ${first}, for ${group}.`
    : `Usually about ${firstOf} ${group}${per ? ` ${per}` : ''}.`;

  const shown = steps.filter((s) => !isPlain(s.times));
  const small = steps.filter((s) => isPlain(s.times));
  const smallTimes = small.reduce((product, s) => product * s.times, 1);
  const rest = isPlain(smallTimes) ? undefined : { times: smallTimes, refs: small.flatMap((s) => s.refs) };
  const product = steps.reduce((all, s) => all * s.times, usual);
  const total = usual > 0 ? chance / usual : 1;
  return {
    usual: usualSaid,
    own: shown.length === 0 && !rest ? undefined : `For ${like} ${when}: ${now === first ? 'also ' : ''}about ${now}.`,
    groups: ORDER.map((from) => ({ from, steps: shown.filter((s) => s.from === from) })).filter((g) => g.steps.length > 0),
    ...(rest ? { rest } : {}),
    ...(shown.length + (rest ? 1 : 0) > 1 ? { all: isPlain(total) ? 'All together: the same as the usual chance.' : `All together: ${timesOf(total)} times the usual chance.` } : {}),
    ...(product > chance * 1.005 ? { held: `The game counts no such chance as sure, so it stops at ${now}.` } : {}),
  };
}

/** A list of steps longer than this shows only the largest ones until asked. */
export const SHOWN = 5;
/** The steps that change the chance most, up or down. */
export const largestOf = <T extends { times: number }>(steps: readonly T[], most = SHOWN): Set<T> =>
  new Set([...steps].sort((a, b) => Math.abs(Math.log(b.times)) - Math.abs(Math.log(a.times))).slice(0, most));

/** A bar this many times up, or down, fills its side. What is twice as likely and what is half as likely are equally long. */
const FULL = 4;
/** How much of its side the bar of a step fills, in %, with room for the largest one on show. */
export const barOf = (times: number, all: readonly number[]): number =>
  (100 * Math.abs(Math.log(times))) / Math.max(Math.log(FULL), ...all.map((t) => Math.abs(Math.log(t))));
