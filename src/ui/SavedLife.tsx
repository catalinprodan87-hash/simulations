/*
 * The life saved on this device, offered where no life is in memory: the simulation's page and the game's first page.
 * It shows the future and the year only, nothing about the person: anyone at this browser sees this page.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { readSaved } from '../life/saved';
import { forgetLife, lifeInProgress, openSaved, useSession } from '../life/session';
import { worldName } from './worldName';
import { LAST_YEAR, type FutureId } from '../data/years';
import { AskSheet } from './AskSheet';
import './SavedLife.css';

export function ForgetSheet({ onForget, onClose }: { onForget: () => void; onClose: () => void }) {
  return (
    <AskSheet what="Forget the saved life" keep="Keep the saved life" onGo={onForget} onClose={onClose}>
      <p>It is removed from this browser and cannot be brought back.</p>
    </AskSheet>
  );
}

type Props = { simId: string; futures: readonly { id: FutureId; title: string }[]; onOpened?: () => void };

export function SavedLife({ simId, futures, onOpened }: Props) {
  const session = useSession(simId);
  const [asked, setAsked] = useState(false);
  const id = useId();
  // What asked is gone with the saved life, so the page's heading takes the focus.
  const forgotten = useRef(false);
  useEffect(() => {
    if (!forgotten.current) return;
    forgotten.current = false;
    document.querySelector<HTMLElement>('h1')?.focus();
  });
  const saved = readSaved(simId);
  if (lifeInProgress(session) || saved === null) return null;
  const go = () => {
    // Read again: another tab may have written since this page was drawn.
    const now = readSaved(simId);
    if (now === null || now === 'broken') return;
    openSaved(simId, now);
    onOpened?.();
  };
  return (
    <div className="saved">
      {saved === 'broken' ? (
        <p>The saved life cannot be read.</p>
      ) : (
        <>
          <button type="button" className="saved__go" aria-describedby={`${id}-where`} onClick={go}>Go on with your saved life</button>
          <p id={`${id}-where`}>
            {saved.year === LAST_YEAR ? 'You reached' : 'You are in'} {saved.year}, in {worldName(futures, saved.future)}.
          </p>
          {Object.keys(session.draft).length > 0 && <p>Going on with it drops the answers you have given for a new life.</p>}
        </>
      )}
      <button type="button" className="saved__forget" onClick={() => setAsked(true)}>Forget the saved life</button>
      {asked && (
        <ForgetSheet
          onClose={() => setAsked(false)}
          onForget={() => {
            forgotten.current = true;
            setAsked(false);
            forgetLife(simId);
          }}
        />
      )}
    </div>
  );
}
