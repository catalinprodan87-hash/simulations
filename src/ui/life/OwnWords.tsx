/* The reader's own words: shown back before they count, or kept for the story while the numbers stay the same. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { actionCosts, actionTitle, actionWhy, type ActionOption } from '../../life/actions';
import { isMove, type ActionId } from '../../life/numbers';
import type { Ref } from '../../life/types';
import { MAX_WISH, readIf, readWish, soundsLikeHarm, tidy } from '../../life/readWish';
import { Costs, NotCounted, Notes, OwnersMoney, ResultOf, Trip, WhereOf, forChange, type YearOf } from './ChangeCard';
import { useTried } from './changeResults';

/** 112 is the emergency number. depreHUB: free, confidential, day and night, as findahelpline.com lists it (seen in a web search, 29 Dec 2026). */
const Help = () => (
  <>
    <p>
      This is only a game and will not calculate this, but real help exists: if you or someone near you may be in danger, in Romania call <a href="tel:112">112</a>.
    </p>
    <p>
      To talk to someone at any hour: depreHUB, <a href="tel:+40374456420">0374 456 420</a>.
    </p>
  </>
);

type Reply = { kind: 'understood'; id: ActionId; text: string } | { kind: 'chosen'; id: ActionId } | { kind: 'kept'; why: string } | { kind: 'replace'; text: string; why: string } | { kind: 'harm' };

type Props = { of: YearOf; options: ActionOption[]; note?: string; onNote: (text: string | null) => void };

export function OwnWords({ of, options, note, onNote }: Props) {
  const [text, setText] = useState('');
  const [reply, setReply] = useState<Reply>();
  const input = useRef<HTMLInputElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reply) answer.current?.focus();
  }, [reply]);

  const keep = (words: string, why: string, sure = false) => {
    // There is one note a year: the one that stands there is not taken away without a word.
    if (note && note !== words && !sure) return setReply({ kind: 'replace', text: words, why });
    onNote(words);
    setText('');
    setReply({ kind: 'kept', why });
  };

  function read(e: FormEvent) {
    e.preventDefault();
    const words = tidy(text);
    if (!words) return input.current?.focus();
    if (soundsLikeHarm(words)) {
      setText('');
      return setReply({ kind: 'harm' });
    }
    // "What if ..." asks what follows; it changes nothing and is not kept.
    const asked = readIf(words, of.year);
    if (asked && of.onAndIf) {
      setText('');
      setReply(undefined);
      return of.onAndIf(asked);
    }
    const id = readWish(words, of.view.home.place);
    // Chosen already: that is said, and nothing is asked twice.
    if (id && of.chosen.includes(id)) {
      setText('');
      return setReply({ kind: 'chosen', id });
    }
    // A change the research could not support is not among the options: for that one there is no data.
    if (id && options.some((o) => o.id === id)) return setReply({ kind: 'understood', id, text: words });
    keep(words, id ? 'The numbers stay the same, because the game has no data to calculate this.' : 'The numbers stay the same: the game did not recognise this as something it can calculate.');
  }

  return (
    <div className="own">
      <form className="own__form" onSubmit={read}>
        <label htmlFor="own-words">What would you change in {of.year}?</label>
        <input id="own-words" ref={input} type="text" value={text} maxLength={MAX_WISH} autoComplete="off" spellCheck={false} aria-describedby="own-hint"
          onChange={(e) => {
            setText(e.target.value);
            if (reply) setReply(undefined);
          }} />
        <p id="own-hint" className="change__small">In English or Romanian, up to {MAX_WISH} characters. It is not sent anywhere.</p>
        <button type="submit" className="change__choose">Continue</button>
      </form>

      <div ref={answer} tabIndex={-1} className="own__reply">
        {reply?.kind === 'harm' && <Help />}
        {reply?.kind === 'understood' && (
          <Understood id={reply.id} of={forChange(of, reply.id)} {...options.find((o) => o.id === reply.id)}
            onYes={() => {
              of.onChoose(reply.id);
              setText('');
              setReply({ kind: 'chosen', id: reply.id });
            }}
            onNo={(why) => keep(reply.text, why)} />
        )}
        {reply?.kind === 'chosen' && of.chosen.includes(reply.id) && <p><strong>{actionTitle(reply.id, forChange(of, reply.id).view)}</strong>: chosen, starts next year.</p>}
        {reply?.kind === 'replace' && (
          <>
            <p>There is one note a year. For {of.year} you wrote: “{note}”. The new one would take its place: “{reply.text}”.</p>
            <div className="change__buttons">
              <button type="button" className="change__choose" onClick={() => keep(reply.text, reply.why, true)}>Replace it</button>
              <button type="button" className="change__choose" onClick={() => {
                setReply(undefined);
                input.current?.focus();
              }}>Keep the old one</button>
            </div>
          </>
        )}
        {note && reply?.kind !== 'replace' && (
          <div className="own__note">
            <p>In your story for {of.year}: “{note}”</p>
            <p>{reply?.kind === 'kept' ? reply.why : 'The numbers stay the same.'}</p>
            <button type="button" className="change__link"
              onClick={() => {
                onNote(null);
                setReply(undefined);
                input.current?.focus();
              }}>
              Take it out of the story
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Understood({ id, of, reason, saving, reasonRefs, onYes, onNo }: { id: ActionId; of: YearOf; reason?: string; saving?: string; reasonRefs?: Ref[]; onYes: () => void; onNo: (why: string) => void }) {
  const [answer, again] = useTried(of, of.future, id, reason === undefined);
  const ctx = of.contexts[of.future];
  return (
    <>
      <p>Understood as: <strong>{actionTitle(id, of.view)}</strong></p>
      {reason !== undefined ? (
        <>
          <p>Not possible this year: {reason} {saving}</p>
          <WhereOf id={id} of={of} refs={reasonRefs} />
          <button type="button" className="change__choose" onClick={() => onNo('The numbers stay the same, because it is not possible this year.')}>Keep it only in the story</button>
        </>
      ) : (
        <>
          <p><Costs id={id} of={of} /></p>
          <Trip id={id} of={of} />
          {isMove(id) && <NotCounted />}
          <Notes id={id} of={of} />
          <ResultOf answer={answer} again={again} />
          {answer && 'value' in answer && <OwnersMoney id={id} of={of} wealth={answer.value.wealth} />}
          <WhereOf id={id} of={of} refs={[...actionCosts(id, of.view, ctx).refs, ...(isMove(id) ? actionWhy(id, of.view, ctx, of.year).refs : [])]} />
          <div className="change__buttons">
            <button type="button" className="change__choose" onClick={onYes}>Yes, choose this</button>
            <button type="button" className="change__choose" onClick={() => onNo('The numbers stay the same, because you kept it only in the story.')}>No, only in the story</button>
          </div>
        </>
      )}
    </>
  );
}
