/* The life game at /sim/:id/you: loads what it needs, then the questions, the years, and 2040. Where the reader is lives in the session. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { loadLife, loadPlace, loadSimulation, type LifeBundle } from '../../data/load';
import { FUTURE_IDS, type SimulationData } from '../../data/schema';
import { rememberNumbers } from '../../life/saved';
import { settleNames, useSession } from '../../life/session';
import type { LifeContext, WorldId } from '../../life/types';
import { lifeContext } from '../../life/world';
import { BackToSim } from '../BackToSim';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from '../LoadError';
import '../Explore.css';
import { Create } from './Create';
import { Game } from './Game';
import { prepareMap } from './MapStage';

export type Loaded = { sim: SimulationData; bundle: LifeBundle; contexts: Record<WorldId, LifeContext> };

async function load(id: string): Promise<Loaded> {
  const life = loadLife(id);
  // Reported below, after an unknown simulation, which says more.
  life.catch(() => {});
  const sim = await loadSimulation(id);
  const bundle = await life;
  const contexts = Object.fromEntries([...FUTURE_IDS, 'drawn' as const].map((f) => [f, lifeContext(sim, bundle.life, f)])) as Record<WorldId, LifeContext>;
  // What a saved life is compared with.
  rememberNumbers(id, contexts);
  settleNames(id);
  return { sim, bundle, contexts };
}

export function LifeScreen() {
  const { id = '' } = useParams();
  const session = useSession(id);
  const [loaded, setLoaded] = useState<Loaded>();
  const [error, setError] = useState<LoadFailure>();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let live = true;
    load(id).then(
      (l) => live && setLoaded(l),
      (e: unknown) => {
        console.warn(e);
        if (live) setError(loadFailure(e));
      },
    );
    return () => {
      live = false;
    };
  }, [id]);

  // From the questions into the life, and from the last year to 2040: a new page, read from its heading. The first
  // page after an address change gets its focus from the app, and the questions move it themselves.
  const part = session.stage === 'year' || session.stage === 'end' ? session.stage : 'create';
  const shown = useRef(part);
  useEffect(() => {
    if (shown.current === part) return;
    shown.current = part;
    window.scrollTo?.(0, 0);
    if (part !== 'create') heading.current?.focus({ preventScroll: true });
    else document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [part]);

  // While the reader answers the questions there is time to fetch the map.
  useEffect(() => {
    if (loaded) prepareMap();
  }, [loaded]);
  // The map of the neighbourhood they chose too. If it does not load, that is dealt with where it is shown.
  const place = session.draft.place;
  useEffect(() => {
    if (loaded && place) loadPlace(id, place).catch(() => {});
  }, [loaded, id, place]);

  const life = session.life;
  const future = session.future;
  const game = useMemo(() => (life && future ? { life, future } : null), [life, future]);

  if (!loaded) {
    return (
      <main className="explore">
        <header className="explore__head">
          <BackToSim id={id} />
          <h1 className="explore__title" tabIndex={-1}>{error ? loadFailureTitle(error) : 'Your 2040'}</h1>
        </header>
        {error ? <LoadError kind={error} /> : <p className="explore__status" role="status">Loading…</p>}
      </main>
    );
  }
  if (part === 'create' || !game) return <Create simId={id} sim={loaded.sim} ctx={loaded.contexts[FUTURE_IDS[0]]} />;
  return <Game simId={id} {...loaded} {...game} session={session} heading={heading} />;
}
