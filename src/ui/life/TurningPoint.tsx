/*
 * A turning point: what happened, the question, and every answer with what it takes and what is known of what it changes. None is marked
 * as right and none is chosen beforehand. An answer can be changed until the year is left, and the year can be left without one.
 */
import { useId, type ReactNode } from 'react';
import { momentOf, type Answers, type AskKey } from '../../life/moments';
import { namesOf } from '../../life/peopleWords';
import { setAnswer } from '../../life/session';
import type { Ask, LifeContext, Names, YearRecord } from '../../life/types';
import { splitSentences } from '../narration';
import { HelpLine } from './HelpLine';
import { Told } from './ReadAloud';
import type { WhereAsked } from './Where';
import { WhyButton, whyOf } from './Why';
import { answerIn, answerWhere, askTitle, tellAsk } from './turningWords';
import './TurningPoint.css';

type Props = {
  simId: string;
  ask: Ask;
  record: YearRecord;
  /** What was answered in this year. */
  answers: Answers | undefined;
  ctx: LifeContext;
  names: Names;
  /** A year already lived: nothing can be changed. */
  past: boolean;
  onWhere: (asked: WhereAsked) => void;
  onAsk: (key: AskKey) => void;
  /** Read aloud, which sentence of `askLines` it is at, and whether names are among them. */
  tools: ReactNode;
  speaking?: number;
  typedAloud: boolean;
};

export function TurningPoint({ simId, ask, record, answers, ctx, names, past, onWhere, onAsk, tools, speaking, typedAloud }: Props) {
  const id = useId();
  const { view } = record;
  const { year } = view;
  const told = tellAsk(ask, record, ctx);
  const { event } = told;
  const given = answerIn(ask, answers);
  const { help } = momentOf(ask.moment);
  const who = namesOf(event?.who, names);
  const why = event ? whyOf(event, year) : [];
  /** The place of each text among all that is read. */
  let at = 0;
  const say = (text: string) => {
    const first = at;
    at += splitSentences(text).length;
    return <Told text={text} speaking={speaking === undefined ? undefined : speaking - first} />;
  };
  return (
    <section className="turn" aria-labelledby={id}>
      <h2 className="game__h2" id={id} tabIndex={-1}>{say(told.title)}</h2>
      {tools}
      {event && (
        <div className="turn__event">
          <p>{who && <><span className="event__who">{typedAloud ? say(who) : who}</span>{' '}</>}{say(event.text)}</p>
          {why.length > 0 && <WhyButton asked={why} about={event.text} onWhere={onWhere} />}
        </div>
      )}
      <h3 className="turn__question">{say(told.question)}</h3>
      <ul className="turn__answers" role="list" aria-label={told.question}>
        {told.answers.map(({ answer, takes, known, not }) => {
          const chosen = given?.id === answer.id;
          const words = `${id}-${answer.id}`;
          const title = say(answer.title);
          const what = say(answer.what);
          return (
            <li key={answer.id} className="turn__answer" data-chosen={chosen || undefined} data-no={not !== undefined || undefined}>
              {not !== undefined || past ? (
                <p className="turn__title">{title}{chosen && <span className="turn__mark">You decided this</span>}</p>
              ) : (
                <button type="button" className="turn__title" aria-pressed={chosen} aria-describedby={words} onClick={() => setAnswer(simId, year, ask.key, chosen ? undefined : answer.id)}>
                  <span>{title}</span><span className="turn__mark" aria-hidden="true">{chosen ? 'Chosen' : 'Choose'}</span>
                </button>
              )}
              <div className="turn__words">
                <div id={words}>
                  <p>{what}</p>
                  {not !== undefined ? <p><strong>{say(`Not possible: ${not}`)}</strong></p> : (
                    <>
                      <p>{say(takes)}</p>
                      <p>{say(known)}</p>
                    </>
                  )}
                </div>
                {not === undefined && (
                  <button type="button" className="game__link" onClick={() => onWhere(answerWhere(ask.moment, answer, view, ctx))}>
                    Where does this come from? <span className="visually-hidden">{answer.title}</span>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="game__small">{say(told.without)}</p>
      <p role="status">
        {past ? `${given ? '' : 'You did not decide. '}You are looking back, so nothing can be changed here.`
          : given ? `You decided: “${given.title}”. You can change it or take it back until you go on to ${year + 1}.` : 'Not decided yet.'}
      </p>
      {help && <HelpLine id={help} speaking={speaking === undefined ? undefined : speaking - at} />}
      <AskButtons record={record} answers={answers} past={past} but={ask.key} onAsk={onAsk} />
    </section>
  );
}

type ButtonsProps = { record: YearRecord; answers: Answers | undefined; past: boolean; /** The one on show already. */ but?: AskKey; onAsk: (key: AskKey) => void };

/** A way to each decision of the year, with what was decided. */
export function AskButtons({ record: { asks = [], view }, answers, past, but, onAsk }: ButtonsProps) {
  const others = asks.filter((a) => a.key !== but);
  if (others.length === 0) return null;
  return (
    <div className="turn__ways">
      {others.map((ask) => {
        const given = answerIn(ask, answers);
        return (
          <button key={ask.key} type="button" className="turn__way" data-ask={ask.key} data-decided={given !== undefined || undefined} onClick={() => onAsk(ask.key)}>
            <span>
              <small>{given ? 'You decided' : past ? 'You did not decide' : but ? 'Also to decide' : 'To decide'}:</small>{' '}
              <strong>{askTitle(ask, view.people)}</strong>{given && <> “{given.title}”</>}
            </span>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5.5 2.5 11 8l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.4" /></svg>
          </button>
        );
      })}
    </div>
  );
}
