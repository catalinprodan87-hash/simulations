import { Link, useParams } from 'react-router-dom';
import { FUTURE_IDS } from '../data/schema';
import { BackToSim } from './BackToSim';
import './SimEntry.css';

const TEXT = {
  story: { title: 'Story mode', soon: 'Story mode is coming soon.' },
  samples: { title: 'Sample lives', soon: 'Sample lives are coming soon.' },
} as const;

export function ComingSoon({ kind, title }: { kind: 'story' | 'samples'; title?: string }) {
  const { id = '', future } = useParams();
  const base = `/sim/${id}`;
  const back = <BackToSim id={id} title={title} className="entry__back" />;

  if (kind === 'story' && !FUTURE_IDS.some((f) => f === future)) {
    return (
      <main className="entry">
        {back}
        <h1 className="entry__title" tabIndex={-1}>Story mode</h1>
        <p className="entry__lede">Unknown future.</p>
      </main>
    );
  }

  return (
    <main className="entry">
      {back}
      <h1 className="entry__title" tabIndex={-1}>{TEXT[kind].title}</h1>
      <p className="entry__lede">{TEXT[kind].soon}</p>
      <Link to={kind === 'story' ? `${base}/explore?future=${future}` : `${base}/explore`} className="entry__big">
        <span className="entry__big-title">{kind === 'story' ? 'Explore this future instead' : 'Explore the futures instead'}</span>
      </Link>
    </main>
  );
}

/** Unknown address. Under a simulation it links back to that simulation's start; anywhere else, to the homepage. */
export function NotFound() {
  const { id } = useParams();
  return (
    <main className="entry">
      {id ? (
        <BackToSim id={id} className="entry__back" />
      ) : (
        <Link to="/" className="entry__back">
          Back to all simulations
        </Link>
      )}
      <h1 className="entry__title" tabIndex={-1}>Page not found</h1>
      <p className="entry__lede">There is nothing at this address.</p>
    </main>
  );
}
