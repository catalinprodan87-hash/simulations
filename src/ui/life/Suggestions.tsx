import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AREA_NAMES, AREA_OF, type Area } from '../../life/areas';
import { LAST_YEAR, type SimulationData, type Year } from '../../data/schema';
import { actionTitle, optionsIn, type ActionOption } from '../../life/actions';
import type { LivesClient } from '../../life/livesClient';
import { PLACE_NAMES, isMove, moveId, placeOf, type ActionId } from '../../life/numbers';
import type { Choices, Life, LifeContext, LifeView, Ref, Suggestion, WorldId } from '../../life/types';
import { numbers, plain } from '../../life/words';
import { Choose, Legend, NotCounted, OtherChange, SuggestedChange, WhereOf, type YearOf } from './ChangeCard';
import { questionKey, type Found } from './changeResults';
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
  contexts: Record<WorldId, LifeContext>;
  life: Life;
  future: WorldId;
  /** Choices of the years before this one. */
  choices: Choices;
  year: Year;
  view: LifeView;
  /** The reader's choice for this year so far. */
  chosen?: ActionId;
  /** Own words kept for the story this year. */
  note?: string;
  /** What the 100 lives say of this year. It is asked for by the screen, so that opening a panel again asks nothing. */
  found: Found;
  /** null = change nothing. */
  onChoose: (action: ActionId | null) => void;
  /** Own words that cannot be calculated: kept for the story, the numbers stay as they are. */
  onNote: (text: string | null) => void;
  /** Opens "Where does this come from?" for these. */
  onWhere: (title: string, refs: Ref[]) => void;
};

/** The choice of a year: change nothing, up to three suggestions, own words. Every other change stands in its area. A choice made in 2040 would start after the end. */
export function Suggestions(props: SuggestionsProps) {
  return props.year < LAST_YEAR ? <Changes {...props} /> : null;
}

const NONE = 'No change clearly helps more lives than it hurts this year.';

/** Said once for a screen reader: a choice when it changes, and how many suggestions a year has when they arrive while this is open. */
function useSaid(key: string, { chosen, view, year }: Pick<SuggestionsProps, 'chosen' | 'view' | 'year'>, answer?: Found[0]): string {
  const [said, setSaid] = useState('');
  const before = useRef({ key, chosen, answer });
  useEffect(() => {
    const last = before.current;
    before.current = { key, chosen, answer };
    if (last.key === key && last.chosen !== chosen) setSaid(chosen ? `${actionTitle(chosen, view)}: starts next year.` : 'Nothing changes this year.');
    else if (answer && last.answer !== answer) setSaid('failed' in answer ? 'The 100 lives could not be calculated.' : answer.value.length ? `Suggestions for ${year}: ${answer.value.length}.` : NONE);
    else if (last.key !== key) setSaid('');
  }, [key, chosen, view, answer, year]);
  return said;
}

const suggestedIn = ([answer]: Found) => (answer && 'value' in answer ? answer.value : []);

function Changes(props: SuggestionsProps) {
  const { life, contexts, future, choices, year, view, chosen, note, found, onChoose, onNote, onWhere } = props;
  const [answer, again] = found;
  const [how, setHow] = useState(false);
  const { 'act.together.keepsUp': keepsUp, 'act.habit.keepsLater': keepsLater } = contexts[future].numbers;
  const [own, setOwn] = useState(false);
  const key = questionKey(props, future);
  const options = useMemo(() => optionsIn(life, contexts[future], choices, year), [key, contexts]);
  const suggested = suggestedIn(found);
  const chosenOther = suggested.some((s) => s.id === chosen) ? undefined : chosen;
  const said = useSaid(key, props, answer);

  // While a new year is being tried, its place keeps the height that the last results had.
  const place = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    if (answer) setHeight(place.current?.offsetHeight || undefined);
  }, [answer]);

  return (
    <section className="changes" aria-labelledby="changes-title">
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
          <button type="button" aria-expanded={own} aria-controls="changes-own" onClick={() => setOwn(!own)}>
            <span>Write my own</span>
          </button>
        </h3>
        <div id="changes-own" hidden={!own}>
          <OwnWords key={key} of={props} options={options} note={note} onNote={onNote} />
        </div>
      </div>

      {chosenOther && <p className="changes__elsewhere">You chose: <strong>{actionTitle(chosenOther, view)}</strong>. It stands under {AREA_NAMES[AREA_OF[chosenOther]]}.</p>}
      <p>Every change, with its cost, stands under Money, Work, Family, Home or You.</p>
    </section>
  );
}

type AreaProps = SuggestionsProps & {
  area: Area;
  /** A change to open and go to, picked elsewhere. */
  show?: { id: ActionId };
};

/** Every change of one area in this year, in an order that stays: first what is possible, a suggested one marked; then what is not, and why. */
export function AreaChanges(props: AreaProps) {
  return props.year < LAST_YEAR ? <InArea {...props} /> : null;
}

function InArea({ area, show, ...props }: AreaProps) {
  const { life, contexts, future, choices, year, view, found } = props;
  const key = questionKey(props, future);
  const all = useMemo(() => optionsIn(life, contexts[future], choices, year), [key, contexts]);
  // Nobody moves to where they live already.
  const here = all.filter((o) => AREA_OF[o.id] === area && o.id !== moveId(view.home.place));
  const moves = here.filter((o) => isMove(o.id));
  const [possible, not] = [true, false].map((can) => here.filter((o) => !isMove(o.id) && o.possible === can));
  const can = here.some((o) => o.possible);
  // What cannot be done never stands first while something else can.
  const movesLead = moves.some((o) => o.possible);
  const said = useSaid(key, props);
  const suggested = suggestedIn(found);
  const of: Listed = { ...props, show, suggested };
  const card = (o: ActionOption) => <Other key={`${key} ${o.id}`} option={o} of={of} />;
  const moved = moves.length > 0 && <Moves key={key} moves={moves} of={of} />;

  // A change picked elsewhere: its card is opened and gets the focus.
  const block = useRef<HTMLElement>(null);
  useEffect(() => {
    if (show) block.current?.querySelector<HTMLElement>(`[data-change="${show.id}"] .change__open`)?.focus();
  }, [show]);

  return (
    <section className="changes" aria-labelledby="area-changes" ref={block}>
      <h3 id="area-changes">What you can change</h3>
      <p className="visually-hidden" role="status">{said}</p>
      {props.chosen && AREA_OF[props.chosen] !== area && (
        <p className="changes__elsewhere">You chose: <strong>{actionTitle(props.chosen, view)}</strong>, under {AREA_NAMES[AREA_OF[props.chosen]]}. There is one change a year, so another one takes its place.</p>
      )}
      {!can && <p>Nothing here can be changed this year.{here.length > 0 && ' Below is why.'}</p>}
      {can && <Key />}
      {possible.length > 0 && <ul className="changes__list">{possible.map(card)}</ul>}
      {movesLead && moved}
      {not.length > 0 && <ul className="changes__list">{not.map(card)}</ul>}
      {!movesLead && moved}
    </section>
  );
}

/** What the bars of a result mean. Under "More about" it is always in view; the five areas do not repeat it. */
function Key() {
  const [open, setOpen] = useState(false);
  return (
    <div className="changes__key">
      <button type="button" className="change__link" aria-expanded={open} aria-controls="changes-key" onClick={() => setOpen(!open)}>What do the bars mean?</button>
      <div id="changes-key" hidden={!open}><Legend /></div>
    </div>
  );
}

type Listed = YearOf & Pick<AreaProps, 'show'> & { suggested: Suggestion[] };

/** One change of an area, or the reason why it is not possible. */
function Other({ option: o, of, under: Heading = 'h4' }: { option: ActionOption; of: Listed; under?: 'h4' | 'h5' }) {
  if (o.possible) return <OtherChange id={o.id} of={of} under={Heading} show={of.show?.id === o.id ? of.show : undefined} suggested={of.suggested.find((s) => s.id === o.id)} />;
  return (
    <li className="change change--no" data-change={o.id}>
      <Heading className="change__title">{actionTitle(o.id, of.view)}</Heading>
      <p>Not possible this year: {o.reason} {o.saving}</p>
      <WhereOf id={o.id} of={of} refs={o.reasonRefs} />
    </li>
  );
}

/** The other neighbourhoods together. A reason that holds for all of them (living abroad or with parents) is said once. */
function Moves({ moves, of }: { moves: ActionOption[]; of: Listed }) {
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
