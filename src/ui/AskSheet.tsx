/* The question before something of a life is lost: what goes, and two ways on. */
import type { ReactNode } from 'react';
import { Sheet } from './Sheet';
import './AskSheet.css';

type Props = {
  /** What is about to happen, also on the button that does it: "Start a new life". */
  what: string;
  onGo: () => void;
  onClose: () => void;
  children: ReactNode;
};

export const NOT_SAVED = 'It is not saved anywhere, so it cannot be brought back.';

export function AskSheet({ what, onGo, onClose, children }: Props) {
  return (
    <Sheet title={`${what}?`} onClose={onClose}>
      <div className="ask">{children}</div>
      <div className="ask__buttons">
        <button type="button" className="ask__go" onClick={onGo}>{what}</button>
        <button type="button" onClick={onClose}>Keep my life as it is</button>
      </div>
    </Sheet>
  );
}
