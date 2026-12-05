import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import { FUTURE_IDS, type FutureId, type SimulationData } from '../data/schema';
import { BackToSim } from './BackToSim';
import { ComingSoon } from './ComingSoon';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';
import { StoryPlayer } from './StoryPlayer';
import './Explore.css';

/** /sim/:id/story/:future: the player when the future has a story, otherwise the coming-soon page. */
export function StoryScreen() {
  const { id = '', future } = useParams();
  const known = FUTURE_IDS.find((f) => f === future);
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<LoadFailure>();

  useEffect(() => {
    if (!known) return; // "Unknown future." needs no data
    let live = true;
    loadSimulation(id).then(
      (d) => live && setData(d),
      (e: unknown) => live && setError(loadFailure(e)),
    );
    return () => {
      live = false;
    };
  }, [id, known]);

  if (!known) return <ComingSoon kind="story" />;
  const story = data?.futures[known as FutureId].story;
  if (data && story && story.scenes.length > 0) return <StoryPlayer key={known} id={id} data={data} future={known} />;
  if (data) return <ComingSoon kind="story" title={data.manifest.title} />;

  return (
    <main className="explore">
      <header className="explore__head">
        <BackToSim id={id} />
        <h1 className="explore__title" tabIndex={-1}>{error ? loadFailureTitle(error) : 'Loading'}</h1>
      </header>
      {error && <LoadError kind={error} />}
      {!error && <p className="explore__status">Loading the simulation…</p>}
    </main>
  );
}
