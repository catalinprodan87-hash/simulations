import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import { FIRST_YEAR, FUTURE_IDS } from '../data/schema';
import type { RealityRow, SimulationData } from '../data/schema';
import { sourceTitle } from '../data/query';
import { realityBadge, type RealityBadge } from '../sim/realityCheck';
import { CONFIDENCE_LABELS, LEVEL_NAMES, formatValue } from './labels';
import './Chart.css';
import './Reality.css';

const BADGE_TEXT: Record<RealityBadge, string> = { close: 'Close', off: 'Off', 'way-off': 'Way off' };
const NOTICE = 'Starts in 2027: 2026 is the starting point, built from published figures, so the simulation matches it by design.';

const show = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? formatValue(v) : '— no data');

function Row({ data, row }: { data: SimulationData; row: RealityRow }) {
  const def = data.manifest.indicators.find((i) => i.id === row.indicator);
  const unit = def?.unit ? ` ${def.unit}` : '';
  const known = typeof row.actual === 'number' && Number.isFinite(row.actual);
  return (
    <li className="reality__row">
      <h2 className="reality__what">{def?.label ?? row.indicator}</h2>
      <p className="reality__where">
        {LEVEL_NAMES[row.level]} · {row.year}
      </p>
      <p className="reality__actual">
        <span className="reality__tag">Published figure</span> <strong>{show(row.actual)}</strong>
        {known && unit}{' '}
        <span className={`badge badge--${row.confidence}`}>{CONFIDENCE_LABELS[row.confidence]}</span>
        <span className="reality__source">
          {' '}
          Source: {sourceTitle(data, row.source) ?? row.source}
        </span>
      </p>
      {row.note && <p className="reality__note">{row.note}</p>}
      <dl className="reality__futures">
        {FUTURE_IDS.map((f) => {
          const sim = row.simulated[f];
          const title = data.manifest.futures.find((m) => m.id === f)?.title ?? f;
          const simKnown = typeof sim === 'number' && Number.isFinite(sim);
          const badge = realityBadge(sim, row.actual);
          return (
            <div key={f} className="reality__future">
              <dt>{title}</dt>
              <dd>
                {show(sim)}
                {simKnown && unit}
                {badge && (
                  <>
                    <span className="visually-hidden">, </span>
                    <span className={`reality__badge reality__badge--${badge}`}>{BADGE_TEXT[badge]}</span>
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </li>
  );
}

export function RealityCheck({ id, data }: { id: string; data: SimulationData }) {
  const rows = data.realityCheck;
  const launchOnly = rows.every((r) => r.year <= FIRST_YEAR);
  return (
    <>
      <header className="explore__head">
        <Link to={`/sim/${id}`} className="explore__back">
          {data.manifest.title} home
        </Link>
        <h1 className="explore__title">Reality check</h1>
      </header>
      <p className="reality__intro">
        Simulated versus actual for years that have happened. Each number shows its source; the badge says how close
        each future came.
      </p>
      {launchOnly && <p className="reality__notice">{NOTICE}</p>}
      {rows.length === 0 ? (
        <p className="explore__status">No reality-check rows yet.</p>
      ) : (
        <ul className="reality__list" role="list">
          {rows.map((r) => (
            <Row key={`${r.level}/${r.indicator}/${r.year}`} data={data} row={r} />
          ))}
        </ul>
      )}
    </>
  );
}

export function RealityCheckScreen() {
  const { id = '' } = useParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let live = true;
    loadSimulation(id).then(
      (d) => live && setData(d),
      (e: unknown) => live && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      live = false;
    };
  }, [id]);

  return (
    <main className="explore reality">
      {data && <RealityCheck id={id} data={data} />}
      {!data && (
        <>
          <header className="explore__head">
            <Link to={`/sim/${id}`} className="explore__back">
              Back
            </Link>
            <h1 className="explore__title">{error ? 'Simulation not found' : 'Reality check'}</h1>
          </header>
          {error ? (
            <p className="explore__status explore__status--error" role="alert">
              Could not load this simulation: {error}
            </p>
          ) : (
            <p className="explore__status">Loading the simulation…</p>
          )}
        </>
      )}
    </main>
  );
}
