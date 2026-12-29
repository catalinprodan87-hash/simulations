/* What happened in a year: what became of last year's change, then every event, all in the same voice. */
import { actionTitle } from '../../life/actions';
import type { LifeEvent, YearRecord } from '../../life/types';
import type { WhereAsked } from './Where';
import { RESULTS } from './lifeWords';

type Props = {
  record: YearRecord;
  /** The year before it, for the name of what was chosen then. */
  before?: YearRecord;
  /** The reader's own words of the year before. */
  note?: string;
  onWhere: (asked: WhereAsked) => void;
};

export function Events({ record, before, note, onWhere }: Props) {
  const { action, events } = record;
  return (
    <div className="events">
      {action && before && (
        <p className="events__did">
          Your change in {before.view.year}: <strong>{actionTitle(action.id, before.view)}</strong>. {RESULTS[action.result]}.
        </p>
      )}
      {note && <p className="events__did">In {record.view.year - 1} you wrote: <q>{note}</q>. The numbers stay as they are.</p>}
      <ul className="events__list" role="list">
        {events.map((e, i) => <Event key={i} event={e} onWhere={onWhere} />)}
      </ul>
    </div>
  );
}

function Event({ event, onWhere }: { event: LifeEvent; onWhere: Props['onWhere'] }) {
  return (
    <li className={`event${event.turning ? ' event--turning' : ''}`}>
      <p>{event.text}</p>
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
