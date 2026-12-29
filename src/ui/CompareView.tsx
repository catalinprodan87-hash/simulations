import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { assumptionReasoning, diedBy, getCharacterUpdate, getHeadlines, getIndicator, indicatorsAtLevel } from '../data/query';
import { loadSimulation } from '../data/load';
import { FIRST_YEAR, FUTURE_IDS, KEY_INDICATORS, LAST_YEAR } from '../data/schema';
import type { FutureId, Level, SimulationData, Year } from '../data/schema';
import { biggestDifferences } from '../sim/compare';
import { parseYearParam, startStateFromParams } from '../sim/timeline';
import { futureTone } from './tone';
import { IndicatorChart } from './IndicatorChart';
import { Sheet } from './Sheet';
import { BackToLife } from './BackToLife';
import { BackToSim } from './BackToSim';
import { LikelihoodOdds } from './LikelihoodOdds';
import { LEVEL_NAMES, formatValue } from './labels';
import { LEVELS } from '../data/schema';
import './Timeline.css';
import './Panel.css';
import './Compare.css';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';

const TOP_N = 3;

export type CompareViewProps = {
  id: string;
  data: SimulationData;
  year: Year;
  level: Level;
  /** Carried through from Explore and back; absent when the reader did not come with one. */
  future?: FutureId;
  onYearChange: (year: Year) => void;
  onLevelChange: (level: Level) => void;
};

/** The three futures side by side at one year and level. */
export function CompareView({ id, data, year, level, future, onYearChange, onLevelChange }: CompareViewProps) {
  const [showWhy, setShowWhy] = useState(false);
  const [chart, setChart] = useState<{ indicator: string; future: FutureId }>();
  const [pickedChar, setPickedChar] = useState<string>();

  const futures = data.manifest.futures;
  const reasoningOf = (f: (typeof futures)[number]) => assumptionReasoning(data, f.likelihood.assumption) ?? 'No reasoning recorded.';
  // One shared disclosure when every future cites the same assumption; otherwise one per column.
  const sharedReasoning = new Set(futures.map((f) => f.likelihood.assumption)).size <= 1;
  const [openWhy, setOpenWhy] = useState<FutureId>();

  const atLevel = indicatorsAtLevel(data, level);
  const top = biggestDifferences(data, level, year, TOP_N).filter((d) => d.spread > 0);
  const topIds = new Set(top.map((d) => d.indicator));
  const keyIds = new Set<string>(KEY_INDICATORS);
  // Key indicators present at the level, then any top difference that is not one of them.
  // Highlighted rows first, largest spread first; then the other key indicators in manifest order.
  const rows = [
    ...top.flatMap((t) => atLevel.filter((def) => def.id === t.indicator)),
    ...atLevel.filter((def) => keyIds.has(def.id) && !topIds.has(def.id)),
  ];

  const shared = (data.futures[FUTURE_IDS[0]]?.characters ?? []).filter(
    (c) => c.level === level && FUTURE_IDS.every((f) => data.futures[f].characters.some((x) => x.id === c.id && x.level === level)),
  );
  const character = shared.find((c) => c.id === pickedChar) ?? shared[0];
  const chartDef = chart ? atLevel.find((i) => i.id === chart.indicator) : undefined;

  // Close the chart when its indicator is not listed at a newly chosen level.
  useEffect(() => {
    if (chart && !chartDef) setChart(undefined);
  }, [chart, chartDef]);

  const query = `year=${year}&level=${level}${future ? `&future=${future}` : ''}`;

  return (
    <>
      <header className="compare__head">
        <BackToSim id={id} title={data.manifest.title} />
        <BackToLife simId={id} />
        <h1 className="explore__title" tabIndex={-1}>Compare futures</h1>
        <Link to={`/sim/${id}/explore?${query}`} className="compare__explore">
          Explore this year
        </Link>
      </header>

      <div className="controls compare__controls">
        <div className="levels" role="group" aria-label="Level">
          {LEVELS.map((l) => (
            <button key={l} type="button" className="btn" aria-pressed={level === l} onClick={() => onLevelChange(l)}>
              {LEVEL_NAMES[l]}
            </button>
          ))}
        </div>
        <label className="scrub__label">
          <span className="scrub__year">{year}</span>
          <input
            type="range"
            aria-label="Year"
            min={FIRST_YEAR}
            max={LAST_YEAR}
            step={1}
            value={year}
            onChange={(e) => onYearChange(Number(e.target.value))}
          />
        </label>
        {shared.length === 0 && <p className="compare__none">No one appears in all three futures at this level.</p>}
        {shared.length > 0 && (
          <label className="compare__pick">
            <span>Follow one person</span>
            <select value={character?.id ?? ''} onChange={(e) => setPickedChar(e.target.value)}>
              {shared.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {sharedReasoning && (
          <>
            <button type="button" className="link-btn" aria-expanded={showWhy} aria-controls="compare-why" onClick={() => setShowWhy((v) => !v)}>
              Why these likelihoods?
            </button>
            <p className="why" id="compare-why" hidden={!showWhy}>
              {futures[0] ? reasoningOf(futures[0]) : ''}{' '}
              <Link to={`/sim/${id}/about`}>More on how this works</Link>
            </p>
          </>
        )}
      </div>

      <div className="compare__cols">
        {futures.map((f) => {
          const headline = getHeadlines(data, f.id, level, year)[0];
          const update = character ? getCharacterUpdate(data, f.id, character.id, year) : undefined;
          // Death years can differ between futures, so read this future's own record of the person.
          const own = character ? data.futures[f.id].characters.find((x) => x.id === character.id) : undefined;
          return (
            <section key={f.id} className="compare__col" data-tone={futureTone(data.manifest.futures, f.id)} aria-labelledby={`col-${f.id}`}>
              <h2 className="compare__title" id={`col-${f.id}`}>
                {f.title}
              </h2>
              <p className="compare__odds">
                <LikelihoodOdds percent={f.likelihood.percent} confidence={f.likelihood.confidence} />
              </p>
              {!sharedReasoning && (
                <>
                  <button
                    type="button"
                    className="link-btn"
                    aria-expanded={openWhy === f.id}
                    aria-controls={`why-${f.id}`}
                    onClick={() => setOpenWhy((cur) => (cur === f.id ? undefined : f.id))}
                  >
                    Why this likelihood?
                  </button>
                  <p className="why" id={`why-${f.id}`} hidden={openWhy !== f.id}>
                    {reasoningOf(f)}{' '}
                    <Link to={`/sim/${id}/about`}>More on how this works</Link>
                  </p>
                </>
              )}
              {headline ? (
                <p className="headline compare__headline">
                  <strong>{headline.title}</strong>
                  <span>{headline.blurb}</span>
                </p>
              ) : (
                <p className="panel__empty">No headline for this year.</p>
              )}
              <ul className="indicators compare__rows">
                {rows.map((def) => {
                  const p = getIndicator(data, f.id, level, def.id, year);
                  const big = topIds.has(def.id);
                  return (
                    <li key={def.id} className={big ? 'compare__row compare__row--big' : 'compare__row'}>
                      {big && <span className="compare__flag">Big difference</span>}
                      <button
                        type="button"
                        className="indicator"
                        aria-label={`${def.label}${big ? ' (big difference)' : ''}, ${f.title}: ${p ? `${formatValue(p.value)} ${def.unit}` : 'no data'}, open chart`}
                        onClick={() => setChart({ indicator: def.id, future: f.id })}
                      >
                        <span className="indicator__label">{def.label}</span>
                        {p ? (
                          <span className="indicator__value">
                            {formatValue(p.value)} <small>{def.unit}</small>
                          </span>
                        ) : (
                          <span className="indicator__value indicator__value--none">
                            — <small>no data</small>
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {character && (
                <div className="compare__person">
                  <h3 className="panel__sub">
                    {own?.diedYear !== undefined && diedBy(own, year) ? `${character.name}, died ${own.diedYear}` : character.name}
                  </h3>
                  <p>{update ?? 'No update this year.'}</p>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {chart && chartDef && (
        <Sheet title={`${chartDef.label} (${chartDef.unit})`.replace(/ \(\)$/, '')} onClose={() => setChart(undefined)}>
          <IndicatorChart data={data} indicatorId={chartDef.id} level={level} future={chart.future} year={year} />
        </Sheet>
      )}
    </>
  );
}

/** The route: loads the simulation and keeps year and level in the URL. */
export function CompareScreen() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<LoadFailure>();
  const { year, level } = startStateFromParams(params);
  const futureParam = FUTURE_IDS.find((f) => f === params.get('future'));
  // Compare defaults to the end of the road, not the first year.
  const shownYear = parseYearParam(params.get('year')) !== null ? year : LAST_YEAR;

  useEffect(() => {
    let live = true;
    loadSimulation(id).then(
      (d) => live && setData(d),
      (e: unknown) => live && setError(loadFailure(e)),
    );
    return () => {
      live = false;
    };
  }, [id]);

  const update = (next: { year?: Year; level?: Level }) =>
    setParams(
      { year: String(next.year ?? shownYear), level: next.level ?? level, ...(futureParam ? { future: futureParam } : {}) },
      { replace: true },
    );

  return (
    <main className="explore compare">
      {!data && (
        <>
          <header className="compare__head">
            <BackToSim id={id} />
            <BackToLife simId={id} />
            <h1 className="explore__title" tabIndex={-1}>{error ? loadFailureTitle(error) : 'Compare futures'}</h1>
          </header>
          {error ? <LoadError kind={error} /> : <p className="explore__status">Loading the simulation…</p>}
        </>
      )}
      {data && (
        <CompareView
          id={id}
          data={data}
          year={shownYear}
          level={level}
          future={futureParam}
          onYearChange={(y) => update({ year: y })}
          onLevelChange={(l) => update({ level: l })}
        />
      )}
    </main>
  );
}
