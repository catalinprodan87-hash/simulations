/* One thing of a life and how it stands: a tap shows where it comes from. */
import { MATTER_LABELS, describe } from '../../life/meters';
import type { Character, LifeView, Matter } from '../../life/types';
import { sinceStart } from './lifeWords';
import { meterRefs } from './meterRefs';
import type { WhereAsked } from './Where';

type Props = {
  matter: Matter;
  /** Every year from 2026 to the one on show. */
  lived: LifeView[];
  character: Character;
  onWhere: (asked: WhereAsked) => void;
};

function Meter({ matter, lived, character, onWhere }: Props) {
  const view = lived[lived.length - 1];
  const { main, detail, level } = describe(matter, view);
  const first = lived.length === 1;
  const change = sinceStart(matter, view, lived[0]);
  const name = MATTER_LABELS[matter];
  const where = () => {
    const { refs, lines } = meterRefs(matter, lived, character);
    onWhere({
      title: `${name}: ${main}`,
      lines: [...(detail ? [`${detail}.`] : []), ...(first ? [] : [`${change}.`]), 'It starts from what you entered for 2026, and these numbers move it.', ...lines],
      refs,
    });
  };
  return (
    <li className="meter">
      <button type="button" onClick={where}>
        <span className="meter__name">{name}</span>{' '}
        <span className="meter__main">{main}</span>{' '}
        {level !== undefined && (
          <span className="meter__level" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i <= level ? 'is-on' : undefined} />)}
          </span>
        )}
        {detail && <span className="meter__more">{detail}</span>}{' '}
        {!first && <span className="meter__more">{change}</span>}
        <span className="visually-hidden">. Where does this come from?</span>
      </button>
    </li>
  );
}

export const Meters = ({ label, matters, ...rest }: Omit<Props, 'matter'> & { label: string; matters: readonly Matter[] }) => (
  <ul className="meters" aria-label={label} role="list">
    {matters.map((m) => <Meter key={m} matter={m} {...rest} />)}
  </ul>
);
