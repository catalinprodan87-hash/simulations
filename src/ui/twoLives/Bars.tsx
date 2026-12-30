import { MEASURES, PLACES, SCALE, type Levels, type Measure, type PlaceKey } from '../../twoLives/schema';
import { PLACE_NAMES, PLACE_TONES } from './shared';

export const MEASURE_NAMES: Record<Measure, string> = { happiness: 'Happiness', calm: 'Calm', belonging: 'Safety and belonging' };

const toHalf = (n: number) => Math.round(n * 2) / 2;
/** "+6", "−4.5", or "0" for no change. */
export const signed = (n: number) => {
  const v = toHalf(n);
  return v === 0 ? '0' : v > 0 ? `+${v}` : `−${-v}`;
};
const share = (level: number) => ((level - SCALE.min) / (SCALE.max - SCALE.min)) * 100;

/** Where both lives stand on each measure, and what the last moment changed. */
export function Bars({ levels, change }: { levels: Record<PlaceKey, Levels>; change?: Record<PlaceKey, Levels> }) {
  return (
    <div className="two__bars">
      {MEASURES.map((measure, m) => (
        <div key={measure} className="two__bar" role="group" aria-labelledby={`two-${measure}`}>
          <p id={`two-${measure}`}>{MEASURE_NAMES[measure]}</p>
          <ul>
            {PLACES.map((place) => (
              <li key={place} data-tone={PLACE_TONES[place]}>
                <span>{PLACE_NAMES[place].replace('The v', 'V')}</span>
                <span className="two__track" aria-hidden="true">
                  <i style={{ width: `${share(levels[place][m])}%` }} />
                </span>
                <span className="visually-hidden">
                  {toHalf(levels[place][m])} on a scale from {SCALE.min} to {SCALE.max}
                  {change && ', change '}
                </span>
                {change && <b>{signed(change[place][m])}</b>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="two__key">The mark in the middle is the average adult in Romania.</p>
    </div>
  );
}
