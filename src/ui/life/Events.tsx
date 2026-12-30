/* What happened in a year: what became of last year's change, then every event, all in the same voice. */
import { actionTitle } from '../../life/actions';
import { splitSentences } from '../narration';
import { sentenceClass } from '../StoryCaption';
import type { LifeEvent, YearRecord } from '../../life/types';
import { Told } from './ReadAloud';
import type { WhereAsked } from './Where';
import { RESULTS } from './lifeWords';

type Props = {
  record: YearRecord;
  /** The year before it, for the name of what was chosen then. */
  before?: YearRecord;
  /** The reader's own words of the year before. */
  note?: string;
  onWhere: (asked: WhereAsked) => void;
  /** Which of `happenedLines` is being read aloud. */
  speaking?: number;
};

/** What read aloud says of a year, sentence by sentence, in the order it stands below. */
export function happenedLines({ record, before, note }: Pick<Props, 'record' | 'before' | 'note'>): string[] {
  const { action, events } = record;
  return [
    ...(action && before ? [`Your change in ${before.view.year}: ${actionTitle(action.id, before.view)}.`, `${RESULTS[action.result]}.`] : []),
    ...(note ? [`In ${record.view.year - 1} you wrote: ${note}.`, 'The numbers stay as they are.'] : []),
    ...events.flatMap((e) => splitSentences(e.text)),
  ];
}

/** Marked only while it is read: a sentence fades between its colours, which must not happen when the theme changes. */
const mark = (i: number, speaking?: number) => (speaking === undefined ? undefined : sentenceClass(i, speaking));

export function Events({ record, before, note, onWhere, speaking }: Props) {
  const { action, events } = record;
  /** The place of each part's first sentence among all that is read. */
  let at = 0;
  const from = (sentences: number) => {
    const first = at;
    at += sentences;
    return speaking === undefined ? undefined : speaking - first;
  };
  const did = action && before ? from(2) : undefined;
  const wrote = note ? from(2) : undefined;
  return (
    <div className="events">
      {action && before && (
        <p className="events__did">
          <span className={mark(0, did)}>Your change in {before.view.year}: <strong>{actionTitle(action.id, before.view)}</strong>.</span>{' '}
          <span className={mark(1, did)}>{RESULTS[action.result]}.</span>
        </p>
      )}
      {note && (
        <p className="events__did">
          <span className={mark(0, wrote)}>In {record.view.year - 1} you wrote: <q>{note}</q>.</span>{' '}
          <span className={mark(1, wrote)}>The numbers stay as they are.</span>
        </p>
      )}
      <ul className="events__list" role="list">
        {events.map((e, i) => <Event key={i} event={e} speaking={from(splitSentences(e.text).length)} onWhere={onWhere} />)}
      </ul>
    </div>
  );
}

function Event({ event, speaking, onWhere }: { event: LifeEvent; speaking?: number; onWhere: Props['onWhere'] }) {
  return (
    <li className={`event${event.turning ? ' event--turning' : ''}`}>
      <p><Told text={event.text} speaking={speaking} /></p>
      {event.refs.length > 0 && <WhereButton about={event.text} onClick={() => onWhere({ title: event.text, refs: event.refs })} />}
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
