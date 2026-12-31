/* What happened in a year: what became of last year's change, then every event, all in the same voice. What luck decided has its "Why?". */
import { actionTitle } from '../../life/actions';
import { namesOf } from '../../life/peopleWords';
import { splitSentences } from '../narration';
import { sentenceClass } from '../StoryCaption';
import type { LifeEvent, Names, YearRecord } from '../../life/types';
import { Told } from './ReadAloud';
import type { WhereAsked } from './Where';
import { WhyButton, whyOf } from './Why';
import { resultWords } from './lifeWords';

type Props = {
  record: YearRecord;
  /** The year before it, for the name of what was chosen then. */
  before?: YearRecord;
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
export function happenedLines({ record, before, note, names = {} }: Pick<Props, 'record' | 'before' | 'note' | 'names'>): string[] {
  const { action, events } = record;
  return [
    ...(action && before ? [`Your change in ${before.view.year}: ${actionTitle(action.id, before.view)}.`, `${resultWords(action)}.`] : []),
    ...(note ? [`In ${record.view.year - 1} you wrote: ${note}.`, 'The numbers stay as they are.'] : []),
    ...events.flatMap((e) => {
      const who = namesOf(e.who, names);
      return [...(who ? [`${who}.`] : []), ...splitSentences(e.text)];
    }),
  ];
}

/** Marked only while it is read: a sentence fades between its colours, which must not happen when the theme changes. */
const mark = (i: number, speaking?: number) => (speaking === undefined ? undefined : sentenceClass(i, speaking));

export function Events({ record, before, note, onWhere, names = {}, typedAloud = false, speaking }: Props) {
  const { action, events } = record;
  /** The place of each part's first sentence among all that is read. */
  let at = 0;
  const from = (sentences: number) => {
    const first = at;
    at += sentences;
    return speaking === undefined ? undefined : speaking - first;
  };
  const did = action && before ? from(2) : undefined;
  const wrote = note && typedAloud ? from(2) : undefined;
  return (
    <div className="events">
      {action && before && (
        <p className="events__did">
          <span className={mark(0, did)}>Your change in {before.view.year}: <strong>{actionTitle(action.id, before.view)}</strong>.</span>{' '}
          <span className={mark(1, did)}>{resultWords(action)}.</span>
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
