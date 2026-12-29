import { useState } from 'react';
import { loadLife } from '../data/load';
import { LIFE_NUMBERS, type LifeNumberId } from '../life/numbers';
import type { LifeData, SimulationData } from '../data/schema';
import { ConfidenceChip } from './ConfidenceChip';
import { NoteWithSources, SourceLink } from './SourceLink';
import { formatValue } from './labels';
import './LifeNumbers.css';

/** Readable headings for the first part of a number's id. */
const GROUPS: Record<string, string> = {
  pay: 'Pay',
  exposure: 'Work that AI and machines could take over',
  jobLoss: 'Losing a job',
  jobFind: 'Finding a job',
  student: 'Studying',
  retire: 'Retiring',
  cost: 'Living costs',
  savings: 'Savings',
  rent: 'Rent',
  home: 'Buying and selling a home',
  loan: 'Home loans',
  illness: 'Long-lasting illness',
  death: 'Deaths',
  parents: "Parents' ages",
  separation: 'Separation',
  conceive: 'Having a child',
  child: 'Time and pay with children',
  time: 'Time in a week',
  family: 'Closeness to family',
  friends: 'Closeness to friends',
  learning: 'Learning',
  safety: 'Feeling safe',
  level: 'How closeness and learning fade',
  little: 'What counts as a change',
  ordinary: 'What people ordinarily do in a year',
  act: 'What your own choices cost and change',
};

const UNITS: Record<string, string> = { 'points, 0 to 100': 'points out of 100' };

/** A percent sign hugs its number also with words after it: "3.5% a year". */
const amount = (v: number, unit: string) => `${formatValue(v)}${unit.startsWith('%') ? '' : ' '}${unit}`;

type Entry = LifeData['numbers'][number];

function grouped(numbers: Entry[]): [string, Entry[]][] {
  const groups = new Map<string, Entry[]>();
  for (const n of numbers) {
    const key = n.id.split('.')[0];
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  // The order of the headings above, which is the order of the numbers' own list.
  const order = Object.keys(GROUPS);
  return [...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
}

function Row({ data, n }: { data: SimulationData; n: Entry }) {
  const spec = LIFE_NUMBERS[n.id as LifeNumberId];
  const unit = UNITS[spec.unit] ?? spec.unit;
  const assumption = data.assumptions.find((a) => a.id === n.assumption);
  return (
    <li className="lifenum__row">
      <p className="lifenum__what">{spec.what}</p>
      <p>
        <strong className="lifenum__value">{amount(n.mid, unit)}</strong> <ConfidenceChip confidence={n.confidence} />
      </p>
      <p className="lifenum__meta">
        Range {formatValue(n.low)} to {amount(n.high, unit)} ({spec.spread === 'people' ? 'how people differ' : 'how unsure the average is'})
      </p>
      {n.source && (
        <p className="lifenum__meta">
          Source: <SourceLink data={data} id={n.source} />
        </p>
      )}
      {assumption && (
        <>
          <p className="lifenum__meta">
            Assumption: <NoteWithSources data={data} text={assumption.text} />
          </p>
          <details className="lifenum__why">
            <summary>
              Why<span className="visually-hidden">: {spec.what}</span>
            </summary>
            <p className="lifenum__meta">
              <NoteWithSources data={data} text={assumption.reasoning} />
            </p>
          </details>
        </>
      )}
    </li>
  );
}

/** Every personal number behind a calculated life; the file is fetched only when the reader opens the list. */
export function LifeNumbers({ id, data }: { id: string; data: SimulationData }) {
  const [open, setOpen] = useState(false);
  const [life, setLife] = useState<LifeData>();
  const [failed, setFailed] = useState(false);

  const toggle = () => {
    setOpen(!open);
    if (open || life) return;
    setFailed(false);
    loadLife(id).then(
      (bundle) => setLife(bundle.life),
      () => setFailed(true),
    );
  };

  return (
    <>
      <button type="button" className="lifenum__btn" aria-expanded={open} aria-controls="life-numbers" onClick={toggle}>
        Show the numbers behind a life
      </button>
      <div id="life-numbers" hidden={!open}>
        {!life && !failed && <p className="explore__status">Loading the numbers…</p>}
        {failed && <p role="alert">The numbers are not available right now.</p>}
        {life &&
          grouped(life.numbers).map(([key, list]) => (
            <details key={key} className="lifenum__group">
              <summary>
                {GROUPS[key] ?? key} ({list.length})
              </summary>
              <ul className="lifenum__list" role="list">
                {list.map((n) => (
                  <Row key={n.id} data={data} n={n} />
                ))}
              </ul>
            </details>
          ))}
      </div>
    </>
  );
}
