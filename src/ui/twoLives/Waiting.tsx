import { Link } from 'react-router-dom';
import { LoadError } from '../LoadError';
import '../Explore.css';

/** Before the game is there: loading, or the reason it did not load. */
export function Waiting({ failed = false }: { failed?: boolean }) {
  return (
    <main className="explore">
      <header className="explore__head">
        {!failed && <Link to="/" className="explore__back">Back to all simulations</Link>}
        <h1 className="explore__title" tabIndex={-1}>Two lives</h1>
      </header>
      {failed ? <LoadError kind="failed" /> : <p className="explore__status" role="status">Loading…</p>}
    </main>
  );
}
