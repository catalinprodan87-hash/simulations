/* What happened in a year: what became of last year's change, then every event, all in the same voice. What luck decided has its "Why?". */
import { Fragment } from 'react';
import { momentOf } from '../../life/moments';
import { namesOf } from '../../life/peopleWords';
import { splitSentences } from '../narration';
import { sentenceClass } from '../StoryCaption';
import type { LifeEvent, Names, YearRecord } from '../../life/types';
import { Did, leadOf, toldOf } from './Did';
import { HelpLine } from './HelpLine';
import { Told } from './ReadAloud';
import type { WhereAsked } from './Where';
import { WhyButton, whyOf } from './Why';
import { decidedWords, type Decided } from './turningWords';

/** What turns the life or asks for a decision stands first: on a phone the card shows only the first lines. The rest keeps its order. */
export const newsOf = ({ events }: Pick<YearRecord, 'events'>): LifeEvent[] => [...events.filter((e) => e.turning), ...events.filter((e) => !e.turning)];

type Props = {
  record: YearRecord;
  /** The year before it, for the name of what was chosen then. */
  before?: YearRecord;
  /** What was decided in the year before. */
  decided?: readonly Decided[];
  /** The reader's own words of the year before. */
  note?: string;
  /** Left out where only the sentences are wanted, without the way to their sources. */
  onWhere?: (asked: WhereAsked) => void;
  /** The names the reader gave; shown beside the sentences about those people. */
  names?: Names;
  /** What the reader typed, names and own words, is read aloud too: never with a voice that works online. */
  typedAloud?: boolean;
  /** Which of `happenedLines` is being read aloud. */
  speaking?: number;
};

/** What read aloud says of a year, sentence by sentence, in the order it stands below. `note` and `names` are what the reader typed: given only when it may be read. */
export function happenedLines({ record, before, decided = [], note, names = {} }: Pick<Props, 'record' | 'before' | 'decided' | 'note' | 'names'>): string[] {
  const events = newsOf(record);
  const told = toldOf(record, before?.view);
  return [
    ...told.flatMap(({ title, result }, i) => [`${i === 0 ? leadOf(told, before!.view.year) : ''}${title}.`, `${result}.`]),
    ...decided.map((d) => decidedLine(d, record)),
    ...(note ? [`In ${record.view.year - 1} you wrote: ${note}.`, 'The numbers stay as they are.'] : []),
    ...events.flatMap((e) => {
      const who = namesOf(e.who, names);
      return [...(who ? [`${who}.`] : []), ...splitSentences(e.text)];
    }),
  ];
}

const decidedLine = (d: Decided, { view }: YearRecord) => `In ${view.year - 1} you decided ${decidedWords(d)}.`;

/** Marked only while it is read: a sentence fades between its colours, which must not happen when the theme changes. */
const mark = (i: number, speaking?: number) => (speaking === undefined ? undefined : sentenceClass(i, speaking));

export function Events({ record, before, decided = [], note, onWhere, names = {}, typedAloud = false, speaking }: Props) {
  const events = newsOf(record);
  const told = toldOf(record, before?.view);
  /** The place of each part's first sentence among all that is read. */
  let at = 0;
  const from = (sentences: number) => {
    const first = at;
    at += sentences;
    return speaking === undefined ? undefined : speaking - first;
  };
  const did = told.length > 0 ? from(2 * told.length) : undefined;
  const said = decided.length > 0 ? from(decided.length) : undefined;
  const wrote = note && typedAloud ? from(2) : undefined;
  return (
    <div className="events">
      {told.length > 0 && <p className="events__did"><Did told={told} lead={leadOf(told, before!.view.year)} mark={(i) => mark(i, did)} /></p>}
      {decided.length > 0 && (
        <p className="events__did">
          {decided.map((d, i) => <Fragment key={d.key}>{i > 0 && ' '}<span className={mark(i, said)}>{decidedLine(d, record)}</span></Fragment>)}
        </p>
      )}
      {note && (
        <p className="events__did">
          <span className={mark(0, wrote)}>In {record.view.year - 1} you wrote: <q>{note}</q>.</span>{' '}
          <span className={mark(1, wrote)}>The numbers stay as they are.</span>
        </p>
      )}
      <ul className="events__list" role="list">
        {events.map((e, i) => {
          const who = namesOf(e.who, names);
          const read = who && typedAloud ? from(1) : undefined;
          return <Event key={i} event={e} who={who} whoSpeaking={read} speaking={from(splitSentences(e.text).length)} year={record.view.year} onWhere={onWhere} />;
        })}
      </ul>
    </div>
  );
}

type EventProps = { event: LifeEvent; year: YearRecord['view']['year']; who: string; whoSpeaking?: number; speaking?: number; onWhere: Props['onWhere'] };

function Event({ event, year, who, whoSpeaking, speaking, onWhere }: EventProps) {
  const luck = whyOf(event, year);
  // On the card of the year a question has its line behind it, beside its answers.
  const help = event.moment && (onWhere || !event.turning) ? momentOf(event.moment).help : undefined;
  return (
    <li className={`event${event.turning ? ' event--turning' : ''}`}>
      <p>
        {who && <><span className={`event__who ${mark(0, whoSpeaking) ?? ''}`.trim()}>{who}</span>{' '}</>}
        <Told text={event.text} speaking={speaking} />
      </p>
      {onWhere && luck.length + event.refs.length > 0 && (
        <div className="event__ways">
          {luck.length > 0 && <WhyButton asked={luck} about={event.text} onWhere={onWhere} />}
          {event.refs.length > 0 && <WhereButton about={event.text} onClick={() => onWhere({ title: event.text, refs: event.refs })} />}
        </div>
      )}
      {help && <HelpLine id={help} />}
    </li>
  );
}

export function WhereButton({ about, onClick }: { about: string; onClick: () => void }) {
  return (
    <button type="button" className="game__link" onClick={onClick}>
      Where does this come from?<span className="visually-hidden"> {about}</span>
    </button>
  );
}
