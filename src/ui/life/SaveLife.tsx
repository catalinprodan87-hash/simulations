/* Saving the life on this device, from inside the game: the button and what it keeps, how it stands, and forgetting it again. */
import { useId, useRef, useState } from 'react';
import { hasSaved, isSaving, numbersOf } from '../../life/saved';
import { forgetLife, keepLife, useSession } from '../../life/session';
import { NOT_SAVED } from '../AskSheet';
import { ForgetSheet } from '../SavedLife';

const NOT_WRITTEN = 'This life is not saved: the browser did not let the app write it to this device.';
const CHANGED_ELSEWHERE = 'This life is no longer being saved: the saved life was changed in another tab.';

/** On the card of the year: a life that was being saved and is not any more. Always there, so that a change of it is read out. */
export function SaveTrouble({ simId }: { simId: string }) {
  const { saveFailed, savedElsewhere } = useSession(simId);
  return <p className="year__save" aria-live="polite" aria-atomic="true">{saveFailed ? NOT_WRITTEN : savedElsewhere && !isSaving(simId) && CHANGED_ELSEWHERE}</p>;
}

export function SaveLife({ simId, className }: { simId: string; className?: string }) {
  const { saveFailed, savedElsewhere } = useSession(simId);
  const [asked, setAsked] = useState(false);
  const main = useRef<HTMLButtonElement>(null);
  const id = useId();
  const saving = isSaving(simId);
  const there = hasSaved(simId);
  // Something is saved that this life is not being written to.
  const other = there && !saving;
  return (
    <section className={className} aria-labelledby={id}>
      <h2 className="game__h2" id={id}>Keep this life</h2>
      {/* Always here, so that a change of it is read out. Not a "status": the year's own is the one of these screens. */}
      <p aria-live="polite" aria-atomic="true">
        {saveFailed
          ? `${NOT_WRITTEN}${there ? ' What was saved before is still there.' : ''}`
          : saving ? 'Saved on this device'
          : savedElsewhere && CHANGED_ELSEWHERE}
      </p>
      <p className="game__small" id={`${id}-what`}>
        {saving
          ? 'Each change is saved by itself. A replay takes the place of what was saved. Anyone using this browser can open it.'
          : 'Saving keeps your answers, including health and family if you gave them, your changes and words, names, the future and the year. They stay in this browser and are sent nowhere. Anyone using this browser can open it. Each later change is then saved by itself.'}
      </p>
      {other && !saveFailed && <p>A life is already saved on this device. Saving this one replaces it.</p>}
      <button type="button" ref={main} className="game__other" aria-describedby={`${id}-what`} onClick={() => (saving ? forgetLife(simId) : keepLife(simId))}>
        {saving ? 'Forget the saved life' : 'Save this life on this device'}
      </button>
      {other && (
        <button type="button" className="game__link" onClick={() => setAsked(true)}>Forget the saved life</button>
      )}
      {asked && (
        <ForgetSheet
          onClose={() => setAsked(false)}
          onForget={() => {
            setAsked(false);
            forgetLife(simId);
            // The button that asked goes away with the saved life.
            setTimeout(() => main.current?.focus());
          }}
        />
      )}
    </section>
  );
}

/** Said when a saved life was calculated from other numbers than the app has now. */
export function NumbersChanged({ simId }: { simId: string }) {
  const { from, future, namesDropped } = useSession(simId);
  const now = future && numbersOf(simId, future);
  if (!from || !now || from === now) return null;
  return (
    <p>
      The app’s numbers have changed since this life was saved, so some years may differ from what you saw.
      {namesDropped && ' The names of people who came into it after 2026 were not kept, because others may have come instead.'}
    </p>
  );
}

/** What becomes of what is dropped when a life goes back to an earlier year. */
export function GoneForGood({ simId }: { simId: string }) {
  const { saveFailed } = useSession(simId);
  if (!isSaving(simId)) return <p>{NOT_SAVED}</p>;
  return <p>{saveFailed ? 'This life is not saved as it is now, so it cannot be brought back.' : 'The saved life changes with it, so it cannot be brought back.'}</p>;
}
