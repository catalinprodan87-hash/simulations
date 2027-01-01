import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AREA_NAMES, AREA_OF, type Area } from '../../life/areas';
import { LAST_YEAR, type SimulationData, type Year } from '../../data/schema';
import { actionTitle, optionsIn, type ActionOption } from '../../life/actions';
import { beforeYear } from '../../life/choices';
import type { LivesClient } from '../../life/livesClient';
import { PLACE_NAMES, isMove, moveId, placeOf, type ActionId } from '../../life/numbers';
import type { Choices, Life, LifeContext, LifeView, Names, Ref, Suggestion, WorldId } from '../../life/types';
import { numbers, plain } from '../../life/words';
import { Choose, Legend, NotCounted, OtherChange, SuggestedChange, WhereOf, type YearOf } from './ChangeCard';
import { yearKey, type Found } from './changeResults';
import type { AndIfFill } from './AndIf';
import { and } from './lifeWords';
import { OwnWords } from './OwnWords';
import { useSaid } from './useSaid';
import { insteadOf, viewFor, type Picked, type YearNow } from './yearNow';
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
  /** Choices up to this year, with its own: every change is judged and tried beside those chosen already. */
  choices: Choices;
  year: Year;
  view: LifeView;
  /** What is chosen for this year, in the order in which it was chosen. */
  chosen: readonly ActionId[];
  /** The same as each change finds the year, and what they leave for one more. */
  now: YearNow;
  /** The names the reader gave to those close to them. */
  names?: Names;
  /** Own words kept for the story this year. */
  note?: string;
  /** What the 100 lives say of this year. It is asked for by the screen, so that opening a panel again asks nothing. */
  found: Found;
  /** Adds a change to the year. `instead`: the chosen one whose place it takes, where the two do not go together. */
  onChoose: (action: ActionId, instead?: ActionId) => void;
  onTakeBack: (action: ActionId) => void;
  /** Takes back everything chosen for the year. */
  onNothing: () => void;
  /** Own words that cannot be calculated: kept for the story, the numbers stay as they are. */
  onNote: (text: string | null) => void;
  /** Opens "Where does this come from?" for these. */
  onWhere: (title: string, refs: Ref[]) => void;
};

/** The choices of a year: change nothing, up to three suggestions, own words. Every other change stands in its area. A choice made in 2040 would start after the end. */
export function Suggestions(props: SuggestionsProps) {
  return props.year < LAST_YEAR ? <Changes {...props} /> : null;
}

const NONE = 'No change clearly helps more lives than it hurts this year.';

const NONE_MORE = 'No further change clearly helps more lives than it hurts beside what you have chosen.';

/** What is chosen and has no card on this panel: named, with the area in which it stands. */
function Elsewhere({ picked, year }: { picked: Picked[]; year: Year }) {
  if (picked.length === 0) return null;
  return (
    <p className="changes__elsewhere">
      Chosen for {year}: {picked.map((p, i) => <span key={p.id}>{i > 0 && '; '}<strong>{p.title}</strong>, under {AREA_NAMES[AREA_OF[p.id]]}</span>)}.
    </p>
  );
}

const suggestedIn = ([answer]: Found) => (answer && 'value' in answer ? answer.value : []);

function Changes(props: SuggestionsProps) {
  const { contexts, future, year, chosen, now, note, found, onNothing, onNote, onWhere } = props;
  const [answer, again] = found;
  const [how, setHow] = useState(false);
  const { 'act.together.keepsUp': keepsUp, 'act.habit.keepsLater': keepsLater } = contexts[future].numbers;
  const [own, setOwn] = useState(false);
  const key = yearKey(props, future);
  const suggested = suggestedIn(found);
  // Cards stay where they are while the panel is open: the chosen ones marked, the others until the lives have been counted again beside them.
  const last = useRef<{ key: string; ids: ActionId[] }>({ key, ids: [] });
  const before = last.current.key === key ? last.current.ids : [];
  const kept = before.filter((id) => !answer || chosen.includes(id) || suggested.some((s) => s.id === id));
  const ids = [...kept, ...suggested.map((s) => s.id).filter((id) => !kept.includes(id))];
  last.current = { key, ids };
  const none = chosen.length > 0 ? NONE_MORE : NONE;
  const said = useSaid(key, now, !answer ? '' : 'failed' in answer ? 'The 100 lives could not be calculated.' : suggested.length ? `Suggestions for ${year}: ${suggested.length}.` : none);

  // While a new year is being tried, its place keeps the height that the last results had.
  const place = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    if (answer) setHeight(place.current?.offsetHeight || undefined);
  }, [answer]);
  // A card that is no longer suggested goes away: if the focus was on it, the place of the cards takes it.
  const inside = !!place.current?.contains(document.activeElement);
  useLayoutEffect(() => {
    if (inside && !place.current?.contains(document.activeElement)) place.current?.focus({ preventScroll: true });
  });

  return (
    <section className="changes" aria-labelledby="changes-title">
      <h2 id="changes-title">Change something?</h2>
      <p className="visually-hidden" role="status">{said}</p>

      <div className="change change--nothing" data-chosen={chosen.length === 0}>
        <h3 className="change__title">Change nothing</h3>
        <Choose title="Change nothing" chosen={chosen.length === 0} onChoose={onNothing} />
      </div>

      <div className="changes__key">
        <Legend />
        <button type="button" className="change__link" aria-expanded={how} aria-controls="changes-how" onClick={() => setHow(!how)}>How is this counted?</button>
        <div id="changes-how" className="changes__how" hidden={!how}>
          <p>
            To test a change, the app takes your life as it is this year and plays 100 ways it can go on, with the change and without it, with the same
            luck. What else you have chosen for the year is made in both. It compares them by what matters to you. Chance plays a part, so a difference of less than about 10 lives between two changes says little.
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
        {!answer && ids.length === 0 && (
          <div className="changes__wait">
            <p>Trying every change on 100 lives like yours…</p>
            <div />
            <div />
          </div>
        )}
        {ids.length > 0 && (
          <ul className="changes__list">
            {ids.map((id) => <SuggestedChange key={`${key} ${id}`} id={id} of={props} counting={!answer} />)}
          </ul>
        )}
        {answer && 'failed' in answer ? (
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
        ) : answer && suggested.length === 0 && <p>{none}</p>}
      </div>

      <div className="changes__fold">
        <h3>
          <button type="button" aria-expanded={own} aria-controls="changes-own" onClick={() => setOwn(!own)}>
            <span>Write my own</span>
          </button>
        </h3>
        <div id="changes-own" hidden={!own}>
          <OwnWords key={key} of={props} options={now.options} note={note} onNote={onNote} />
        </div>
      </div>

      <Elsewhere picked={now.picked.filter((p) => !ids.includes(p.id))} year={year} />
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
  const { life, contexts, future, choices, year, view, now, found } = props;
  const key = yearKey(props, future);
  // The order is that of the year before anything is chosen in it, so no card moves away under the finger that chooses.
  const first = useMemo(() => new Set(optionsIn(life, contexts[future], beforeYear(choices, year), year).filter((o) => o.possible).map((o) => o.id)), [key, contexts]);
  const instead = useMemo(() => insteadOf(life, contexts[future], choices, year, now), [now]);
  // Nobody moves to where they live already.
  const here = now.options.filter((o) => AREA_OF[o.id] === area && o.id !== moveId(view.home.place));
  const moves = here.filter((o) => isMove(o.id));
  const [possible, not] = [true, false].map((can) => here.filter((o) => !isMove(o.id) && first.has(o.id) === can));
  const can = here.some((o) => o.possible || o.chosen);
  // What cannot be done never stands first while something else can.
  const movesLead = moves.some((o) => first.has(o.id));
  const said = useSaid(key, now);
  /** The button that was pressed goes away with its card: the card that takes its place, or the heading, gets the focus. */
  const next = useRef<ActionId | 'heading'>();
  useEffect(() => {
    if (!next.current) return;
    block.current?.querySelector<HTMLElement>(next.current === 'heading' ? '#area-changes' : `[data-change="${next.current}"] .change__open`)?.focus({ preventScroll: true });
    next.current = undefined;
  }, [now]);
  const of: Listed = {
    ...props, show, suggested: suggestedIn(found), instead,
    onInstead: (id, other) => {
      next.current = id;
      props.onChoose(id, other);
    },
    onClear: (other) => {
      next.current = 'heading';
      props.onTakeBack(other);
    },
  };
  const card = (o: ActionOption) => <Other key={`${key} ${o.id}`} option={o} of={of} />;
  const moved = moves.length > 0 && <Moves key={key} moves={moves} of={of} />;

  // A change picked elsewhere: its card is opened and gets the focus.
  const block = useRef<HTMLElement>(null);
  useEffect(() => {
    if (show) block.current?.querySelector<HTMLElement>(`[data-change="${show.id}"] .change__open`)?.focus();
  }, [show]);

  return (
    <section className="changes" aria-labelledby="area-changes" ref={block}>
      <h3 id="area-changes" tabIndex={-1}>What you can change</h3>
      <p className="visually-hidden" role="status">{said}</p>
      <Elsewhere picked={now.picked.filter((p) => AREA_OF[p.id] !== area)} year={year} />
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

type Listed = YearOf & Pick<AreaProps, 'show'> & {
  suggested: Suggestion[];
  /** For a change that is not possible because of a chosen one: that one. */
  instead: Map<ActionId, Picked>;
  onInstead: (id: ActionId, other: ActionId) => void;
  onClear: (other: ActionId) => void;
};

/** One change of an area, or the reason why it is not possible. */
function Other({ option: o, of, under: Heading = 'h4' }: { option: ActionOption; of: Listed; under?: 'h4' | 'h5' }) {
  if (o.possible || o.chosen) return <OtherChange option={o} of={of} under={Heading} show={of.show?.id === o.id ? of.show : undefined} suggested={of.suggested.find((s) => s.id === o.id)} />;
  const title = actionTitle(o.id, viewFor(of.now, o.id));
  const other = of.instead.get(o.id);
  return (
    <li className="change change--no" data-change={o.id}>
      <Heading className="change__title">{title}</Heading>
      <p>Not possible this year: {o.reason} {o.saving}</p>
      <WhereOf id={o.id} of={of} refs={o.reasonRefs} />
      {other && (
        <button type="button" className="change__choose" onClick={() => of.onInstead(o.id, other.id)}>
          Choose this instead of “{other.title}”<span className="visually-hidden">: {title}</span>
        </button>
      )}
    </li>
  );
}

/** The other neighbourhoods together. A reason that holds for all of them (living abroad or with parents) is said once. */
function Moves({ moves, of }: { moves: ActionOption[]; of: Listed }) {
  const [{ id, reason }] = moves;
  const other = of.instead.get(id);
  const none = moves.length > 1 && moves.every((o) => !o.possible && o.reason === reason && !o.reasonRefs?.length);
  return (
    <section className="changes__moves" aria-labelledby="changes-moves">
      <h4 id="changes-moves">Move to another neighbourhood</h4>
      {none ? (
        <>
          <p>To {and(moves.map((o) => (isMove(o.id) ? PLACE_NAMES[placeOf(o.id)] : '')))}: not possible this year. {reason}</p>
          {other && <button type="button" className="change__choose" onClick={() => of.onClear(other.id)}>Take back “{other.title}”</button>}
        </>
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
