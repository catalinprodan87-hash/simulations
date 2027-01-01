/* One change the reader can make: what it costs and how 100 lives went with and without it, and more on demand. */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FutureId } from '../../data/schema';
import { actionCosts, actionTitle, actionWhy, cardNotes, optionsIn, type ActionOption } from '../../life/actions';
import { LITTLE, isLarge } from '../../life/engine';
import { MATTER_LABELS } from '../../life/meters';
import { isMove, placeOf, type ActionId } from '../../life/numbers';
import type { Ref, Suggestion, Tally } from '../../life/types';
import { shortCosts } from '../../life/shortCosts';
import { eur, numbers } from '../../life/words';
import { futureTone } from '../tone';
import { useTried, type Answered } from './changeResults';
import { EachWayOf } from './EachWay';
import { and } from './lifeWords';
import { partlyTheBuilding, tripAfterMove } from './places';
import type { SuggestionsProps } from './Suggestions';
import { viewFor } from './yearNow';

/** What a card needs to know about the year. */
export type YearOf = Omit<SuggestionsProps, 'found' | 'note' | 'onNote'>;
type TallyOf = Omit<Suggestion, 'id'>;

/** The same year as one change finds it: after the ones chosen before it, or after all of them. Everything a card says of costs is read from it. */
export const forChange = (of: YearOf, id: ActionId): YearOf => ({ ...of, view: viewFor(of.now, id) });

const PARTS = [
  ['helped', 'closer'],
  ['little', 'same'],
  ['hurt', 'further'],
] as const;

const Key = ({ look }: { look: (typeof PARTS)[number][1] }) => <i className={`tally__key is-${look}`} aria-hidden="true" />;

/** What the three patterns stand for: said once, above the cards. */
export function Legend() {
  return (
    <p className="changes__legend">
      Out of 100 lives like yours, on average over the years to 2040:{' '}
      <span><Key look="closer" />closer to what matters to you,</span> <span><Key look="same" />about the same,</span>{' '}
      <span><Key look="further" />further away.</span>
    </p>
  );
}

/** 100 parts in three patterns with their numbers below; a screen reader gets one sentence instead. */
export function Result({ tally, of = 'closer to what matters' }: { tally: Tally; of?: string }) {
  return (
    <div className="tally">
      <p className="visually-hidden">
        Out of 100 lives like yours: {of} in {tally.helped}, about the same in {tally.little}, further away in {tally.hurt}.
      </p>
      <span className="tally__bar" aria-hidden="true">
        {PARTS.map(([part, look]) => tally[part] > 0 && <i key={part} className={`is-${look}`} style={{ flexGrow: tally[part] }} />)}
      </span>
      <span className="tally__numbers" aria-hidden="true">
        {PARTS.map(([part, look]) => <span key={part}><Key look={look} />{tally[part]} {look}</span>)}
      </span>
    </div>
  );
}

/** Below this the average says nothing worth a line. */
const LEAST_WEALTH = 1000;

/** What the results of a move leave out. */
export const NotCounted = () => (
  <p className="change__small">Not counted: reputation, schools, noise, safety, or leaving friends nearby.</p>
);

/** What else the card says for good: see `cardNotes`. */
export const Notes = ({ id, of }: { id: ActionId; of: YearOf }) => (
  <>{cardNotes(id, of.view, of.contexts[of.future]).map((note) => <p key={note} className="change__small">{note}</p>)}</>
);

const TOGETHER = 'savings and home together, after loans';

/** What they own in 2040 with the change, compared with without it. The home is in it, so buying, selling and moving read like any other. */
export function wealthLine(wealth?: number): string | null {
  if (wealth === undefined || !(Math.abs(wealth) >= LEAST_WEALTH)) return null;
  return `On average about ${eur(wealth)} ${wealth > 0 ? 'more' : 'less'} by 2040 in ${TOGETHER}.`;
}

/** A result that was asked for is read aloud when it is there; one that was there from the start is only read where it stands. */
export function ResultOf({ answer, again }: { answer: Answered<TallyOf>; again?: () => void }) {
  const asked = useRef(!answer).current;
  const place = useRef<HTMLDivElement>(null);
  return (
    <div className="change__result" ref={place} tabIndex={-1} role={asked ? 'status' : undefined}>
      {!answer ? (
        <p className="change__wait">Trying it on 100 lives…</p>
      ) : 'failed' in answer ? (
        <p>
          The 100 lives could not be calculated.{' '}
          {again && (
            <button type="button" className="change__link" onClick={() => {
              // The button goes away with the message.
              place.current?.focus();
              again();
            }}>
              Try again
            </button>
          )}
        </p>
      ) : (
        <Result tally={answer.value.tally} />
      )}
    </div>
  );
}

export const Costs = ({ id, of }: { id: ActionId; of: YearOf }) => (
  <span className="change__costs">
    <strong>Costs:</strong> {shortCosts(id, of.view, of.contexts[of.future])}
  </span>
);

/** What a move does to the trip to work, on every card of a move. */
export function Trip({ id, of }: { id: ActionId; of: YearOf }) {
  const trip = isMove(id) ? tripAfterMove(placeOf(id), of.view, of.contexts[of.future]) : undefined;
  return trip ? (
    <span className="change__costs">
      <strong>Trip to work:</strong> {trip}
    </span>
  ) : null;
}

/** A change that sells or buys a home. */
const isDeal = (id: ActionId, { home, abroad }: YearOf['view']) => id === 'buy' || id === 'sell' || (isMove(id) && !abroad && (home.tenure === 'own' || home.tenure === 'loan'));

/** Whoever buys a home, sells it, or as an owner moves: what that does to what they own, which the result leaves out. */
export function OwnersMoney({ id, of, wealth }: { id: ActionId; of: YearOf; wealth?: number }) {
  if (!isDeal(id, of.view)) return null;
  const building = isMove(id) ? partlyTheBuilding(placeOf(id), of.view) : null;
  const change = wealth === undefined ? undefined
    : Math.abs(wealth) < LEAST_WEALTH ? `on average it changes by less than ${eur(LEAST_WEALTH)} by 2040, ${TOGETHER}`
    : `on average about ${eur(wealth)} ${wealth > 0 ? 'more' : 'less'} by 2040 in ${TOGETHER}`;
  return (
    <>
      {change && <p className="change__small">This result leaves out what you own: {change} and the costs of this deal.</p>}
      {building && <p className="change__small">{building}</p>}
    </>
  );
}

/** "Where does this come from?" for a sentence about one change; nothing when the sentence holds no number. */
export const WhereOf = ({ id, of, refs = [] }: { id: ActionId; of: YearOf; refs?: Ref[] }) =>
  refs.length === 0 ? null : (
    <button type="button" className="change__link" onClick={() => of.onWhere(actionTitle(id, of.view), unique(refs))}>
      Where does this come from? <span className="visually-hidden">{actionTitle(id, of.view)}</span>
    </button>
  );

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
        <Result tally={answer.value.tally} />
      )}
    </li>
  );
}

/** The heading that names a card: the headings under More are one level lower. */
type Title = 'h3' | 'h4' | 'h5';
const LOWER = { h3: 'h4', h4: 'h5', h5: 'h6' } as const;

const unique = (refs: Ref[]) => [...new Map(refs.map((r) => [JSON.stringify(r), r])).values()];

function Details({ id, of, result, under }: { id: ActionId; of: YearOf; result: TallyOf; under: Title }) {
  const { life, contexts, future, view, year, sim, onWhere } = of;
  const { matters } = life.character;
  const ctx = contexts[future];
  const why = actionWhy(id, view, ctx, year);
  const costs = actionCosts(id, view, ctx);
  // On the card of a deal it stands already.
  const owned = isDeal(id, view) ? null : wealthLine(result.wealth);
  const Sub = LOWER[under];
  const where = () => onWhere(actionTitle(id, view), unique([...why.refs, ...costs.refs, ...matters.flatMap((m) => numbers(LITTLE[m]))]));
  return (
    <>
      <p>{why.text}</p>
      <p>
        <strong>What it costs:</strong> {costs.text}
      </p>
      {owned && <p>{owned}</p>}
      <Sub>For each thing that matters to you</Sub>
      <ul className="change__list">
        {matters.map((m) => {
          const tally = result.byMatter[m];
          return (
            <li key={m}>
              <span className="change__of">{MATTER_LABELS[m]}</span>
              {tally ? (
                <Result tally={tally} of="closer" />
              ) : (
                <span>Does not apply in any of these 100 lives.</span>
              )}
            </li>
          );
        })}
      </ul>
      <Sub>{future === 'drawn' ? 'In the three written futures' : 'In the other futures'}</Sub>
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

/** `no`: it was chosen and something has changed since, so it cannot be made any more. */
const When = ({ no }: { no?: boolean }) => <span className="change__when">{no ? 'Chosen, but not possible as things stand' : 'Starts next year'}</span>;

/** What else is chosen for the year: every result is counted beside it. */
function Beside({ id, of }: { id: ActionId; of: YearOf }) {
  const others = of.now.picked.filter((p) => p.id !== id);
  return others.length === 0 ? null : <p className="change__small">Counted beside {and(others.map((p) => `“${p.title}”`))}.</p>;
}

/** Why a chosen change cannot be made after all: said where it stands, with the way to take it back. */
export const NotAnyMore = ({ id, of, option }: { id: ActionId; of: YearOf; option: ActionOption }) => (
  <>
    <p>Not possible as things stand: {option.reason} {option.saving} Next year it would change nothing.</p>
    <WhereOf id={id} of={of} refs={option.reasonRefs} />
  </>
);

function Body({ id, of, under, answer, again }: { id: ActionId; of: YearOf; under: Title; answer: Answered<TallyOf>; again?: () => void }) {
  const [more, setMore] = useState(false);
  const moreId = useId();
  const chosen = of.chosen.includes(id);
  const title = actionTitle(id, of.view);
  const result = answer && 'value' in answer ? answer.value : undefined;
  return (
    <>
      <ResultOf answer={answer} again={again} />
      <Beside id={id} of={of} />
      {result && <OwnersMoney id={id} of={of} wealth={result.wealth} />}
      {isLarge(id) && <EachWayOf id={id} title={title} of={of} />}
      <div className="change__buttons">
        <Choose title={title} chosen={chosen} onChoose={() => (chosen ? of.onTakeBack(id) : of.onChoose(id))} />
        <button type="button" className="change__link" aria-expanded={more && !!result} aria-controls={moreId} disabled={!result} onClick={() => setMore(!more)}>
          {more ? 'Less' : 'More'} <span className="visually-hidden">about: {title}</span>
        </button>
        {chosen && <><When /> <span className="change__small">Press again to take it back.</span></>}
      </div>
      <div id={moreId} className="change__more" hidden={!more || !result}>
        {more && result && <Details id={id} of={of} result={result} under={under} />}
      </div>
    </>
  );
}

/** A chosen change that cannot be made after all: the reason in place of a result. */
function Stuck({ id, of, option }: { id: ActionId; of: YearOf; option: ActionOption }) {
  return (
    <>
      <NotAnyMore id={id} of={of} option={option} />
      <div className="change__buttons">
        <Choose title={actionTitle(id, of.view)} chosen onChoose={() => of.onTakeBack(id)} />
        <span className="change__small">Press again to take it back.</span>
      </div>
    </>
  );
}

const stuck = (o?: ActionOption) => o !== undefined && !o.possible;

/** A suggestion: its name, what it costs and its result; the rest is under More. `counting`: all the changes are being tried again, this one with them. */
export function SuggestedChange({ id, of: year, counting }: { id: ActionId; of: YearOf; counting: boolean }) {
  const of = forChange(year, id);
  const option = of.now.options.find((o) => o.id === id);
  const [answer, again] = useTried(of, of.future, id, !stuck(option) && (!counting || of.chosen.includes(id)));
  return (
    <li className="change" data-chosen={of.chosen.includes(id)} data-change={id}>
      <h3 className="change__title" tabIndex={-1}>{actionTitle(id, of.view)}</h3>
      <div className="change__body">
        <p><Costs id={id} of={of} /></p>
        <Trip id={id} of={of} />
        {isMove(id) && <NotCounted />}
        <Notes id={id} of={of} />
        {option && stuck(option) ? <Stuck id={id} of={of} option={option} /> : <Body id={id} of={of} under="h3" answer={answer} again={again} />}
      </div>
    </li>
  );
}

type OtherProps = {
  /** Possible, or chosen already. */
  option: ActionOption;
  of: YearOf;
  under?: Title;
  /** Picked elsewhere: open it. */
  show?: object;
  /** It is among the suggestions of the year: its result stands on the closed card. */
  suggested?: Suggestion;
};

/** One change of an area: its name and cost, and tried on the 100 lives when it is opened. */
export function OtherChange({ option, of: year, under: Heading = 'h4', show, suggested }: OtherProps) {
  const { id } = option;
  const of = forChange(year, id);
  const no = !option.possible;
  const chosen = of.chosen.includes(id);
  const [open, setOpen] = useState(!!show);
  useEffect(() => {
    if (show) setOpen(true);
  }, [show]);
  const bodyId = useId();
  const [answer, again] = useTried(of, of.future, id, open && !no);
  return (
    <li className="change" data-chosen={chosen} data-change={id}>
      <Heading className="change__title">
        <button type="button" className="change__open" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}>
          <span>{actionTitle(id, of.view)}</span> <Costs id={id} of={of} /> <Trip id={id} of={of} />
          {suggested && !open && (
            <span className="change__suggested"><b>Suggested</b> Closer to what matters to you in {suggested.tally.helped} of 100 lives, further away in {suggested.tally.hurt}</span>
          )}
          {chosen && (!open || no) && <When no={no} />}
        </button>
      </Heading>
      <div id={bodyId} className="change__body" hidden={!open}>
        {open && (
          <>
            <Notes id={id} of={of} />
            {no ? <Stuck id={id} of={of} option={option} /> : <Body id={id} of={of} under={Heading} answer={answer} again={again} />}
          </>
        )}
      </div>
    </li>
  );
}
