import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { BottomSheet } from './BottomSheet';
import { useIsPhone } from './media';
import { Link, matchPath, useMatch, useParams, useSearchParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import type { Level, SimulationData } from '../data/schema';
import { startStateFromParams, timelineReducer } from '../sim/timeline';
import type { FigureCardProps } from './FigureCard';
import { FigureCard } from './FigureCard';
import { MapView } from './MapView';
import { Panel } from './Panel';
import { Sheet } from './Sheet';
import { BackToLife } from './BackToLife';
import { BackToSim } from './BackToSim';
import { futureTone } from './tone';
import { Timeline } from './Timeline';
import './Explore.css';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';

export function ExploreScreen() {
  const phone = useIsPhone();
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<LoadFailure>();
  const [state, dispatch] = useReducer(timelineReducer, params, startStateFromParams);
  const [characterId, setCharacterId] = useState<string>();
  // Held here, not in Panel: switching between the phone and desktop layouts mounts a new Panel, and an open chart must stay open.
  const [chartId, setChartId] = useState<string>();
  const [figure, setFigure] = useState<FigureCardProps>();

  // The URL mirrors future, year and level, so Back and reload return to the same view. While playing, the year
  // changes every second and is not written; the URL catches up when playback stops.
  // It is written only when the view changes, never because setParams changed: when the reader types a new address,
  // the router can re-render this screen once more before it notices the new hash, with a fresh setParams that would
  // write the old Explore address back on top of the new one. The match check covers a real change in that moment.
  const { future, year, level, playing } = state;
  const onExplore = useMatch('/sim/:id/explore') !== null;
  const setParamsRef = useRef(setParams);
  setParamsRef.current = setParams;
  useEffect(() => {
    if (playing || !onExplore) return;
    setParamsRef.current({ future, year: String(year), level }, { replace: true });
  }, [future, year, level, playing]); // onExplore and setParams are left out on purpose (see above)

  // A link to another Explore view, or Back to one, changes only the address: this screen stays, so it opens that view
  // itself. The browser reports those as popstate; the write above is a replace, which it does not report.
  useEffect(() => {
    const onAddress = () => {
      const [path, search = ''] = window.location.hash.slice(1).split('?');
      if (matchPath('/sim/:id/explore', path)?.params.id !== id) return;
      dispatch({ type: 'open', view: startStateFromParams(new URLSearchParams(search)) });
      setCharacterId(undefined);
      setChartId(undefined);
      setFigure(undefined);
    };
    window.addEventListener('popstate', onAddress);
    return () => window.removeEventListener('popstate', onAddress);
  }, [id]);

  /** Phones: the fully open sheet hides the map, so keyboards and screen readers skip it. */
  const [mapCovered, setMapCovered] = useState(false);
  const onZoomLevel = useCallback((level: Level) => dispatch({ type: 'setLevel', level }), []);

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
    <main className={`explore${phone ? ' explore--phone' : ''}`} data-tone={data ? futureTone(data.manifest.futures, future) : undefined}>
      <header className="explore__head">
        <BackToSim id={id} title={data?.manifest.title} />
        <BackToLife simId={id} />
        <h1 className="explore__title" tabIndex={-1}>{data?.manifest.title ?? (error ? loadFailureTitle(error) : 'Loading')}</h1>
        {data && (
          <Link to={`/sim/${id}/compare?future=${future}&year=${year}&level=${level}`} className="explore__compare">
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
            onZoomLevel={onZoomLevel}
            onSelectCharacter={setCharacterId}
            onSelectFigure={(f) => setFigure({ ...f, year: state.year })}
            covered={phone && mapCovered}
          >
            {!phone && <Panel data={data} state={state} characterId={characterId} onCharacterChange={setCharacterId} chartId={chartId} onChartChange={setChartId} />}
          </MapView>
          {phone && (
            <BottomSheet onCover={setMapCovered} bar={<Timeline data={data} state={state} dispatch={dispatch} part="bar" />}>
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
