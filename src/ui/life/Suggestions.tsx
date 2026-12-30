import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LAST_YEAR, type FutureId, type SimulationData, type Year } from '../../data/schema';
import { actionTitle, optionsIn, type ActionOption } from '../../life/actions';
import type { LivesClient } from '../../life/livesClient';
import { PLACE_NAMES, isMove, moveId, placeOf, type ActionId } from '../../life/numbers';
import type { Choices, Life, LifeContext, LifeView, Ref } from '../../life/types';
import { numbers, plain } from '../../life/words';
import { Choose, Legend, NotCounted, OtherChange, SuggestedChange, WhereOf, type YearOf } from './ChangeCard';
import { questionKey, useSuggestions } from './changeResults';
import type { AndIfFill } from './AndIf';
import { and } from './lifeWords';
import { OwnWords } from './OwnWords';
import './Suggestions.css';

export type SuggestionsProps = {
  /** Opens "And if?" for own words that ask what follows if something happens. */
  onAndIf?: (fill: AndIfFill) => void;
  sim: SimulationData;
  client: LivesClient;
  /** For each future, the same numbers with that future's city. */
  contexts: Record<FutureId, LifeContext>;
  life: Life;
  future: FutureId;
  /** Choices of the years before this one. */
  choices: Choices;
  year: Year;
  view: LifeView;
  /** The reader's choice for this year so far. */
  chosen?: ActionId;
  /** Own words kept for the story this year. */
  note?: string;
  /** A change to open and go to, picked elsewhere. */
  show?: { id: ActionId };
  /** null = change nothing. */
  onChoose: (action: ActionId | null) => void;
  /** Own words that cannot be calculated: kept for the story, the numbers stay as they are. */
  onNote: (text: string | null) => void;
  /** Opens "Where does this come from?" for these. */
  onWhere: (title: string, refs: Ref[]) => void;
};

/** The choice of a year: change nothing, up to three suggestions, own words, all other changes. A choice made in 2040 would start after the end. */
export function Suggestions(props: SuggestionsProps) {
  return props.year < LAST_YEAR ? <Changes {...props} /> : null;
}

const NONE = 'No change clearly helps more lives than it hurts this year.';

function Changes(props: SuggestionsProps) {
  const { life, contexts, future, choices, year, view, chosen, note, show, onChoose, onNote, onWhere } = props;
  const [answer, again] = useSuggestions(props, future);
  const [how, setHow] = useState(false);
  const { 'act.together.keepsUp': keepsUp, 'act.habit.keepsLater': keepsLater } = contexts[future].numbers;
  const [open, setOpen] = useState<'own' | 'others' | null>(null);
  const key = questionKey(props, future);
  const options = useMemo(() => optionsIn(life, contexts[future], choices, year), [key, contexts]);
  const suggested = answer && 'value' in answer ? answer.value : [];
  // Nobody moves to where they live already.
  const others = options.filter((o) => !suggested.some((s) => s.id === o.id) && o.id !== moveId(view.home.place));
  const moves = others.filter((o) => isMove(o.id));
  const chosenOther = others.some((o) => o.id === chosen) ? chosen : undefined;

  // While a new year is being tried, its place keeps the height that the last results had.
  const place = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    if (answer) setHeight(place.current?.offsetHeight || undefined);
  }, [answer]);

  // A change picked elsewhere: once the suggestions are there its card stands still, and is opened and gets the focus.
  const block = useRef<HTMLElement>(null);
  const went = useRef<typeof show>();
  useEffect(() => {
    if (!show || went.current === show) return;
    if (!answer) return place.current?.focus();
    const card = block.current?.querySelector<HTMLElement>(`[data-change="${show.id}"]`);
    if (!card) return setOpen('others');
    went.current = show;
    // Among the suggestions a card has no button to open it: there its name takes the focus.
    (card.querySelector<HTMLElement>('.change__open') ?? card.querySelector<HTMLElement>('.change__title'))?.focus();
  }, [show, answer, open]);

  // Said once for a screen reader: how many suggestions a year has when they are there, and a choice when it changes.
  const [said, setSaid] = useState('');
  const before = useRef({ key, chosen, answer: undefined as typeof answer });
  useEffect(() => {
    const last = before.current;
    before.current = { key, chosen, answer };
    if (last.key === key && last.chosen !== chosen) setSaid(chosen ? `${actionTitle(chosen, view)}: starts next year.` : 'Nothing changes this year.');
    else if (answer && last.answer !== answer) setSaid('failed' in answer ? 'The 100 lives could not be calculated.' : answer.value.length ? `Suggestions for ${year}: ${answer.value.length}.` : NONE);
    else if (last.key !== key) setSaid('');
  }, [key, chosen, view, answer, year]);

  return (
    <section className="changes" aria-labelledby="changes-title" ref={block}>
      <h2 id="changes-title">Change something?</h2>
      <p className="visually-hidden" role="status">{said}</p>

      <div className="change change--nothing" data-chosen={!chosen}>
        <h3 className="change__title">Change nothing</h3>
        <Choose title="Change nothing" chosen={!chosen} onChoose={() => onChoose(null)} />
      </div>

      <div className="changes__key">
        <Legend />
        <button type="button" className="change__link" aria-expanded={how} aria-controls="changes-how" onClick={() => setHow(!how)}>How is this counted?</button>
        <div id="changes-how" className="changes__how" hidden={!how}>
          <p>
            To test a change, the app takes your life as it is this year and plays 100 ways it can go on, with the change and without it, with the same
            luck. It compares them by what matters to you. Chance plays a part, so a difference of less than about 10 lives between two changes says little.
          </p>
          <p>These lives also make ordinary decisions, as often as people do, and can end before 2040.</p>
          <p>
            The result is the average over all the years left to 2040, so something that lasts only a short time counts for less when many years are left.
          </p>
          <p>At most one of the up to three suggestions is a move to another neighbourhood, and between equal results the change that is larger on average comes first.</p>
          {keepsUp && keepsLater && (
            <>
              <p>
                Weekly habits also end: of 100 who start one evening a week for family, about {plain(keepsUp.mid)} still do after a year. After that, about{' '}
                {plain(keepsLater.mid)} of every 100 go on for each further year; the same goes for a club or exercise.
              </p>
              <button type="button" className="change__link"
                onClick={() => onWhere('How is this counted?', numbers('act.together.keepsUp', 'act.habit.keepsLater'))}>
                Where do these numbers come from?
              </button>
            </>
          )}
        </div>
      </div>

      <div ref={place} className="changes__place" tabIndex={-1} aria-busy={!answer} style={answer ? undefined : { minHeight: height }}>
        {!answer ? (
          <div className="changes__wait">
            <p>Trying every change on 100 lives like yours…</p>
            <div />
            <div />
          </div>
        ) : 'failed' in answer ? (
          <p>
            The 100 lives could not be calculated.{' '}
            <button type="button" className="change__link" onClick={() => {
              // The button goes away with the message.
              place.current?.focus();
              again();
            }}>
              Try again
            </button>
          </p>
        ) : suggested.length === 0 ? (
          <p>{NONE}</p>
        ) : (
          <ul className="changes__list">
            {suggested.map((s) => <SuggestedChange key={`${key} ${s.id}`} suggestion={s} of={props} />)}
          </ul>
        )}
      </div>

      <div className="changes__fold">
        <h3>
          <button type="button" aria-expanded={open === 'own'} aria-controls="changes-own" onClick={() => setOpen(open === 'own' ? null : 'own')}>
            <span>Write my own</span>
          </button>
        </h3>
        <div id="changes-own" hidden={open !== 'own'}>
          <OwnWords key={key} of={props} options={options} note={note} onNote={onNote} />
        </div>
      </div>

      <div className="changes__fold">
        <h3>
          <button type="button" aria-expanded={open === 'others'} aria-controls="changes-others" onClick={() => setOpen(open === 'others' ? null : 'others')}>
            <span>All other changes</span> {chosenOther && <span className="change__when">Chosen: {actionTitle(chosenOther, view)}</span>}
          </button>
        </h3>
        <div id="changes-others" hidden={open !== 'others'}>
          {open === 'others' && (
            <>
              <ul className="changes__list">
                {others.filter((o) => !isMove(o.id)).map((o) => <Other key={`${key} ${o.id}`} option={o} of={props} />)}
              </ul>
              {moves.length > 0 && <Moves key={key} moves={moves} of={props} />}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** One of the other changes, or the reason why it is not possible. */
function Other({ option: o, of, under: Heading = 'h4' }: { option: ActionOption; of: YearOf & Pick<SuggestionsProps, 'show'>; under?: 'h4' | 'h5' }) {
  if (o.possible) return <OtherChange id={o.id} of={of} under={Heading} show={of.show?.id === o.id ? of.show : undefined} />;
  return (
    <li className="change change--no">
      <Heading className="change__title">{actionTitle(o.id, of.view)}</Heading>
      <p>Not possible this year: {o.reason} {o.saving}</p>
      <WhereOf id={o.id} of={of} refs={o.reasonRefs} />
    </li>
  );
}

/** The other neighbourhoods together. A reason that holds for all of them (living abroad or with parents) is said once. */
function Moves({ moves, of }: { moves: ActionOption[]; of: YearOf & Pick<SuggestionsProps, 'show'> }) {
  const [{ reason }] = moves;
  const none = moves.length > 1 && moves.every((o) => !o.possible && o.reason === reason && !o.reasonRefs?.length);
  return (
    <section className="changes__moves" aria-labelledby="changes-moves">
      <h4 id="changes-moves">Move to another neighbourhood</h4>
      {none ? (
        <p>To {and(moves.map((o) => (isMove(o.id) ? PLACE_NAMES[placeOf(o.id)] : '')))}: not possible this year. {reason}</p>
      ) : (
        <>
          <NotCounted />
          <ul className="changes__list">
            {moves.map((o) => <Other key={o.id} option={o} of={of} under="h5" />)}
          </ul>
        </>
      )}
    </section>
  );
}
