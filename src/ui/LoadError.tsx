import { Link } from 'react-router-dom';
import { SimulationNotFoundError } from '../data/load';

/** Why a simulation did not load, in terms a reader can act on. */
export type LoadFailure = 'not-found' | 'failed';

export function loadFailure(e: unknown): LoadFailure {
  return e instanceof SimulationNotFoundError ? 'not-found' : 'failed';
}

export function loadFailureTitle(kind: LoadFailure): string {
  return kind === 'not-found' ? 'Simulation not found' : 'Could not load the simulation';
}

/** The alert shown when a simulation cannot be loaded. No file names or technical detail. */
export function LoadError({ kind }: { kind: LoadFailure }) {
  return (
    <p className="explore__status explore__status--error" role="alert">
      {kind === 'not-found'
        ? "We couldn't find this simulation. Check the link, or "
        : "This simulation didn't load. Check your connection and reload the page, or "}
      <Link to="/">go back to all simulations</Link>.
    </p>
  );
}
