import { useEffect, useReducer, useState } from 'react';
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

export function ExploreScreen() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<string>();
  const [state, dispatch] = useReducer(timelineReducer, params, startStateFromParams);
  const [characterId, setCharacterId] = useState<string>();
  const [figure, setFigure] = useState<FigureCardProps>();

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
    <main className="explore">
      <header className="explore__head">
        <Link to={`/sim/${id}`} className="explore__back">
          {data ? `${data.manifest.title} home` : 'Back'}
        </Link>
        <h1 className="explore__title">{data?.manifest.title ?? (error ? 'Simulation not found' : 'Loading')}</h1>
        {data && (
          <Link to={`/sim/${id}/compare?year=${state.year}&level=${state.level}`} className="explore__compare">
            Compare futures
          </Link>
        )}
      </header>
      {error && (
        <p className="explore__status explore__status--error" role="alert">
          Could not load this simulation: {error}
        </p>
      )}
      {!data && !error && <p className="explore__status">Loading the simulation…</p>}
      {data && (
        <>
          <Timeline data={data} state={state} dispatch={dispatch} />
          <MapView
            data={data}
            state={state}
            onZoomLevel={(level) => dispatch({ type: 'setLevel', level })}
            onSelectCharacter={setCharacterId}
            onSelectFigure={setFigure}
          >
            <Panel data={data} state={state} characterId={characterId} onCharacterChange={setCharacterId} />
          </MapView>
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
