/*
 * The start of a life: the welcome page, the questions one at a time, and the choice of a future. Everything answered
 * lives in the session, so leaving (also with the browser's Back button) and coming back loses nothing.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { newSeed } from '../../life/luck';
import { beginLife, updateSession, useSession } from '../../life/session';
import type { LifeContext } from '../../life/types';
import type { FutureId, SimulationData } from '../../data/schema';
import { YEARS } from '../../data/schema';
import { SavedLife } from '../SavedLife';
import { QuestionScreen } from './QuestionScreen';
import { FutureChoice } from './FutureChoice';
import { QUESTIONS, answered, asked, toCharacter, type Draft, type QuestionId } from './questions';
import { randomCharacter } from './randomCharacter';
import './Create.css';

export { QUESTIONS } from './questions';
export { randomCharacter } from './randomCharacter';

const indexOf = (id: QuestionId) => QUESTIONS.findIndex((q) => q.id === id);
const firstOpen = (d: Draft): QuestionId => asked(d).find((q) => !answered(d, q.id))?.id ?? 'matters';

type Props = {
  simId: string;
  sim: SimulationData;
  /** The numbers of 2026, which are the same in all three futures: the context of any of them. */
  ctx: LifeContext;
};

export function Create({ simId, sim, ctx }: Props) {
  const s = useSession(simId);
  const heading = useRef<HTMLHeadingElement>(null);

  // A new screen starts at the top, with its heading focused. On first arrival the app's own page handling does that.
  const screen = `${s.stage}/${s.stage === 'questions' ? s.question : ''}`;
  const shown = useRef(screen);
  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    document.documentElement.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [screen]);

  // A list of what matters, even an empty one, records that the last question has been seen.
  const goTo = (id: QuestionId, draft: Draft = s.draft) =>
    updateSession(simId, {
      stage: 'questions',
      question: indexOf(id),
      draft: id === 'matters' ? { ...draft, matters: draft.matters ?? [] } : draft,
    });

  if (s.stage === 'start') {
    return (
      <Welcome
        sim={sim}
        simId={simId}
        heading={heading}
        hasDraft={Object.keys(s.draft).length > 0}
        onCreate={() => goTo('gender', {})}
        onSurprise={() => goTo('matters', { ...randomCharacter(ctx), surprised: true })}
        onContinue={() => goTo(firstOpen(s.draft))}
      />
    );
  }

  if (s.stage === 'questions') {
    const list = asked(s.draft);
    const at = Math.max(0, list.findIndex((q) => indexOf(q.id) >= s.question));
    const question = list[at];
    return (
      <QuestionScreen
        key={question.id}
        sim={sim}
        ctx={ctx}
        question={question}
        number={at + 1}
        total={list.length}
        draft={s.draft}
        heading={heading}
        onDraft={(draft) => updateSession(simId, { draft })}
        onAnswer={(draft) => {
          // Someone who has been to the last question is changing one answer: go back there, unless more is now needed.
          const after = asked(draft);
          const next = draft.matters ? firstOpen(draft) : after[after.findIndex((q) => q.id === question.id) + 1].id;
          goTo(next, draft);
        }}
        onChange={(id) => goTo(id)}
        onDone={() => (toCharacter(s.draft) ? updateSession(simId, { stage: 'futures' }) : goTo(firstOpen(s.draft)))}
        onBack={() => (at === 0 ? updateSession(simId, { stage: 'start' }) : goTo(list[at - 1].id))}
      />
    );
  }

  if (s.stage === 'futures') {
    return (
      <FutureChoice
        sim={sim}
        heading={heading}
        onBack={() => goTo('matters')}
        onChoose={(future: FutureId) => {
          const character = toCharacter(s.draft);
          if (character) beginLife(simId, { character, seed: newSeed() }, future);
          else goTo(firstOpen(s.draft));
        }}
      />
    );
  }

  return null;
}

type WelcomeProps = {
  sim: SimulationData;
  simId: string;
  heading: RefObject<HTMLHeadingElement>;
  hasDraft: boolean;
  onCreate: () => void;
  onSurprise: () => void;
  onContinue: () => void;
};

function Welcome({ sim, simId, heading, hasDraft, onCreate, onSurprise, onContinue }: WelcomeProps) {
  return (
    <main className="create create--welcome">
      <Link to={`/sim/${simId}`} className="create__link">
        Back to {sim.manifest.title}
      </Link>
      <h1 className="create__title" ref={heading} tabIndex={-1}>
        Your 2040
      </h1>
      <p className="create__lead">
        Live 2026 to 2040 in Bucharest. The world changes around you. Change your own life too, if you want.
      </p>
      {/* The years ahead, one mark each; you stand at the first. */}
      <div className="create__years" aria-hidden="true">
        <div className="create__ticks">
          {YEARS.map((y) => (
            <i key={y} />
          ))}
        </div>
        <span className="create__you">2026, you</span>
        <span>2040</span>
      </div>
      <div className="create__actions">
        {hasDraft && (
          <button type="button" className="create__go" onClick={onContinue}>
            Continue where you were
          </button>
        )}
        <button type="button" className={hasDraft ? 'create__option create__option--centre' : 'create__go'} onClick={onCreate}>
          Create your character
        </button>
        <button type="button" className="create__option create__option--centre" onClick={onSurprise}>
          Surprise me with a character
        </button>
      </div>
      <SavedLife simId={simId} futures={sim.manifest.futures} />
      <div className="create__small">
        <p>
          This is a possible life, not a prediction or advice. Good choices can end badly and bad ones well, as often as the
          data says.
        </p>
        <p>You choose where you live from six neighbourhoods, one in each sector.</p>
        <p>Nothing you enter is sent anywhere. It is gone when you close or reload the page, unless you choose to save the life on this device.</p>
      </div>
    </main>
  );
}
