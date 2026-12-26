import { getIndicator, trendArrow } from '../data/query';
import type { FutureId, IndicatorDef, Level, SimulationData, Year } from '../data/schema';
import { ConfidenceChip } from './ConfidenceChip';
import { formatValue, withUnit } from './labels';
import './FigureTile.css';

const ARROW_WORDS = { '↑': 'rising', '↓': 'falling', '→': 'steady', '': '' } as const;

type Props = {
  data: SimulationData;
  future: FutureId;
  level: Level;
  year: Year;
  def: IndicatorDef;
  onOpen: (indicatorId: string) => void;
  /** Add the 2026 starting value as a comparison line. */
  showStart?: boolean;
  className?: string;
};

/** Size step for a long numeral: 8+ characters shrink, 10+ shrink more. */
export function numeralSize(text: string): 'l' | 'xl' | undefined {
  return text.length >= 10 ? 'xl' : text.length >= 8 ? 'l' : undefined;
}

/** An indicator as a tile: big numeral, label, confidence chip and (optionally) where it started in 2026. */
export function FigureTile({ data, future, level, year, def, onOpen, showStart, className }: Props) {
  const point = getIndicator(data, future, level, def.id, year);
  const arrow = trendArrow(getIndicator(data, future, level, def.id, year - 1)?.value, point?.value);
  const start = showStart && point && year !== 2026 ? getIndicator(data, future, level, def.id, 2026) : undefined;

  // A percent sign hugs its number, as in withUnit; any other unit sits beside it, smaller.
  const hug = def.unit === '%';
  const numeral = point ? formatValue(point.value) + (hug ? '%' : '') : '';

  return (
    <button type="button" className={`tile${className ? ` ${className}` : ''}`} onClick={() => onOpen(def.id)}>
      <span className="tile__label">{def.label}</span>{' '}
      {point ? (
        <span className="tile__value">
          {/* The arrow stays on the numeral's line however the unit wraps; its word is read after the unit. */}
          <span className="tile__figure">
            <span className="tile__num" data-long={numeralSize(numeral)}>
              {numeral}
            </span>
            {arrow && <span className="tile__arrow" aria-hidden="true"> {arrow}</span>}
          </span>
          {def.unit && !hug && <small className="tile__unit"> {def.unit}</small>}
          {arrow && <span className="visually-hidden">, {ARROW_WORDS[arrow]}</span>}
        </span>
      ) : (
        <span className="tile__value tile__value--none">
          — <small className="tile__unit">no data</small>
        </span>
      )}
      {point && (
        <>
          {' '}
          <ConfidenceChip confidence={point.confidence} />
        </>
      )}
      {start && (
        <>
          {' '}
          <small className="tile__start">2026: {withUnit(start.value, def.unit)}</small>
        </>
      )}
      <span className="visually-hidden">, open chart</span>
    </button>
  );
}
