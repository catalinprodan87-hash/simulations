import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import { assumptionReasoning } from '../data/query';
import type { SimulationData } from '../data/schema';
import './SimEntry.css';
import { ConfidenceChip } from './ConfidenceChip';
import { CONFIDENCE_LABELS } from './labels';
import { futureTone } from './tone';
import { useIsPhone } from './media';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';

export function SimEntry() {
  const { id = '' } = useParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<LoadFailure>();
  const phone = useIsPhone();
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
          {data.manifest.description && <p className="entry__lede">{data.manifest.description}</p>}
          <div className="entry__watch">
            <h2 className="entry__h2">Watch a future</h2>
            {futures.length > 0 && <ConfidenceChip confidence={futures[0].likelihood.confidence} />}
          </div>
          <ul className="bands">
            {futures.map((f) => (
              <li key={f.id} className="band">
                <Link to={`${base}/story/${f.id}`} className="band__link" data-tone={futureTone(futures, f.id)}
                  style={{ '--pct': f.likelihood.percent } as CSSProperties}>
                  <span className="band__text">
                    <span className="band__title">{f.title}</span>{' '}
                    <span className="band__desc">{phone ? f.tagline : f.summary}</span>
                  </span>
                  <span className="band__odds">
                    <span className="band__pct">{f.likelihood.percent}<span className="band__sign">%</span></span>{' '}
                    <span className="band__likely">likely</span>
                  </span>
                  <span className="visually-hidden">, {CONFIDENCE_LABELS[f.likelihood.confidence]}</span>
                </Link>
              </li>
            ))}
          </ul>
          {shared ? (
            <div className="entry__why-block">
              <button type="button" className="entry__why-btn" aria-expanded={sharedOpen} aria-controls="why-shared"
                onClick={() => setSharedOpen((v) => !v)}>
                Why these likelihoods?
              </button>
              <p className="entry__why" id="why-shared" hidden={!sharedOpen}>
                {assumptionReasoning(data, futures[0].likelihood.assumption) ?? 'No reasoning recorded for these estimates.'}{' '}
                <Link to={`${base}/about`}>More on how this works</Link>
              </p>
            </div>
          ) : (
            <ul className="entry__whys">
              {futures.map((f) => (
                <li key={f.id}>
                  <button type="button" className="entry__why-btn" aria-label={`Why ${f.title} is ${f.likelihood.percent}% likely`}
                    aria-expanded={whyOpen === f.id} aria-controls={`why-${f.id}`}
                    onClick={() => setWhyOpen(whyOpen === f.id ? undefined : f.id)}>
                    Why this likelihood?
                  </button>
                  <p className="entry__why" id={`why-${f.id}`} hidden={whyOpen !== f.id}>
                    {assumptionReasoning(data, f.likelihood.assumption) ?? 'No reasoning recorded for this estimate.'}{' '}
                    <Link to={`${base}/about`}>More on how this works</Link>
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div className="entry__pair">
            <Link to={`${base}/explore`} className="entry__big">
              <span className="entry__big-title">Explore freely</span>
              <span className="entry__big-hint">Scrub the years, switch futures, open the map</span>
            </Link>
            <Link to={`${base}/you`} className="entry__big">
              <span className="entry__big-title">Your 2040</span>
              <span className="entry__big-hint">See how it could touch your own life</span>
            </Link>
          </div>
          <nav className="entry__more" aria-label="More">
            <Link to={`${base}/compare`}>Compare the futures</Link>
            <Link to={`${base}/reality`}>Reality check</Link>
            <Link to={`${base}/about`}>How this works: sources, assumptions and how sure each number is</Link>
          </nav>
        </>
      )}
    </main>
  );
}
