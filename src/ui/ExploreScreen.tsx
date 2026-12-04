import { useEffect, useReducer, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import type { SimulationData } from '../data/schema';
import { initialTimeline, timelineReducer } from '../sim/timeline';
import { Panel } from './Panel';
import { Timeline } from './Timeline';
import './Explore.css';

export function ExploreScreen() {
  const { id = '' } = useParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<string>();
  const [state, dispatch] = useReducer(timelineReducer, undefined, initialTimeline);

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
        <Link to="/" className="explore__back">
          All simulations
        </Link>
        <h1 className="explore__title">{data?.manifest.title ?? 'Loading'}</h1>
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
          {/* Task 8: the living map goes here, between the controls and the panel. */}
          <Panel data={data} state={state} />
        </>
      )}
    </main>
  );
}
