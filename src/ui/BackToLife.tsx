import { Link } from 'react-router-dom';
import { lifeInProgress, useSession } from '../life/session';
import './BackToLife.css';

/** The way back into the life in memory, from the screens a life links to; nothing when no life is being lived. */
export function BackToLife({ simId }: { simId: string }) {
  if (!lifeInProgress(useSession(simId))) return null;
  return (
    <Link to={`/sim/${simId}/you`} className="back-to-life">
      Back to my life
    </Link>
  );
}
