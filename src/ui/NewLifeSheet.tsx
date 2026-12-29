/* The question before a life is thrown away: what is lost, and two ways on. */
import type { LifeSession } from '../life/session';
import { Sheet } from './Sheet';
import './SimEntry.css';

export function NewLifeSheet({ session, onStart, onClose }: { session: LifeSession; onStart: () => void; onClose: () => void }) {
  const changes = Object.keys(session.choices).length;
  const lost = [
    'your character',
    session.stage === 'end' ? `the story of your life up to ${session.year}` : `the years up to ${session.year}`,
    ...(changes ? [`your ${changes === 1 ? 'change' : `${changes} changes`}`] : []),
    ...(Object.keys(session.notes).length ? ['what you wrote'] : []),
  ];
  return (
    <Sheet title="Start a new life?" onClose={onClose}>
      <p>
        You will lose this life: {lost.slice(0, -1).join(', ')} and {lost[lost.length - 1]}. It is not saved anywhere, so it cannot
        be brought back.
      </p>
      <div className="entry__ask">
        <button type="button" className="entry__again" onClick={onStart}>Start a new life</button>
        <button type="button" className="entry__again" onClick={onClose}>Keep my life as it is</button>
      </div>
    </Sheet>
  );
}
