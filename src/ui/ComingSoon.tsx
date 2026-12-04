import { Link, useParams } from 'react-router-dom';
import { FUTURE_IDS } from '../data/schema';
import './SimEntry.css';

export function ComingSoon({ kind }: { kind: 'story' | 'you' }) {
  const { id = '', future } = useParams();
  const base = `/sim/${id}`;
  const validFuture = FUTURE_IDS.find((f) => f === future);
  const explore = kind === 'story' && validFuture ? `${base}/explore?future=${validFuture}` : `${base}/explore`;
  return (
    <main className="entry">
      <Link to={base} className="entry__back">
        Back to the start
      </Link>
      <h1 className="entry__title">{kind === 'story' ? 'Story mode' : 'Your 2040'}</h1>
      <p className="entry__lede">{kind === 'story' ? 'Story mode is coming soon.' : 'Your 2040 is coming soon.'}</p>
      <Link to={explore} className="entry__big entry__big--link">
        <span className="entry__big-title">{kind === 'story' ? 'Explore this future instead' : 'Explore the futures instead'}</span>
      </Link>
    </main>
  );
}
