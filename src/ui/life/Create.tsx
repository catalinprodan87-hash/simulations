/*
 * The start of a life: the welcome page, the questions one at a time in six chapters, and the choice of a future. Everything answered
 * lives in the session, so leaving (also with the browser's Back button) and coming back loses nothing.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { newSeed } from '../../life/luck';
import { beginLife, updateSession, useSession } from '../../life/session';
import type { LifeContext, WorldId } from '../../life/types';
import type { SimulationData } from '../../data/schema';
import { YEARS } from '../../data/schema';
import { SavedLife } from '../SavedLife';
import { QuestionScreen } from './QuestionScreen';
import { FutureChoice } from './FutureChoice';
import { ChapterPage } from './ChapterPage';
import { CHAPTERS, QUESTIONS, STEPS, answered, asked, chapterOf, steps, toCharacter, withChapter, withoutChapter, type Draft, type QuestionId, type StepId } from './questions';
import { randomCharacter } from './randomCharacter';
import './Create.css';

export { QUESTIONS } from './questions';
export { randomCharacter } from './randomCharacter';

const indexOf = (id: StepId) => STEPS.indexOf(id);
/** The first question without an answer; a chapter that has not been started begins with its own page. */
function firstOpen(d: Draft): StepId {
  const open = asked(d).find((q) => !answered(d, q.id))?.id;
  const chapter = open && chapterOf(open);
  // The two pages after the chapters belong to none.
  if (!chapter) return open ?? 'matters';
  const first = asked(d).find((q) => chapterOf(q.id) === chapter)!.id;
  return first === open && !d.matters ? chapter.id : open;
}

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
  const goTo = (id: StepId, draft: Draft = s.draft) => {
    const { editing: _editing, ...seen } = draft;
    updateSession(simId, { stage: 'questions', question: indexOf(id), draft: id === 'matters' ? { ...seen, matters: draft.matters ?? [] } : draft });
  };

  if (s.stage === 'start') {
    return (
      <Welcome
        sim={sim}
        simId={simId}
        heading={heading}
        hasDraft={Object.keys(s.draft).length > 0}
        onCreate={() => goTo('you', {})}
        onSurprise={() => goTo('matters', { ...randomCharacter(ctx), surprised: true })}
        onContinue={() => goTo(firstOpen(s.draft))}
      />
    );
  }

  if (s.stage === 'questions') {
    const draft: Draft = s.draft;
    const list = steps(draft);
    const at = Math.max(0, list.findIndex((id) => indexOf(id) >= s.question));
    const id = list[at];
    const after = (d: Draft): StepId => steps(d).find((step) => indexOf(step) > indexOf(id)) ?? 'matters';
    const onBack = () => {
      const { editing } = draft;
      if (editing === id) return goTo('matters');
      if (at === 0) return updateSession(simId, { stage: 'start' });
      const before = list[at - 1];
      // A question that a changed answer brought along leads back to that answer.
      const near = !editing || (chapterOf(before) === chapterOf(editing) && indexOf(before) >= indexOf(editing));
      goTo(near ? before : editing);
    };
    // Someone who has been to the last question is changing one answer: go back there, unless more is now needed.
    const onward = (d: Draft) => goTo(d.matters ? firstOpen(d) : after(d), d);

    const page = CHAPTERS.find((c) => c.id === id);
    if (page) {
      return (
        <ChapterPage
          key={id}
          chapter={page}
          draft={draft}
          heading={heading}
          onStart={() => {
            const whole = withChapter(draft, page.id);
            goTo(after(whole), whole);
          }}
          onSkip={() => onward(withoutChapter(draft, page.id))}
          onBack={onBack}
        />
      );
    }
    const question = QUESTIONS.find((q) => q.id === id)!;
    const chapter = asked(draft).filter((q) => chapterOf(q.id) === chapterOf(question.id));
    return (
      <QuestionScreen
        key={id}
        sim={sim}
        ctx={ctx}
        question={question}
        number={chapter.indexOf(question) + 1}
        total={chapter.length}
        draft={draft}
        heading={heading}
        onDraft={(d) => updateSession(simId, { draft: d })}
        onAnswer={onward}
        onChange={(changed: QuestionId) => goTo(changed, { ...draft, editing: changed })}
        onDone={() => (toCharacter(draft) ? updateSession(simId, { stage: 'futures' }) : goTo(firstOpen(draft)))}
        onBack={onBack}
      />
    );
  }

  if (s.stage === 'futures') {
    return (
      <FutureChoice
        sim={sim}
        heading={heading}
        onBack={() => goTo('matters')}
        onChoose={(future: WorldId) => {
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
        <p>You answer questions in six short chapters, and can skip most of them. You choose where you live from six neighbourhoods, one in each sector.</p>
        <p>
          You are not asked about ethnicity, religion or politics. The odds in the game therefore do not know about them, and what
          discrimination does to a life is missing.
        </p>
        <p>Nothing you enter is sent anywhere. It is gone when you close or reload the page, unless you choose to save the life on this device.</p>
      </div>
    </main>
  );
}
