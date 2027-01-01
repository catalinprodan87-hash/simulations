/* The first page of a chapter: what its answers change, how many questions it has, what skipping means and where the answers stay. */
import type { RefObject } from 'react';
import { CHANCES, type Chance } from '../../life/factors';
import { ProgressBar, chapterCount } from './QuestionScreen';
import { CHAPTERS, isOptional, questionCount, said, type Chapter, type Draft } from './questions';

const CHANCE_WORDS: Partial<Record<Chance, string>> = {
  loseJob: 'losing your job',
  findJob: 'finding work when you have none',
  ill: 'getting a long-lasting illness',
  die: 'dying',
  separate: 'separating from a partner',
  study: 'a child of yours studying after school',
};

/** The chances the answers of this chapter move, from the table the game itself uses. */
export const chancesMoved = ({ factors }: Chapter): string[] =>
  (Object.keys(CHANCES) as Chance[]).filter((c) => factors.some((f) => (CHANCES[c].factors as readonly string[]).includes(f))).flatMap((c) => CHANCE_WORDS[c] ?? []);

type Props = {
  chapter: Chapter;
  draft: Draft;
  heading: RefObject<HTMLHeadingElement>;
  onStart: () => void;
  onSkip: () => void;
  onBack: () => void;
};

export function ChapterPage({ chapter, draft, heading, onStart, onSkip, onBack }: Props) {
  const moved = chancesMoved(chapter);
  const { least, most } = questionCount(draft, chapter);
  const canSkip = chapter.questions.some((q) => isOptional(q.id));
  const clears = chapter.questions.filter((q) => said(draft, q.id)).length;
  return (
    <main className="create">
      <ProgressBar count={chapterCount(chapter)} onBack={onBack} done={CHAPTERS.indexOf(chapter)} part={0} />
      <h1 className="create__question" ref={heading} tabIndex={-1} aria-describedby="create-count">
        {chapter.title}
      </h1>
      <p className="create__hint">
        {least === most ? `${most} ${most === 1 ? 'question' : 'questions'}.` : `${least} to ${most} questions, depending on your answers.`}
      </p>
      <section className="create__moves" aria-labelledby="create-moves">
        <h2 className="create__sub" id="create-moves">
          What these answers change
        </h2>
        {moved.length > 0 && (
          <>
            <p>Your chances of:</p>
            <ul>
              {moved.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </>
        )}
        <p>{chapter.also}</p>
      </section>
      {chapter.needs && <p>{chapter.needs}</p>}
      {canSkip && <p>You can skip {chapter.needs ? 'the others' : 'any of them'}. The game then uses the average of people like you. {chapter.apart}</p>}
      <p>Your answers stay on this device, in memory only, unless you choose to save the life.</p>
      <div className="create__actions">
        <button type="button" className="create__go" onClick={onStart}>
          Start this chapter
        </button>
        {canSkip && (
          <button type="button" className="create__option create__option--centre" onClick={onSkip}>
            Skip this chapter
          </button>
        )}
      </div>
      {clears > 0 && <p className="create__note">You have answered {clears === 1 ? 'one question' : `${clears} questions`} here that can be skipped. “Skip this chapter” clears {clears === 1 ? 'that answer' : 'those answers'} too.</p>}
      {canSkip && chapter.needs && <p className="create__note">After “Skip this chapter” you are still asked what the game needs.</p>}
    </main>
  );
}
