/* The question before a whole life is lost. */
import type { LifeSession } from '../life/session';
import { AskSheet, NOT_SAVED } from './AskSheet';

export function NewLifeSheet({ session, onStart, onClose }: { session: LifeSession; onStart: () => void; onClose: () => void }) {
  const changes = Object.keys(session.choices).length;
  const lost = [
    'your character',
    session.stage === 'end' ? `the story of your life up to ${session.year}` : `the years up to ${session.year}`,
    ...(changes ? [`your ${changes === 1 ? 'change' : `${changes} changes`}`] : []),
    ...(Object.keys(session.notes).length ? ['what you wrote'] : []),
  ];
  return (
    <AskSheet what="Start a new life" onGo={onStart} onClose={onClose}>
      <p>You will lose this life: {lost.slice(0, -1).join(', ')} and {lost[lost.length - 1]}. {NOT_SAVED}</p>
    </AskSheet>
  );
}
