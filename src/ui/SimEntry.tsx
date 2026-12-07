import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import { assumptionReasoning } from '../data/query';
import type { SimulationData } from '../data/schema';
import './SimEntry.css';
import { LikelihoodOdds } from './LikelihoodOdds';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';

export function SimEntry() {
  const { id = '' } = useParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<LoadFailure>();
  const [choosing, setChoosing] = useState(false);
  const [whyOpen, setWhyOpen] = useState<string>();
  const base = `/sim/${id}`;
  const futures = data?.manifest.futures ?? [];
  const shared = futures.length > 0 && futures.every((f) => f.likelihood.assumption === futures[0].likelihood.assumption);
  const [sharedOpen, setSharedOpen] = useState(false);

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
    <main className="entry">
      <Link to="/" className="entry__back">
        Back to all simulations
      </Link>
      <h1 className="entry__title" tabIndex={-1}>{data?.manifest.title ?? (error ? loadFailureTitle(error) : 'Loading')}</h1>
      {error && <LoadError kind={error} />}
      {!data && !error && <p className="entry__status">Loading the simulation…</p>}
      {data && (
        <>
          <p className="entry__lede">How would you like to see 2026 to 2040?</p>
          <div className="entry__bigs">
            <button type="button" className="entry__big" aria-expanded={choosing} aria-controls="entry-futures" onClick={() => setChoosing((v) => !v)}>
              <span className="entry__big-title"><span aria-hidden="true">▶ </span>Watch a future</span>
              <span className="entry__big-hint">Story mode: a guided story through one of three futures</span>
            </button>
            <div id="entry-futures" hidden={!choosing}>
              <ul className="entry__futures">
                {futures.map((f) => {
                  const reasoning = assumptionReasoning(data, f.likelihood.assumption) ?? 'No reasoning recorded for this estimate.';
                  return (
                    <li key={f.id} className="entry__future">
                      <Link to={`${base}/story/${f.id}`} className="entry__future-link">
                        <span className="entry__future-title">{f.title}</span>
                        <span className="entry__future-odds">
                          <LikelihoodOdds percent={f.likelihood.percent} confidence={f.likelihood.confidence} />
                        </span>
                      </Link>
                      {!shared && (
                        <>
                          <button type="button" className="entry__why-btn" aria-label={`Why ${f.title} is ${f.likelihood.percent}% likely`}
                            aria-expanded={whyOpen === f.id} aria-controls={`why-${f.id}`}
                            onClick={() => setWhyOpen(whyOpen === f.id ? undefined : f.id)}>
                            Why this likelihood?
                          </button>
                          <p className="entry__why" id={`why-${f.id}`} hidden={whyOpen !== f.id}>
                            {reasoning}{' '}
                            <Link to={`${base}/about`}>More on how this works</Link>
                          </p>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
              {shared && (
                <>
                  <button type="button" className="entry__why-btn" aria-expanded={sharedOpen} aria-controls="why-shared"
                    onClick={() => setSharedOpen((v) => !v)}>
                    Why these likelihoods?
                  </button>
                  <p className="entry__why" id="why-shared" hidden={!sharedOpen}>
                    {assumptionReasoning(data, futures[0].likelihood.assumption) ?? 'No reasoning recorded for these estimates.'}{' '}
                    <Link to={`${base}/about`}>More on how this works</Link>
                  </p>
                </>
              )}
            </div>
            <Link to={`${base}/explore`} className="entry__big">
              <span className="entry__big-title">Explore freely</span>
              <span className="entry__big-hint">Scrub the years, switch futures, open the map</span>
            </Link>
            <Link to={`${base}/you`} className="entry__big">
              <span className="entry__big-title">Your 2040</span>
              <span className="entry__big-hint">See how it could touch your own life</span>
            </Link>
          </div>
          <p className="entry__about">
            <Link to={`${base}/about`}>How this works: sources, assumptions and how sure each number is</Link>
          </p>
          <nav className="entry__more" aria-label="More">
            <Link to={`${base}/compare`}>Compare the futures</Link>
            <Link to={`${base}/reality`}>Reality check</Link>
          </nav>
        </>
      )}
    </main>
  );
}
