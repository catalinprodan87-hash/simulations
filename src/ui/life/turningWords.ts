/*
 * A turning point in words: what is asked, what each answer takes, and what is known of what it changes. No answer is called better than
 * another: where studies found little or nothing, it says so, and every number in a sentence is the one the model uses.
 */
import { actionCosts, cardNotes } from '../../life/actions';
import { CHANCES, FACTORS, oddsId, shareId, type Chance } from '../../life/factors';
import { momentOf, saying, type Answer, type AnswerId, type Answers, type AskKey, type MomentId } from '../../life/moments';
import type { LifeNumberId } from '../../life/numbers';
import { shortCosts } from '../../life/shortCosts';
import type { Ask, LifeContext, LifeEvent, LifeView, Names, PersonId, Ref, YearRecord } from '../../life/types';
import { eur, numbers, plain } from '../../life/words';
import { namesOf } from '../../life/peopleWords';
import { splitSentences } from '../narration';
import { helpLines } from './HelpLine';
import { and } from './lifeWords';
import { timesOf } from './whyWords';

/* ---------------------------------------------------------------- what it is about */

/** After "You have not decided about": every moment that asks. */
const ABOUT: Partial<Record<MomentId, string>> = {
  argueMore: 'how you and {partner} get on', talkOfBreak: 'the talk of separating', someoneInterested: 'someone else’s interest in you', partnerMetSomeone: '{partner} and someone else', wedding: 'getting married',
  marksFall: 'the marks of {child}', skipsSchool: 'the classes that {child} skips', badCompany: 'the friends of {child}', bullied: 'the bullying of {child}', usesDrugs: '{child} and drugs',
  whichSchool: 'the high school for {child}', wantsToQuit: 'the wish of {child} to leave school', teenParent: 'the baby of {child}',
};
type About = Pick<Ask, 'moment' | 'who'>;
/** "The marks of your child of 14": `people` are those of the year in which it is asked. */
export const askTitle = ({ moment, who }: About, people: LifeView['people']): string => saying(ABOUT[moment]!, people, who);
/** The same inside a sentence. */
export const askName = (ask: About, people: LifeView['people']): string => askTitle(ask, people).replace(/^./, (c) => c.toLowerCase());

const answersOf = ({ moment }: About): readonly Answer[] => momentOf(moment).asks!.answers;
/** What was answered, where the year really asked it and it was possible. */
export function answerIn(ask: Ask, answers: Answers | undefined): Answer | undefined {
  const id = answers?.[ask.key];
  return id === undefined || ask.not?.[id] !== undefined ? undefined : answersOf(ask).find((a) => a.id === id);
}

/** A decision, told where the year or the life is told. */
export type Decided = { key: AskKey; about: string; title: string };
export const decidedIn = ({ asks = [], view }: YearRecord, answers: Answers | undefined): Decided[] =>
  asks.flatMap((ask) => {
    const answer = answerIn(ask, answers);
    return answer ? [{ key: ask.key, about: askName(ask, view.people), title: answer.title }] : [];
  });
export const decidedWords = ({ about, title }: Pick<Decided, 'about' | 'title'>): string => `about ${about}: “${title}”`;
/** All answers kept for a year, also those to a question that has not come again. */
export const keptAnswers = (answers: Answers | undefined, { people }: Pick<LifeView, 'people'>): string[] =>
  Object.entries(answers ?? {}).flatMap(([key, id]) => {
    const [moment, who] = key.split('/') as [MomentId, PersonId | undefined];
    const title = answersOf({ moment }).find((a) => a.id === id)?.title;
    return title ? [decidedWords({ about: askName({ moment, who }, people), title })] : [];
  });

/* ---------------------------------------------------------------- without an answer */

const COUPLES = 'Without an answer, the game goes by the average of what couples do.';
const PARENTS = 'Without an answer, the game goes by the average of what parents do.';
const WITHOUT: Partial<Record<MomentId, string>> = {
  argueMore: COUPLES, talkOfBreak: COUPLES, partnerMetSomeone: COUPLES,
  someoneInterested: 'Without an answer, nothing comes of it.',
  wedding: 'Without an answer, you marry.',
  whichSchool: 'Without an answer, your child chooses.',
  teenParent: 'Without an answer, the young parents and the other family look after the baby.',
};
export const withoutAnswer = (moment: MomentId): string => WITHOUT[moment] ?? PARENTS;

/** The questions of a year without an answer. */
export const openAsks = ({ asks = [] }: Pick<YearRecord, 'asks'>, answers: Answers | undefined): Ask[] => asks.filter((a) => !answerIn(a, answers));
/** Beside "Next year": what is still open. A wedding is the one thing that then happens by itself, so that is said as well. */
export function stillOpen(record: YearRecord, answers: Answers | undefined): string {
  const open = openAsks(record, answers);
  if (open.length === 0) return '';
  return `You have not decided about ${and(open.map((a) => askName(a, record.view.people)))}.${open.some((a) => a.moment === 'wedding') ? ` ${WITHOUT.wedding}` : ''}`;
}
/** The same for read aloud and a screen reader, whatever has been answered: words that change would be read again from the start. */
export const toDecide = ({ asks = [], view }: YearRecord): string[] => (asks.length === 0 ? [] : [`To decide this year: ${and(asks.map((a) => askName(a, view.people)))}.`]);

/* ---------------------------------------------------------------- what an answer takes */

export type Said = { text: string; refs: Ref[] };
const hoursWords = (v: number) => (v < 0.95 ? `about ${Math.max(5, Math.round((v * 60) / 5) * 5)} minutes a week` : `about ${plain(v)} ${plain(v) === '1' ? 'hour' : 'hours'} a week`);

/** Reads on after "Takes:". */
export function takes(answer: Answer, view: LifeView, ctx: LifeContext): Said {
  const n = (id: LifeNumberId) => ctx.numbers[id]?.mid ?? 0;
  if (answer.id === 'leave') return { text: shortCosts('separate', view, ctx), refs: actionCosts('separate', view, ctx).refs };
  if (answer.id === 'marry') return { text: shortCosts('marry', view, ctx), refs: actionCosts('marry', view, ctx).refs };
  if (answer.id === 'helpBaby') return { text: 'hours and money as with a small child of your own, while both live with you', refs: numbers('cost.adult', 'cost.child0to5', 'child.hoursWoman', 'child.hoursMan') };
  const { hours, cost, paid } = answer;
  const parts = [
    hours && `${hoursWords(n(hours))} for a year`,
    cost && (paid === 'monthly' ? `about ${eur(n(cost))} a month for a year` : `about ${eur(n(cost))}, paid once`),
  ].filter(Boolean) as string[];
  return { text: parts.length > 0 ? and(parts) : 'no hours or money in the game', refs: numbers(...([hours, cost].filter(Boolean) as LifeNumberId[])) };
}

/* ---------------------------------------------------------------- what is known of what it changes */

/** What the studies behind an answer come to. The test holds it against the numbers: 'none' is 1 time, 'little' at most about a tenth. */
export type Finds = 'none' | 'little' | 'some';
type Known = { finds: Finds; text: string };
const NOT_STUDIED = 'No study was found of what more time together changes here.';
const OF_COUPLES: Partial<Record<AnswerId, Known>> = {
  talk: { finds: 'none', text: 'No study was found that shows whether this changes how a couple gets on.' },
  time: { finds: 'little', text: 'Courses for couples had a small effect on how they get on; no study was found of more time together alone.' },
  counsel: { finds: 'some', text: 'In trials, couples with counselling got on better somewhat more often; whether more of them stay together is less clear.' },
};
/** By moment, for every answer that is a level of its factor, but for the first: that one is what the others are compared with. */
export const FOUND: Partial<Record<MomentId, Partial<Record<AnswerId, Known>>>> = {
  argueMore: OF_COUPLES, talkOfBreak: OF_COUPLES,
  partnerMetSomeone: { ...OF_COUPLES, counsel: { finds: 'some', text: 'In trials, couples with counselling got on better somewhat more often; the game counts no effect on whether the other relationship ends.' } },
  marksFall: {
    time: { finds: 'none', text: 'Studies found no clear effect of parents’ help with school work on marks.' },
    lessons: { finds: 'little', text: 'Trials found a small effect, most of it for younger pupils with several lessons a week.' },
    talkSchool: { finds: 'little', text: 'In one trial older pupils failed fewer courses when their parents heard every week how school went, and younger ones did not.' },
  },
  skipsSchool: {
    time: { finds: 'none', text: NOT_STUDIED },
    limits: { finds: 'little', text: 'No study was found of limits that parents set alone; programmes in which they were one part raised attendance.' },
    talkSchool: { finds: 'some', text: 'In trials pupils were absent somewhat less when the school and their parents were in touch.' },
  },
  badCompany: {
    time: { finds: 'little', text: 'No study was found of more time together alone; of two readings of one family programme, one found an effect and one found none.' },
    limits: { finds: 'none', text: 'Studies point both ways: in one, teenagers whose parents forbade friends saw more of such friends later.' },
    changeSchool: { finds: 'none', text: 'Studies point both ways, and the old friends still live in the city.' },
  },
  bullied: {
    time: { finds: 'none', text: 'No study was found in which more time with a parent ended bullying at school.' },
    talkSchool: { finds: 'little', text: 'Programmes for a whole school helped a little; talks about one case helped for some weeks and made no difference after a year.' },
    changeSchool: { finds: 'little', text: 'In one large study younger pupils were bullied less after a change of school; for older ones there was little or no difference.' },
  },
  usesDrugs: {
    time: { finds: 'none', text: 'Studies found no clear effect: teenagers closer to a parent had stopped no more often.' },
    limits: { finds: 'little', text: 'With more control at home teenagers had stopped hardly more often after a year, and more often after six.' },
    counsel: { finds: 'some', text: 'Trials differ: in one, more teenagers had stopped after a few talks; in another there was no difference.' },
  },
  wantsToQuit: {
    time: { finds: 'none', text: NOT_STUDIED },
    talkSchool: { finds: 'some', text: 'In one trial fewer pupils left after the head of the school had talked with their parents about what comes next.' },
    changeSchool: { finds: 'little', text: 'In one study more pupils left after a change of school during the year; in others there was no clear difference.' },
  },
};

/** What becomes of it in a year, over everybody: said of the answer that the others are compared with. */
const BY_ITSELF: Partial<Record<MomentId, { id: LifeNumberId; text: (of100: string) => string }>> = {
  argueMore: { id: 'ends.tense', text: (n) => `Of 100 couples who often argue, about ${n} get on better a year later, counting all of them, whatever they did.` },
  talkOfBreak: { id: 'ends.break', text: (n) => `Of 100 couples who talk about separating, about ${n} no longer do a year later, counting all of them, whatever they did.` },
  partnerMetSomeone: { id: 'ends.outside', text: (n) => `Of 100 relationships like this beside a couple, about ${n} are over within a year, whatever the couple did.` },
  marksFall: { id: 'ends.marks', text: (n) => `Of 100 pupils with worse marks, about ${n} do better a year later, counting all of them, whatever their parents did.` },
  skipsSchool: { id: 'ends.skips', text: (n) => `Of 100 pupils who often skip school, about ${n} no longer do a year later, counting all of them, whatever their parents did.` },
  badCompany: { id: 'ends.company', text: (n) => `Of 100 teenagers with friends who get into trouble, about ${n} have other friends a year later, whatever their parents did.` },
  bullied: { id: 'ends.bullied', text: (n) => `Of 100 pupils who are bullied, about ${n} no longer are a year later, counting all of them, whatever their parents did.` },
  usesDrugs: { id: 'ends.drugs', text: (n) => `Of 100 teenagers who used drugs, about ${n} have stopped a year later, counting all of them, whatever their parents did.` },
  wantsToQuit: { id: 'moment.quits', text: (n) => `Of 100 pupils who want to leave school, about ${n} leave within a year, counting all of them, whatever their parents did.` },
};

const SAME_WITH_BABY = 'Young people with a child go on to study less often than others; the game counts that the same with your help and without it.';
/** The answers that are no level of a factor. */
function other(moment: MomentId, id: AnswerId, ctx: LifeContext): Said {
  const n = (x: LifeNumberId) => ctx.numbers[x]?.mid ?? 0;
  switch (id) {
    case 'leave': return { text: 'The game counts what changes in money, home and time, and where children under 18 live; what it means to each of you is not counted.', refs: [] };
    case 'marry': return { text: `Couples who live together unmarried separate about ${timesOf(n('odds.separate.married.no'))} times as often as married ones of the same kind; who marries is part of that.`, refs: numbers('odds.separate.married.no') };
    case 'keepAway': return { text: 'This changes no chance in the game.', refs: [] };
    case 'see': return { text: `Couples of whom one sees someone else separate about ${timesOf(n('odds.separate.outside.yes'))} times as often as others.`, refs: numbers('odds.separate.outside.yes', 'odds.wantBreak.outside.yes') };
    case 'theory': return { text: 'Its pupils go on to study more often than those of trade schools, also with the same marks and the same schooling of their parents.', refs: numbers('odds.study.track.trade') };
    case 'trade': return { text: `Its pupils go on to study about ${timesOf(n('odds.study.track.trade'))} times as often as the others, with the same marks and the same schooling of their parents.`, refs: numbers('odds.study.track.trade') };
    case 'theirChoice': return { text: `About ${plain(n('share.track.trade'))} of 100 pupils in Bucharest go to a technical or trade school; the game draws it by that share and by the marks.`, refs: numbers('share.track.trade') };
    case 'helpBaby': return { text: SAME_WITH_BABY, refs: numbers('grown.studyWithBaby') };
    default: return moment === 'teenParent' ? { text: SAME_WITH_BABY, refs: numbers('grown.studyWithBaby') }
      : { text: 'This changes no chance in the game, and you can marry in a later year.', refs: [] };
  }
}

const chancesOf = (factor: string): Chance[] => (Object.keys(CHANCES) as Chance[]).filter((c) => (CHANCES[c].factors as readonly string[]).includes(factor));

/** One sentence on what is known of what an answer changes. */
export function knownOf(moment: MomentId, answer: AnswerId, ctx: LifeContext): Said {
  const factor = momentOf(moment).asks!.factor;
  if (!factor || !(FACTORS[factor].levels as readonly string[]).includes(answer)) return other(moment, answer, ctx);
  const itself = BY_ITSELF[moment]!;
  if (answer === FACTORS[factor].levels[0]) return { text: itself.text(plain(ctx.numbers[itself.id]?.mid ?? 0)), refs: numbers(itself.id) };
  return { text: FOUND[moment]![answer]!.text, refs: numbers(...chancesOf(factor).map((c) => oddsId(c, factor, answer)), itself.id, shareId(factor, answer)) };
}

const SHARES = 'The share says how many people do mainly this when it happens. Without an answer, the game goes by all of these shares together.';
/** For "Where does this come from?" of one answer. */
export function answerWhere(moment: MomentId, answer: Answer, view: LifeView, ctx: LifeContext): { title: string; lines: string[]; refs: Ref[] } {
  const [cost, known] = [takes(answer, view, ctx), knownOf(moment, answer.id, ctx)];
  const chosen = answer.id === 'leave' ? 'separate' : answer.id === 'marry' ? 'marry' : undefined;
  return {
    title: answer.title,
    lines: [
      ...(chosen ? [actionCosts(chosen, view, ctx).text, ...cardNotes(chosen, view, ctx)] : [known.text]),
      ...(known.refs.some((r) => 'number' in r && /^share\.(for|care)/.test(r.number)) ? [SHARES] : []),
    ],
    refs: [...known.refs, ...cost.refs],
  };
}

/* ---------------------------------------------------------------- the whole card, in the order in which it stands */

export type AskTold = {
  ask: Ask;
  title: string;
  /** What happened, as the year tells it. */
  event?: LifeEvent;
  question: string;
  answers: { answer: Answer; takes: string; known: string; not?: string }[];
  without: string;
};
/** What read aloud says of it, sentence by sentence, in the order of the card. `names`: only when they may be read. */
export function askLines({ ask, title, event, question, answers, without }: AskTold, names: Names = {}): string[] {
  const who = namesOf(event?.who, names);
  return [
    `${title}.`, ...(who ? [`${who}.`] : []), ...splitSentences(event?.text ?? ''), question,
    ...answers.flatMap(({ answer, takes: cost, known, not }) => [`${answer.title}.`, ...splitSentences(answer.what), ...(not ? splitSentences(`Not possible: ${not}`) : splitSentences(`${cost} ${known}`))]),
    without, ...helpLines(momentOf(ask.moment).help),
  ];
}
export function tellAsk(ask: Ask, { view, events }: YearRecord, ctx: LifeContext): AskTold {
  return {
    ask,
    title: askTitle(ask, view.people),
    event: events.find((e) => e.moment === ask.moment && e.who?.[0] === ask.who),
    question: momentOf(ask.moment).asks!.question,
    answers: answersOf(ask).map((answer) => ({
      answer, takes: `Takes: ${takes(answer, view, ctx).text}.`, known: knownOf(ask.moment, answer.id, ctx).text, not: ask.not?.[answer.id],
    })),
    without: withoutAnswer(ask.moment),
  };
}
