import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import { assumptionReasoning } from '../data/query';
import { FUTURE_IDS } from '../data/schema';
import type { SimulationData } from '../data/schema';
import './SimEntry.css';

export function SimEntry() {
  const { id = '' } = useParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<string>();
  const [choosing, setChoosing] = useState(false);
  const [whyOpen, setWhyOpen] = useState<string>();
  const base = `/sim/${id}`;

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
    <main className="entry">
      <Link to="/" className="entry__back">
        Back to all simulations
      </Link>
      <h1 className="entry__title">{data?.manifest.title ?? 'Loading'}</h1>
      {error && (
        <p className="entry__status" role="alert">
          Could not load this simulation: {error}
        </p>
      )}
      {!data && !error && <p className="entry__status">Loading the simulation…</p>}
      {data && (
        <>
          <p className="entry__lede">How would you like to see 2026 to 2040?</p>
          <div className="entry__bigs">
            <button type="button" className="entry__big" aria-expanded={choosing} aria-controls="entry-futures" onClick={() => setChoosing((v) => !v)}>
              <span className="entry__big-title">Watch a future</span>
              <span className="entry__big-hint">A guided story, one of three futures</span>
            </button>
            {choosing && (
              <ul className="entry__futures" id="entry-futures">
                {FUTURE_IDS.map((fid) => {
                  const f = data.manifest.futures.find((m) => m.id === fid);
                  if (!f) return null;
                  const reasoning = assumptionReasoning(data, f.likelihood.assumption);
                  return (
                    <li key={fid} className="entry__future">
                      <Link to={`${base}/story/${fid}`} className="entry__future-link">
                        <span className="entry__future-title">{f.title}</span>
                        <span className="entry__future-odds">
                          {f.likelihood.percent}% likely <em>speculative</em>
                        </span>
                      </Link>
                      <button type="button" className="entry__why-btn" aria-expanded={whyOpen === fid}
                        aria-controls={`why-${fid}`} onClick={() => setWhyOpen(whyOpen === fid ? undefined : fid)}>
                        Why this likelihood?
                      </button>
                      {whyOpen === fid && (
                        <p className="entry__why" id={`why-${fid}`}>
                          {reasoning ?? 'No reasoning recorded for this estimate.'}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <Link to={`${base}/explore`} className="entry__big entry__big--link">
              <span className="entry__big-title">Explore freely</span>
              <span className="entry__big-hint">Scrub the years, switch futures, open the map</span>
            </Link>
            <Link to={`${base}/you`} className="entry__big entry__big--link">
              <span className="entry__big-title">Your 2040</span>
              <span className="entry__big-hint">See how it could touch your own life</span>
            </Link>
          </div>
          <nav className="entry__more" aria-label="More">
            <Link to={`${base}/compare`}>Compare the futures</Link>
            <Link to={`${base}/reality`}>Reality check</Link>
          </nav>
        </>
      )}
    </main>
  );
}
