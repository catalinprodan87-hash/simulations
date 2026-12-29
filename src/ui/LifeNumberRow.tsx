import { LIFE_NUMBERS, LIFE_NUMBER_IDS, type LifeNumberId } from '../life/numbers';
import type { LifeData, SimulationData } from '../data/schema';
import { ConfidenceChip } from './ConfidenceChip';
import { NoteWithSources, SourceLink } from './SourceLink';
import { formatValue } from './labels';
import './LifeNumbers.css';

const UNITS: Record<string, string> = { 'points, 0 to 100': 'points out of 100' };

/** A percent sign hugs its number also with words after it: "3.5% a year". */
const amount = (v: number, unit: string) => `${formatValue(v)}${unit.startsWith('%') ? '' : ' '}${unit}`;

/** In the full list "The same, 30 to 44" follows the number it means; shown alone, it needs that number's words. */
function sameAs(id: LifeNumberId): string | undefined {
  if (!LIFE_NUMBERS[id].what.startsWith('The same')) return undefined;
  const before = LIFE_NUMBER_IDS.slice(0, LIFE_NUMBER_IDS.indexOf(id)).reverse();
  return before.map((b) => LIFE_NUMBERS[b].what).find((what) => !what.startsWith('The same'));
}

/** One personal number: what it is, its value and range, how sure it is, and its source or assumption. A list item. */
export function LifeNumberRow({ data, n, alone = false }: { data: SimulationData; n: LifeData['numbers'][number]; /** Not in the full list. */ alone?: boolean }) {
  const spec = LIFE_NUMBERS[n.id as LifeNumberId];
  const unit = UNITS[spec.unit] ?? spec.unit;
  const assumption = data.assumptions.find((a) => a.id === n.assumption);
  const same = alone ? sameAs(n.id as LifeNumberId) : undefined;
  return (
    <li className="lifenum__row">
      {same && <p className="lifenum__meta">{same}</p>}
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
