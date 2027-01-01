/* The question before a whole life is lost. */
import { YEARS } from '../data/years';
import { chosenIn } from '../life/choices';
import { hasSaved, isSaving } from '../life/saved';
import type { LifeSession } from '../life/session';
import { AskSheet, NOT_SAVED } from './AskSheet';

type Props = { simId: string; session: LifeSession; onStart: () => void; onClose: () => void };

export function NewLifeSheet({ simId, session, onStart, onClose }: Props) {
  // Starting a new life never touches what is saved: it says whether this life is there, and what stays.
  const kept = isSaving(simId) && !session.saveFailed;
  const changes = YEARS.reduce((n, y) => n + chosenIn(session.choices, y).length, 0);
  const lost = [
    'your character',
    session.stage === 'end' ? `the story of your life up to ${session.year}` : `the years up to ${session.year}`,
    ...(changes ? [`your ${changes === 1 ? 'change' : `${changes} changes`}`] : []),
    ...(Object.keys(session.notes).length ? ['what you wrote'] : []),
  ];
  return (
    <AskSheet what="Start a new life" onGo={onStart} onClose={onClose}>
      {kept ? (
        <p>This life is saved on this device. It stays there, and you can go on with it, until you save another one or forget it.</p>
      ) : (
        <>
          <p>
            You will lose this life: {lost.slice(0, -1).join(', ')} and {lost[lost.length - 1]}.{' '}
            {session.saveFailed ? 'As it is now it is not saved, so it cannot be brought back.' : NOT_SAVED}
          </p>
          {hasSaved(simId) && <p>The life saved on this device stays there until you save another one or forget it.</p>}
        </>
      )}
    </AskSheet>
  );
}
