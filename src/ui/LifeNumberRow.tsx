import { LIFE_NUMBERS, type LifeNumberId } from '../life/numbers';
import type { LifeData, SimulationData } from '../data/schema';
import { ConfidenceChip } from './ConfidenceChip';
import { NoteWithSources, SourceLink } from './SourceLink';
import { formatValue } from './labels';
import './LifeNumbers.css';

const UNITS: Record<string, string> = { 'points, 0 to 100': 'points out of 100' };

/** A percent sign hugs its number also with words after it: "3.5% a year". */
const amount = (v: number, unit: string) => `${formatValue(v)}${unit.startsWith('%') ? '' : ' '}${unit}`;

/** One personal number: what it is, its value and range, how sure it is, and its source or assumption. A list item. */
export function LifeNumberRow({ data, n }: { data: SimulationData; n: LifeData['numbers'][number] }) {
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
