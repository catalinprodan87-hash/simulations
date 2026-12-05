import { Link } from 'react-router-dom';
import './Explore.css';

/**
 * The one way back to a simulation's entry screen, worded the same everywhere.
 * Without a title (still loading, or the load failed) it says "Simulation home".
 */
export function BackToSim({ id, title, className = 'explore__back' }: { id: string; title?: string; className?: string }) {
  return (
    <Link to={`/sim/${id}`} className={className}>
      {title ?? 'Simulation'} home
    </Link>
  );
}
