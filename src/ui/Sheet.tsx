import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import './Panel.css';

const FOCUSABLE =
  'a[href], area[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, iframe, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

// Shared by every open sheet: the first saves the body's overflow, the last restores it.
let locks = 0;
let savedOverflow = '';
/** Open sheets, the one on top last: only that one answers the keyboard. */
const stack: object[] = [];
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** True while any modal sheet is open: things behind it (the map's moving crowd) can rest. */
export function useSheetOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    () => locks > 0,
    () => false,
  );
}

/** A modal sheet: focus moves in, Tab stays inside, Escape or Close shuts it, focus returns to the opener. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // Keep the latest onClose without re-subscribing the key handler on every render.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    dialog?.focus();
    if (locks++ === 0) {
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    notify();
    const me = {};
    stack.push(me);
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape') return closeRef.current();
      if (e.key !== 'Tab' || !dialog) return;
      // Keep Tab inside the dialog.
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(me), 1);
      if (--locks === 0) document.body.style.overflow = savedOverflow;
      notify();
      if (opener && opener.isConnected) opener.focus();
    };
  }, []);

  // In document.body, so no parent (the phone's inert bottom sheet, a stacking context) can hide or clip the dialog.
  return createPortal(
    <div className="sheet__backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet__head">
          <h3 className="sheet__title">{title}</h3>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
