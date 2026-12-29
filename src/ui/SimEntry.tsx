import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import { assumptionReasoning } from '../data/query';
import { FIRST_YEAR, LAST_YEAR, YEARS, type SimulationData } from '../data/schema';
import { clearSession, lifeInProgress, useSession } from '../life/session';
import './SimEntry.css';
import { ConfidenceChip } from './ConfidenceChip';
import { CONFIDENCE_LABELS } from './labels';
import { futureTone } from './tone';
import { useIsPhone } from './media';
import { Sheet } from './Sheet';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';

/** The way into the life game: the largest thing on the page. With a life in memory it leads back to that one. */
function LifeEntry({ id, futures }: { id: string; futures: SimulationData['manifest']['futures'] }) {
  const navigate = useNavigate();
  const session = useSession(id);
  const life = lifeInProgress(session);
  const [asked, setAsked] = useState(false);
  const changes = Object.keys(session.choices).length;
  const lost = [
    'your character',
    `the years up to ${session.year}`,
    ...(changes ? [`your ${changes === 1 ? 'change' : `${changes} changes`}`] : []),
    ...(Object.keys(session.notes).length ? ['what you wrote'] : []),
  ];
  const startAgain = () => {
    clearSession(id);
    navigate(`/sim/${id}/you`);
  };
  return (
    <div className="entry__life">
      <Link to={`/sim/${id}/you`} className="entry__live" aria-labelledby="live-title" aria-describedby="live-text">
        {life ? (
          <span id="live-title" className="entry__live-title entry__live-title--back">
            Back to my life
          </span>
        ) : (
          <span id="live-title" className="entry__live-title">
            Live your <span className="entry__live-year">2040</span>
          </span>
        )}
        <span id="live-text" className="entry__live-text">
          {life
            ? `You are in ${life.year}, in ${futures.find((f) => f.id === life.future)?.title ?? life.future}.`
            : `Create a character, choose a future, and live ${FIRST_YEAR} to ${LAST_YEAR} in Bucharest, year by year. Change things, or just watch.`}
        </span>
        {/* One mark for each year of the life; the years already lived are filled. */}
        <span className="entry__years" aria-hidden="true">
          <span className="entry__marks">
            {YEARS.map((y) => (
              <span key={y} className={life && y <= life.year ? 'entry__mark entry__mark--lived' : 'entry__mark'} />
            ))}
          </span>
          <span className="entry__ends">
            <span>{FIRST_YEAR}</span>
            <span>{LAST_YEAR}</span>
          </span>
        </span>
      </Link>
      {life && (
        <button type="button" className="entry__again" onClick={() => setAsked(true)}>
          Start a new life
        </button>
      )}
      {asked && (
        <Sheet title="Start a new life?" onClose={() => setAsked(false)}>
          <p>
            You will lose this life: {lost.slice(0, -1).join(', ')} and {lost[lost.length - 1]}. It is not saved anywhere, so it
            cannot be brought back.
          </p>
          <div className="entry__ask">
            <button type="button" className="entry__again" onClick={startAgain}>Start a new life</button>
            <button type="button" className="entry__again" onClick={() => setAsked(false)}>Keep my life as it is</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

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
    <main className={error ? 'entry' : 'entry entry--home'}>
      <Link to="/" className="entry__back">
        Back to all simulations
      </Link>
      <h1 className="entry__title" tabIndex={-1}>{data?.manifest.title ?? (error ? loadFailureTitle(error) : 'Loading')}</h1>
      {error && <LoadError kind={error} />}
      {!data && !error && <p className="entry__status">Loading the simulation…</p>}
      {data && (
        <>
          {data.manifest.description && <p className="entry__lede">{data.manifest.description}</p>}
          <LifeEntry id={id} futures={futures} />
          <h2 className="entry__world">Explore the world</h2>
          <div className="entry__watch">
            <h3 className="entry__h2">Watch a future</h3>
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
                  <button type="button" className="entry__why-btn"
                    aria-expanded={whyOpen === f.id} aria-controls={`why-${f.id}`}
                    onClick={() => setWhyOpen(whyOpen === f.id ? undefined : f.id)}>
                    Why {f.title} is {f.likelihood.percent}% likely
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
            <Link to={`${base}/samples`} className="entry__big">
              <span className="entry__big-title">Sample lives</span>
              <span className="entry__big-hint">40 written lives, also for Romania and the world</span>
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
