/* One change the reader can make: why now, what it costs, and how 100 lives went with and without it. */
import { useId, useMemo, useState } from 'react';
import type { FutureId } from '../../data/schema';
import { actionCosts, actionTitle, actionWhy, optionsIn } from '../../life/actions';
import { LITTLE } from '../../life/engine';
import { MATTER_LABELS } from '../../life/meters';
import type { ActionId } from '../../life/numbers';
import type { Ref, Suggestion, Tally } from '../../life/types';
import { eur, numbers } from '../../life/words';
import { futureTone } from '../tone';
import { useTried, type Answered } from './changeResults';
import type { SuggestionsProps } from './Suggestions';

/** What a card needs to know about the year. */
export type YearOf = Omit<SuggestionsProps, 'note' | 'onNote'>;
type Result = Omit<Suggestion, 'id'>;

const PARTS = [
  ['helped', 'closer'],
  ['little', 'same'],
  ['hurt', 'further'],
] as const;

/** 100 parts in three patterns, in the order of the sentence beside it, which says the same in words. */
function Bar({ tally }: { tally: Tally }) {
  return (
    <span className="tally" aria-hidden="true">
      {PARTS.map(([part, look]) => tally[part] > 0 && <i key={part} className={`tally__part is-${look}`} style={{ flexGrow: tally[part] }} />)}
    </span>
  );
}

/** The pattern of a part before its words; it never stays behind at the end of a line. */
function Part({ look, words }: { look: 'closer' | 'same' | 'further'; words: string }) {
  const [first, ...rest] = words.split(' ');
  return (
    <>
      <span className="tally__start">
        <i className={`tally__key is-${look}`} aria-hidden="true" />
        {first}
      </span>{' '}
      {rest.join(' ')}
    </>
  );
}

function TallyWords({ tally: { helped, little, hurt }, short = false }: { tally: Tally; short?: boolean }) {
  return (
    <>
      <Part look="closer" words={short ? `closer in ${helped},` : `closer to what matters in ${helped},`} />{' '}
      <Part look="same" words={short ? `same in ${little},` : `about the same in ${little},`} />{' '}
      <Part look="further" words={short ? `further in ${hurt}` : `further away in ${hurt}.`} />
    </>
  );
}

/** Below this the average says nothing worth a line. */
const LEAST_SAVINGS = 1000;

export function savingsLine(savings: number | undefined): string | null {
  if (savings === undefined || !(Math.abs(savings) >= LEAST_SAVINGS)) return null;
  return `On average about ${eur(savings)} ${savings > 0 ? 'more' : 'less'} saved by 2040.`;
}

export function ResultOf({ answer, again }: { answer: Answered<Result>; again?: () => void }) {
  if (!answer) return <p className="change__result change__result--wait">Trying it on 100 lives like yours…</p>;
  if ('failed' in answer) {
    return (
      <p className="change__result">
        The 100 lives could not be calculated.{' '}
        {again && <button type="button" className="change__link" onClick={again}>Try again</button>}
      </p>
    );
  }
  const { tally, savings } = answer.value;
  const saved = savingsLine(savings);
  return (
    <div className="change__result">
      <p>
        Out of 100 lives like yours: <TallyWords tally={tally} />
      </p>
      <Bar tally={tally} />
      {saved && <p>{saved}</p>}
    </div>
  );
}

/** Why now, what it costs and the result, the same wherever a change is shown. */
export function ChangeFacts({ id, of, answer, again }: { id: ActionId; of: YearOf; answer: Answered<Result>; again?: () => void }) {
  const ctx = of.contexts[of.future];
  return (
    <>
      <p>{actionWhy(id, of.view, ctx, of.year).text}</p>
      <p>
        <strong>What it costs:</strong> {actionCosts(id, of.view, ctx).text}
      </p>
      <ResultOf answer={answer} again={again} />
    </>
  );
}

/** The same change in another future, asked for when the card is opened. */
function InFuture({ id, of, future }: { id: ActionId; of: YearOf; future: FutureId }) {
  const { life, choices, year, contexts, sim } = of;
  const reason = useMemo(
    () => optionsIn(life, contexts[future], choices, year).find((o) => o.id === id)?.reason,
    [life, contexts, future, choices, year, id],
  );
  const [answer] = useTried(of, future, id, reason === undefined);
  const { futures } = sim.manifest;
  return (
    <li>
      <span className="change__of" data-tone={futureTone(futures, future)}>{futures.find((f) => f.id === future)?.title}</span>
      {reason !== undefined ? (
        <span>Not possible there: {reason}</span>
      ) : !answer ? (
        <span className="change__pending">Trying it on 100 lives…</span>
      ) : 'failed' in answer ? (
        <span>The 100 lives could not be calculated.</span>
      ) : (
        <>
          <span><TallyWords tally={answer.value.tally} short /></span>
          <Bar tally={answer.value.tally} />
        </>
      )}
    </li>
  );
}

const unique = (refs: Ref[]) => [...new Map(refs.map((r) => [JSON.stringify(r), r])).values()];

function Details({ id, of, result }: { id: ActionId; of: YearOf; result: Result }) {
  const { life, contexts, future, view, year, sim, onWhere } = of;
  const { matters } = life.character;
  const title = actionTitle(id, view);
  const where = () => {
    const ctx = contexts[future];
    onWhere(title, unique([
      ...actionWhy(id, view, ctx, year).refs, ...actionCosts(id, view, ctx).refs, ...matters.flatMap((m) => numbers(LITTLE[m])),
    ]));
  };
  return (
    <>
      <h4>For each thing that matters to you</h4>
      <ul className="change__list">
        {matters.map((m) => {
          const tally = result.byMatter[m];
          return (
            <li key={m}>
              <span className="change__of">{MATTER_LABELS[m]}</span>
              {tally ? (
                <>
                  <span><TallyWords tally={tally} short /></span>
                  <Bar tally={tally} />
                </>
              ) : (
                <span>Does not apply in any of these 100 lives.</span>
              )}
            </li>
          );
        })}
      </ul>
      <h4>In the other futures</h4>
      <ul className="change__list">
        {sim.manifest.futures.filter((f) => f.id !== future).map((f) => <InFuture key={f.id} id={id} of={of} future={f.id} />)}
      </ul>
      <button type="button" className="change__link" onClick={where}>
        Where does this come from?
      </button>
    </>
  );
}

/** The choose button: pressed while chosen, and pressing it again takes the choice back. */
export function Choose({ title, chosen, onChoose }: { title: string; chosen: boolean; onChoose: () => void }) {
  return (
    <button type="button" className="change__choose" aria-pressed={chosen} onClick={onChoose}>
      {chosen ? 'Chosen' : 'Choose'}
      <span className="visually-hidden">: {title}</span>
    </button>
  );
}

const When = () => <span className="change__when">Starts next year</span>;

function Body({ id, of, answer, again }: { id: ActionId; of: YearOf; answer: Answered<Result>; again?: () => void }) {
  const [more, setMore] = useState(false);
  const moreId = useId();
  const chosen = of.chosen === id;
  const title = actionTitle(id, of.view);
  const result = answer && 'value' in answer ? answer.value : undefined;
  return (
    <div className="change__body">
      <ChangeFacts id={id} of={of} answer={answer} again={again} />
      <div className="change__buttons">
        <Choose title={title} chosen={chosen} onChoose={() => of.onChoose(chosen ? null : id)} />
        <button type="button" className="change__link" aria-expanded={more && !!result} aria-controls={moreId} disabled={!result} onClick={() => setMore(!more)}>
          More about this result<span className="visually-hidden">: {title}</span>
        </button>
      </div>
      <div id={moreId} className="change__more" hidden={!more || !result}>
        {more && result && <Details id={id} of={of} result={result} />}
      </div>
    </div>
  );
}

/** A suggestion: everything but the details is open. */
export function SuggestedChange({ suggestion, of }: { suggestion: Suggestion; of: YearOf }) {
  const { id } = suggestion;
  return (
    <li className="change" data-chosen={of.chosen === id}>
      <h3 className="change__title">
        <span>{actionTitle(id, of.view)}</span> {of.chosen === id && <When />}
      </h3>
      <Body id={id} of={of} answer={{ value: suggestion }} />
    </li>
  );
}

/** One of all the other changes: closed, and tried on the 100 lives when it is opened. */
export function OtherChange({ id, of }: { id: ActionId; of: YearOf }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const [answer, again] = useTried(of, of.future, id, open);
  return (
    <li className="change" data-chosen={of.chosen === id}>
      <h4 className="change__title">
        <button type="button" className="change__open" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}>
          <span>{actionTitle(id, of.view)}</span> {of.chosen === id && <When />}
        </button>
      </h4>
      <div id={bodyId} hidden={!open}>
        {open && <Body id={id} of={of} answer={answer} again={again} />}
      </div>
    </li>
  );
}
