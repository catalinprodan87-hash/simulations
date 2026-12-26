import { assumptionText, getIndicator, getSeries, sourceTitle } from '../data/query';
import { FIRST_YEAR, LAST_YEAR, YEARS } from '../data/schema';
import type { FutureId, IndicatorPoint, Level, SimulationData, Year } from '../data/schema';
import { LEVEL_NAMES, formatCompact, formatValue } from './labels';
import { futureTone, type Tone } from './tone';
import { NoteWithSources, SourceLink } from './SourceLink';
import { ConfidenceChip } from './ConfidenceChip';
import './Chart.css';

const W = 640;
const H = 300;
const PAD = { l: 64, r: 16, t: 16, b: 36 };
/** Year labels: the ends are anchored inward so 2026 and 2040 are never cut off. */
const X_TICKS = [FIRST_YEAR, 2030, 2035, LAST_YEAR];

/** Each tone: its own dash pattern and marker shape (the colour comes from --tone), so colour is never the only cue. */
const STYLE: Record<Tone, { dash: string; marker: 'circle' | 'square' | 'triangle' }> = {
  1: { dash: '', marker: 'circle' },
  2: { dash: '8 5', marker: 'square' },
  3: { dash: '2 4', marker: 'triangle' },
};

function Marker({ shape, x, y }: { shape: 'circle' | 'square' | 'triangle'; x: number; y: number }) {
  if (shape === 'circle') return <circle cx={x} cy={y} r={3.5} />;
  if (shape === 'square') return <rect x={x - 3.5} y={y - 3.5} width={7} height={7} />;
  return <polygon points={`${x},${y - 4.5} ${x + 4.5},${y + 3.5} ${x - 4.5},${y + 3.5}`} />;
}

export type IndicatorChartProps = {
  data: SimulationData;
  indicatorId: string;
  level: Level;
  future: FutureId;
  year: Year;
};

export function IndicatorChart({ data, indicatorId, level, future, year }: IndicatorChartProps) {
  const def = data.manifest.indicators.find((i) => i.id === indicatorId);
  const all = data.manifest.futures.map(({ id: f }) => ({ id: f, points: getSeries(data, f, level, indicatorId) }));
  const values = all.flatMap((s) => s.points.flatMap((p) => (p ? [p.value] : [])));

  if (values.length === 0) {
    return (
      <div className="chart">
        <p className="chart__value">— no data for {LEVEL_NAMES[level]}</p>
      </div>
    );
  }

  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    // A flat series: pad 5% of its size (or 1 for zero), and never dip below 0 when all data is non-negative.
    const pad = Math.abs(min) > 0 ? Math.abs(min) * 0.05 : 1;
    const nonNegative = min >= 0;
    min -= pad;
    max += pad;
    if (nonNegative) min = Math.max(min, 0);
  }
  const x = (y: number) => PAD.l + ((y - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR)) * (W - PAD.l - PAD.r);
  const yPos = (v: number) => PAD.t + (1 - (v - min) / (max - min)) * (H - PAD.t - PAD.b);

  /** Consecutive defined points form one path; an undefined point ends it, leaving a gap. */
  const segments = (points: (IndicatorPoint | undefined)[]) => {
    const out: string[] = [];
    let cur: string[] = [];
    points.forEach((p, i) => {
      if (p) cur.push(`${cur.length ? 'L' : 'M'}${x(YEARS[i]).toFixed(1)} ${yPos(p.value).toFixed(1)}`);
      else if (cur.length) {
        out.push(cur.join(' '));
        cur = [];
      }
    });
    if (cur.length) out.push(cur.join(' '));
    return out;
  };

  const current: IndicatorPoint | undefined = getIndicator(data, future, level, indicatorId, year);
  const source = sourceTitle(data, current?.source);
  const assumption = assumptionText(data, current?.assumption);
  const futureTitle = (f: FutureId) => data.manifest.futures.find((m) => m.id === f)?.title ?? f;
  const unit = def?.unit ?? '';
  const toneOf = (f: FutureId) => futureTone(data.manifest.futures, f);

  return (
    <div className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart__svg"
        role="img"
        aria-label={`${def?.label ?? indicatorId}, ${LEVEL_NAMES[level]}, ${FIRST_YEAR} to ${LAST_YEAR}, three futures`}
      >
        <line className="chart__axis" x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} />
        {[min, max].map((v) => (
          <g key={v}>
            <line className="chart__grid" x1={PAD.l} y1={yPos(v)} x2={W - PAD.r} y2={yPos(v)} />
            <text className="chart__tick" x={PAD.l - 6} y={yPos(v) + 4} textAnchor="end">
              {formatCompact(v)}
            </text>
          </g>
        ))}
        {X_TICKS.map((y) => (
          <text key={y} className="chart__tick" x={x(y)} y={H - 10} textAnchor={y === FIRST_YEAR ? 'start' : y === LAST_YEAR ? 'end' : 'middle'}>
            {y}
          </text>
        ))}
        <line className="chart__now" x1={x(year)} y1={PAD.t} x2={x(year)} y2={H - PAD.b} />
        {all.map(({ id, points }) => {
          const tone = toneOf(id);
          const st = STYLE[tone];
          return (
            <g key={id} data-series={id} data-tone={tone} style={{ stroke: 'var(--tone)', fill: 'var(--tone)' }}>
              {segments(points).map((d, i) => (
                <path key={i} d={d} fill="none" strokeWidth={id === future ? 3 : 2} strokeDasharray={st.dash || undefined} />
              ))}
              {points.map((p, i) =>
                p && (i % 2 === 0 || YEARS[i] === year || (!points[i - 1] && !points[i + 1])) ? <Marker key={i} shape={st.marker} x={x(YEARS[i])} y={yPos(p.value)} /> : null,
              )}
            </g>
          );
        })}
      </svg>

      <ul className="chart__legend" aria-label="Legend">
        {all.map(({ id: f }) => {
          const tone = toneOf(f);
          const st = STYLE[tone];
          return (
            <li key={f} data-tone={tone}>
              <svg width="34" height="14" aria-hidden="true" style={{ stroke: 'var(--tone)', fill: 'var(--tone)' }}>
                <line x1="0" y1="7" x2="34" y2="7" strokeWidth="3" strokeDasharray={st.dash || undefined} />
                <Marker shape={st.marker} x={17} y={7} />
              </svg>
              {futureTitle(f)}
            </li>
          );
        })}
      </ul>

      <div className="chart__point">
        <p className="chart__value">
          {year}, {futureTitle(future)}:{' '}
          {current ? (
            <>
              <strong>{formatValue(current.value)}</strong>
              {unit && <span className="chart__unit"> {unit}</span>}
            </>
          ) : (
            <strong className="chart__none">— no data</strong>
          )}
        </p>
        {current && (
          <>
            <p>
              <ConfidenceChip confidence={current.confidence} />
            </p>
            {source && <p className="chart__source">Source: {current.source && <SourceLink data={data} id={current.source} />}</p>}
            {!source && assumption && <p className="chart__source">Assumption: <span><NoteWithSources data={data} text={assumption} /></span></p>}
            {current.note && <p className="chart__note"><NoteWithSources data={data} text={current.note} /></p>}
          </>
        )}
      </div>
    </div>
  );
}
