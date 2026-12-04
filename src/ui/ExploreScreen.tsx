import { useEffect, useReducer, useState } from 'react';
import { BottomSheet } from './BottomSheet';
import { useIsPhone } from './media';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import type { SimulationData } from '../data/schema';
import { startStateFromParams, timelineReducer } from '../sim/timeline';
import type { FigureCardProps } from './FigureCard';
import { FigureCard } from './FigureCard';
import { MapView } from './MapView';
import { Panel } from './Panel';
import { Sheet } from './Sheet';
import { Timeline } from './Timeline';
import './Explore.css';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';

export function ExploreScreen() {
  const phone = useIsPhone();
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<LoadFailure>();
  const [state, dispatch] = useReducer(timelineReducer, params, startStateFromParams);
  const [characterId, setCharacterId] = useState<string>();
  // Held here, not in Panel: switching between the phone and desktop layouts mounts a new Panel, and an open chart must stay open.
  const [chartId, setChartId] = useState<string>();
  const [figure, setFigure] = useState<FigureCardProps>();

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

  return (
    <main className={`explore${phone ? ' explore--phone' : ''}`}>
      <header className="explore__head">
        <Link to={`/sim/${id}`} className="explore__back">
          {data ? `${data.manifest.title} home` : 'Back'}
        </Link>
        <h1 className="explore__title">{data?.manifest.title ?? (error ? loadFailureTitle(error) : 'Loading')}</h1>
        {data && (
          <Link to={`/sim/${id}/compare?year=${state.year}&level=${state.level}`} className="explore__compare">
            Compare futures
          </Link>
        )}
      </header>
      {error && <LoadError kind={error} />}
      {!data && !error && <p className="explore__status">Loading the simulation…</p>}
      {data && (
        <>
          {!phone && <Timeline data={data} state={state} dispatch={dispatch} />}
          <MapView
            data={data}
            state={state}
            onZoomLevel={(level) => dispatch({ type: 'setLevel', level })}
            onSelectCharacter={setCharacterId}
            onSelectFigure={setFigure}
          >
            {!phone && <Panel data={data} state={state} characterId={characterId} onCharacterChange={setCharacterId} chartId={chartId} onChartChange={setChartId} />}
          </MapView>
          {phone && (
            <BottomSheet bar={<Timeline data={data} state={state} dispatch={dispatch} part="bar" />}>
              <Timeline data={data} state={state} dispatch={dispatch} part="rest" />
              <Panel data={data} state={state} characterId={characterId} onCharacterChange={setCharacterId} chartId={chartId} onChartChange={setChartId} />
            </BottomSheet>
          )}
          {figure && (
            <Sheet title="Someone on the map" onClose={() => setFigure(undefined)}>
              <FigureCard {...figure} />
            </Sheet>
          )}
        </>
      )}
    </main>
  );
}
