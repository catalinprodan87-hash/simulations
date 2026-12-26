import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RegistrySchema, type RegistryEntry } from '../data/schema';
import './HomePage.css';

export type { RegistryEntry };

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; entries: RegistryEntry[] }
  | { kind: 'error' };

export const REGISTRY_URL = `${import.meta.env.BASE_URL}simulations/registry.json`;

const RULER_YEARS = Array.from({ length: 15 }, (_, i) => 2026 + i);

export function HomePage() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    fetch(REGISTRY_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`registry ${res.status}`);
        return res.json();
      })
      .then((raw) => {
        const entries = RegistrySchema.parse(raw);
        if (!cancelled) setState({ kind: 'ready', entries });
      })
      .catch(() => !cancelled && setState({ kind: 'error' }));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="home">
      <header className="home__intro">
        <h1 className="home__title">Simulations</h1>
        <p className="home__lede">
          Pre-written futures you can watch, explore and compare. Each one is a plausible picture built from
          published data and labelled assumptions, not a prediction.
        </p>
        <div className="ruler" role="img" aria-label="Timeline from 2026 to 2040">
          {RULER_YEARS.map((year) => (
            <span key={year} className={year === 2026 ? 'ruler__tick ruler__tick--now' : 'ruler__tick'}>
              {(year === 2026 || year === 2040) && <span className="ruler__year">{year}</span>}
            </span>
          ))}
        </div>
      </header>

      <section className="home__list" aria-labelledby="sims-heading">
        <h2 id="sims-heading" className="visually-hidden">
          Available simulations
        </h2>
        {state.kind === 'loading' && (
          <p className="home__status" aria-busy="true">
            Loading simulations…
          </p>
        )}
        {state.kind === 'error' && (
          <p className="home__status home__status--error" role="alert">
            Couldn’t load the list of simulations. Check your connection and reload the page.
          </p>
        )}
        {state.kind === 'ready' && (
          <ul className="home__cards">
            {state.entries.map((entry) => (
              <li key={entry.id} className={`home__card home__card--${entry.status}`}>
                {entry.status === 'live' ? (
                  <Link className="home__card-body" to={`/sim/${entry.id}`}>
                    <span className="home__card-title">{entry.title}</span>
                    <span className="home__card-tagline">{entry.tagline}</span>
                    <span className="home__card-cue">Open simulation</span>
                  </Link>
                ) : (
                  <div className="home__card-body">
                    <span className="home__card-title">{entry.title}</span>
                    <span className="home__card-tagline">{entry.tagline}</span>
                    <span className="home__card-cue">Coming soon</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
