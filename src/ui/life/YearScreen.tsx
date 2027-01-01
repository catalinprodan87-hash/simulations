/*
 * One year of the life on the whole screen: the map, a bar over it, a card that says what happened, and below the five areas with
 * "Next year" and "Play". A panel opens only when it is asked for. "Play" lets quiet years pass and stops when something turns the life.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FIRST_YEAR, LAST_YEAR, YEARS, type Year } from '../../data/schema';
import { getHeadlines } from '../../data/query';
import { actionTitle } from '../../life/actions';
import type { Area } from '../../life/areas';
import { namesOf } from '../../life/peopleWords';
import { liveTo } from '../../life/engine';
import { PLACE_NAMES } from '../../life/numbers';
import { addChange, againFrom, getSession, lookAt, nextYear, takeBack, updateSession } from '../../life/session';
import { beforeYear, chosenIn } from '../../life/choices';
import type { Choices, Life, LifeView, PersonId } from '../../life/types';
import { isShort, plain } from '../../life/words';
import type { Insets } from '../../scene/props';
import { AskSheet } from '../AskSheet';
import { LEVEL_NAMES } from '../labels';
import { useMedia } from '../media';
import { useSheetOpen } from '../Sheet';
import { splitSentences } from '../narration';
import { sharesInWords, worldName, worldTitle } from '../worldName';
import { AreaBar } from './AreaBar';
import { AreaPanel } from './AreaPanel';
import { useSuggestions } from './changeResults';
import { Chosen, countOf } from './Chosen';
import { Did, toldOf } from './Did';
import { Events, WhereButton, happenedLines, newsOf } from './Events';
import { ReadAloud, Told, useLifeReading } from './ReadAloud';
import { onMap, type Opened, type ScreenProps, type Shown } from './Game';
import { LEAST_MAP, LifeSheet } from './LifeSheet';
import { MapCard } from './MapCard';
import { BackToGame, type MapOnly } from './MapOnly';
import { Meters } from './Meter';
import { GoneForGood, NumbersChanged, SaveLife, SaveTrouble } from './SaveLife';
import { AreaChanges, Suggestions, type SuggestionsProps } from './Suggestions';
import { WhyOfYear } from './Why';
import { YearCard } from './YearCard';
import { monthTable, planLine, whoYouAre } from './lifeWords';
import { AskButtons, TurningPoint } from './TurningPoint';
import { askLines, decidedIn, keptAnswers, stillOpen, tellAsk, toDecide } from './turningWords';
import { yearNow, type Picked } from './yearNow';

/** What 2026 says of the way on: short enough for the first card of a phone. */
const HOW_IT_GOES = 'Each year, change something or press Play.';
/** How long a quiet year stays on the screen while the game plays. */
export const PLAY_MS = 2500;
/** Beside the map there is a panel; on a phone held upright it is a sheet from below. */
export const SIDE_QUERY = '(min-width: 768px), (min-width: 560px) and (max-height: 480px)';
/** Between the card and what stands around it. */
const GAP = 8;

type Props = ScreenProps & {
  /** "Where does this come from?" or the map of the city is open. */
  asking: boolean;
  /** A move picked on the map of the city. */
  show?: Shown;
  only: MapOnly;
  onInsets: (insets: Insets) => void;
  onCover: (covered: boolean) => void;
};

/** The height of something on the screen, also when the text grows. */
function useHeight<T extends HTMLElement>(start: number) {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState(start);
  useLayoutEffect(() => {
    const el = ref.current!;
    const read = () => setHeight(el.offsetHeight || start);
    read();
    window.addEventListener('resize', read);
    const watch = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(read);
    watch?.observe(el);
    return () => {
      window.removeEventListener('resize', read);
      watch?.disconnect();
    };
  }, [start]);
  return [ref, height] as const;
}

const amount = (v: number) => `€${Math.abs(v).toLocaleString('en-GB')}`;
const areaOf = (opened?: Opened): Area | undefined =>
  typeof opened !== 'object' ? undefined : 'area' in opened ? opened.area : 'person' in opened ? 'family' : undefined;
const pageOf = (opened: Opened) =>
  typeof opened === 'string' ? opened : 'area' in opened ? opened.area : 'person' in opened ? opened.person : 'ask' in opened ? opened.ask : opened.thing.id;

export function YearScreen({ simId, sim, contexts, life, future, drawn, session, heading, client, records, without, opened, asking, show, only, aloud, onClose, onOpen, onPerson, onWhere, onCity, onAndIf, onInsets, onCover }: Props) {
  const ctx = contexts[future];
  const { year, looking, choices, notes, names, saveFailed, savedElsewhere } = session;
  const shown = looking ?? year;
  const record = records[shown - FIRST_YEAR];
  const before = records[shown - FIRST_YEAR - 1];
  const { view } = record;
  const lived = useMemo(() => records.slice(0, shown - FIRST_YEAR + 1).map((r) => r.view), [records, shown]);
  const { futures } = sim.manifest;
  const world = worldTitle(futures, future);
  const at = shown - FIRST_YEAR;
  /** A recession or an energy crisis of a drawn world: told beside what happened to the reader. */
  const crises = drawn?.told[at].crises ?? [];
  const area = areaOf(opened);
  const answers = life.answers?.[shown];
  const ask = typeof opened === 'object' && 'ask' in opened ? record.asks?.find((a) => a.key === opened.ask) : undefined;
  const decided = before && decidedIn(before, life.answers?.[before.view.year]);

  const side = useMedia(SIDE_QUERY);
  const [playing, setPlaying] = useState(false);
  /** The year at which Play stopped by itself. */
  const [stopped, setStopped] = useState<Year>();
  const [asked, setAsked] = useState(false);
  const [folded, setFolded] = useState(false);
  // That a life is no longer being saved is said on the card, so it opens.
  useEffect(() => {
    if (saveFailed || savedElsewhere) setFolded(false);
  }, [saveFailed, savedElsewhere]);

  // So is what the year asks: the way to it stands on the open card.
  useEffect(() => {
    if (record.asks) setFolded(false);
  }, [shown]);

  const news = record.events.length > 0;
  // On a phone the card of 2026 has room for who you are or for its news (a parent who needs help). You have just said who you are, so the
  // news goes first; the rest stands under "More about".
  const who = shown === FIRST_YEAR && (side || !news || opened === 'year') ? whoYouAre(view) : '';
  const reading = useLifeReading(
    (local) => {
      const read = local ? names : {};
      if (ask) return [`${shown}.`, ...askLines(tellAsk(ask, record, ctx), read)];
      return [
        `${looking !== undefined ? 'Looking back. ' : ''}${shown}.`,
        ...(shown === FIRST_YEAR
          ? [...(who ? splitSentences(who) : []), ...happenedLines({ record, names: read }), HOW_IT_GOES]
          : [...happenedLines({ record, before, decided, note: local ? notes[shown - 1] : undefined, names: read }), ...crises.map((c) => `${c.title}.`), ...(looking === undefined ? toDecide(record) : [])]),
      ];
    },
    aloud,
    // Only what is on the screen is read: the card, or everything about the year.
    only.on || (opened !== undefined && opened !== 'year' && !ask),
  );
  const whoRead = reading.speaking;
  // In 2026 the news stands between who you are and how it goes on.
  const after = (lines: number) => (whoRead === undefined ? undefined : whoRead - lines);
  const whoLines = who ? splitSentences(who).length : 0;
  const newsRead = after(whoLines);
  const saidRead = after(whoLines + happenedLines({ record, names: reading.local ? names : {} }).length);
  const crisesRead = after(happenedLines({ record, before, decided, note: reading.local ? notes[shown - 1] : undefined, names: reading.local ? names : {} }).length);
  const stillReading = reading.busy;

  /** One year on, with this year's choice. Says whether something in the new year turns the life. */
  const goOn = useCallback(() => {
    const now = getSession(simId);
    const next = now.year + 1;
    const turning = liveTo(life, ctx, now.choices, next)[next - FIRST_YEAR].events.some((e) => e.turning);
    nextYear(simId);
    return turning || next >= LAST_YEAR;
  }, [simId, life, ctx]);
  const pause = useCallback(() => setPlaying(false), []);
  const clock = useRef<ReturnType<typeof setInterval>>();
  const step = useCallback(() => {
    // Read aloud: the year on show is heard to its end first.
    if (stillReading.current) return true;
    if (!goOn()) return true;
    clearInterval(clock.current);
    setPlaying(false);
    setStopped(getSession(simId).year);
    // What stopped it is to be seen.
    setFolded(false);
    return false;
  }, [goOn, simId, stillReading]);
  const play = () => {
    onClose();
    // While the year is still being read Play waits, so the line that it stopped here goes now.
    setStopped(undefined);
    if (step()) setPlaying(true);
  };

  useEffect(() => {
    if (!playing) return;
    clock.current = setInterval(step, PLAY_MS);
    const hide = () => document.hidden && pause();
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearInterval(clock.current);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [playing, step, pause]);

  // Whatever opens over the life stops the clock.
  const dialog = useSheetOpen();
  const open = asking || dialog || opened !== undefined || only.on;
  useEffect(() => {
    if (open && playing) pause();
  }, [open, playing, pause]);

  // The 100 lives of a year are asked for here, once: while it stands still, never while years pass, whatever is opened or closed.
  // What is chosen for the year itself is part of the question.
  const chosen = chosenIn(choices, shown);
  const upTo = useMemo(() => ({ ...beforeYear(choices, shown), ...(chosen.length > 0 ? { [shown]: chosen } : {}) }), [choices, shown]);
  const stands = !playing && looking === undefined && shown < LAST_YEAR;
  const found = useSuggestions({ client, life, choices: upTo, year: shown }, future, stands);
  // Judged when something is chosen or a panel asks for it, never while years only pass.
  const choosing = looking === undefined && shown < LAST_YEAR && (chosen.length > 0 || opened !== undefined);
  const now = useMemo(() => (choosing ? yearNow(life, ctx, upTo, shown) : undefined), [choosing, life, ctx, upTo, shown]);
  const picked = now?.picked ?? [];

  /** Where the focus goes once the next screen stands. */
  const afterwards = useRef<() => void>();
  useEffect(() => {
    afterwards.current?.();
    afterwards.current = undefined;
  });

  /** What opened the panel, to go back to it. */
  const from = useRef<HTMLElement | null>(null);
  const more = useRef<HTMLButtonElement>(null);
  /** Whose row of the list was tapped: the card of a person goes back to the list. */
  const [row, setRow] = useState<PersonId>();
  const isOpen = opened !== undefined;
  // Before the panel takes the focus. What is opened from inside the panel changes nothing here.
  useLayoutEffect(() => {
    if (!opened) {
      from.current = null;
      return setRow(undefined);
    }
    const active = document.activeElement as HTMLElement | null;
    if (active?.closest('.maplabels, .areabar')) from.current = active;
  }, [opened]);
  const close = () => {
    const [was, opener] = [opened, from.current];
    onClose();
    afterwards.current = () => {
      if (was === 'year') return (more.current ?? heading.current)?.focus({ preventScroll: true });
      const decision = typeof was === 'object' && 'ask' in was && document.querySelector<HTMLElement>(`.yearcard [data-ask="${was.ask}"]`);
      if (decision) return decision.focus({ preventScroll: true });
      opener?.focus({ preventScroll: true });
      if (opener && document.activeElement === opener) return;
      // Tapped on the picture itself, or gone since: its area takes the focus, or else the year.
      const button = area && document.querySelector<HTMLElement>(`.areabar [data-area="${area}"]`);
      (button || heading.current)?.focus({ preventScroll: true });
    };
  };
  const toList = () => {
    onOpen({ area: 'family' });
    afterwards.current = () => document.querySelector<HTMLElement>(`[data-person="${row}"]`)?.focus();
    setRow(undefined);
  };
  const back = row && typeof opened === 'object' && 'person' in opened ? toList : undefined;
  const escape = useRef<() => void>();
  escape.current = only.on ? only.leave : isOpen && !asking && !asked && !dialog ? back ?? close : undefined;
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && escape.current?.();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);

  // The map keeps its subject in the part that nothing covers.
  const [hud, top] = useHeight<HTMLElement>(0);
  const [over, room] = useHeight<HTMLDivElement>(window.innerHeight);
  const [panel, setPanel] = useState({ left: 0, bottom: 0 });
  const [card, setCard] = useState({ right: 0, height: 0 });
  useEffect(() => {
    if (only.on) return onInsets({ top, right: 0, bottom: 0, left: 0 });
    const below = window.innerHeight - top - room;
    const taken = isOpen ? panel : side && !folded ? { left: card.right, bottom: 0 } : { left: 0, bottom: card.height + GAP };
    onInsets({ top, right: 0, left: taken.left, bottom: Math.max(0, below) + taken.bottom });
  }, [only.on, isOpen, side, folded, top, room, panel, card, onInsets]);

  // On a very low screen the card stands before the whole map: what lies behind it is not for the keyboard then.
  const hidden = !only.on && !isOpen && !side && !folded && room - card.height < 2 * GAP + LEAST_MAP;
  const [sheetCovers, setSheetCovers] = useState(false);
  const covered = isOpen ? sheetCovers : hidden;
  useEffect(() => onCover(covered), [covered, onCover]);

  const plan = life.plans?.[shown];

  const startAgain = () => {
    againFrom(simId, shown, lived);
    setAsked(false);
    setStopped(undefined);
    // After the question has closed and given its focus back.
    afterwards.current = () => heading.current?.focus({ preventScroll: true });
  };

  /** One year further while looking back. At the year being lived the button goes away, so the year takes the focus. */
  const further = () => {
    if (shown + 1 === year) afterwards.current = () => heading.current?.focus({ preventScroll: true });
    lookAt(simId, shown + 1);
  };

  const what = news ? [...newsOf(record).map((e) => [namesOf(e.who, names), e.text].filter(Boolean).join(': ')), ...crises.map((c) => `${c.title}.`), ...(looking === undefined ? toDecide(record) : [])].join(' ') : shown === FIRST_YEAR ? 'Nothing has happened yet.' : '';
  const title = shown === FIRST_YEAR ? 'This is you' : 'What happened';
  // Shown as the month of the Money panel has it.
  const { left } = view.money;

  /** The year in words, on the card and in the panel. There each event says where it comes from. */
  const happened = (inPanel: boolean) => (
    <>
      {shown === FIRST_YEAR ? (
        <>
          {who && <p className="year__who"><Told text={who} speaking={whoRead} /></p>}
          {news && <Events record={record} onWhere={inPanel ? onWhere : undefined} names={names} typedAloud={reading.local} speaking={newsRead} />}
          <p><Told text={HOW_IT_GOES} speaking={saidRead} /></p>
          {year === FIRST_YEAR && Object.keys(choices).length + Object.keys(notes).length + Object.keys(life.plans ?? {}).length > 0 && (
            <p>Your changes from before come along. Each one waits for its year, and you can still change it then.</p>
          )}
          {year === FIRST_YEAR && Object.keys(life.answers ?? {}).length > 0 && <p>Your answers come along too. Each one counts only if the same year asks the same again.</p>}
        </>
      ) : (
        <Events record={record} before={before} decided={decided} note={notes[shown - 1]} onWhere={inPanel ? onWhere : undefined} names={names} typedAloud={reading.local} speaking={reading.speaking} />
      )}
      {crises.length > 0 && (
        <ul className="events__list year__crises" role="list" aria-label="In this world">
          {crises.map((c, k) => (
            <li key={c.title} className="event">
              <p><Told text={`${c.title}.`} speaking={crisesRead === undefined ? undefined : crisesRead - k} />{inPanel && ` ${c.blurb}`}</p>
              {inPanel && <WhereButton about={c.title} onClick={() => onWhere({ title: `${c.title}. ${c.blurb}`, refs: c.refs })} />}
            </li>
          ))}
        </ul>
      )}
      {stopped === shown && looking === undefined && <p className="game__small">Play stopped here. Press Play to go on.</p>}
    </>
  );

  /** What was changed in a year already lived, and what became of it: the record of the next year says it. */
  const mine = looking === undefined ? [] : toldOf(records[shown - FIRST_YEAR + 1], view);
  /** The changes of this year; when looking back, what was changed then. */
  const changes = (list: (of: SuggestionsProps) => ReactNode): ReactNode =>
    looking !== undefined ? (
      <section aria-labelledby="year-chose">
        <h2 className="game__h2" id="year-chose">What you changed in {shown}</h2>
        <p>{mine.length > 0 ? <Did told={mine} /> : plan === undefined && 'Nothing.'}{plan !== undefined && ` ${planLine(plan)}`}{notes[shown] && <> You wrote: <q>{notes[shown]}</q></>}</p>
        <p className="game__small">You are looking back, so nothing can be changed here.</p>
      </section>
    ) : client && now && list({
      sim, client, contexts, life, future, choices: upTo, year: shown, view, chosen, now, names, note: notes[shown], found, onAndIf,
      onWhere: (about, refs) => onWhere({ title: about, refs }),
      onChoose: (action, instead) => {
        if (instead) takeBack(simId, shown, instead);
        addChange(simId, shown, action);
      },
      onTakeBack: (action) => takeBack(simId, shown, action),
      onNothing: () => {
        const { [shown]: _, ...rest } = getSession(simId).choices;
        updateSession(simId, { choices: rest });
      },
      onNote: (text) => {
        const { [shown]: _, ...rest } = getSession(simId).notes;
        updateSession(simId, { notes: text ? { ...rest, [shown]: text } : rest });
      },
    });

  // Where there is one row it comes first, on a phone between the two: "Next year" stays where it was either way.
  const toChosen = picked.length > 0 && (
    <ChosenButton picked={picked} year={shown} open={opened === 'chosen'} onClick={() => (opened === 'chosen' ? close() : onOpen('chosen'))} />
  );
  const toAsks = record.asks && <AskButtons record={record} answers={answers} past={looking !== undefined} onAsk={(key) => onOpen({ ask: key })} />;
  const undecided = looking === undefined ? stillOpen(record, answers) : '';
  const tapped = onMap(opened);
  return (
    <>
      <header className="hud" ref={hud} data-only={only.on || undefined}>
        <div className="hud__row" data-looking={looking !== undefined || undefined}>
          {!only.on && (
            <button type="button" className="hud__step" aria-label={`Look at ${shown - 1}`} aria-disabled={shown === FIRST_YEAR}
              onClick={() => {
                if (shown === FIRST_YEAR) return;
                setPlaying(false);
                lookAt(simId, shown - 1);
              }}>
              ‹
            </button>
          )}
          <h1 className="hud__year" ref={heading} tabIndex={-1}>
            {shown}<span className="visually-hidden">, {world}</span>
          </h1>
          {only.on ? <BackToGame onBack={only.leave} /> : (
            <>
              {looking !== undefined && (
                <button type="button" className="hud__step" aria-label={`Look at ${shown + 1}`} onClick={further}>
                  ›
                </button>
              )}
              <p className="hud__where">
                <strong>You, {view.age} in {view.abroad ? 'western Europe' : PLACE_NAMES[view.home.place]}</strong>
                <span className="hud__now">
                  <span>{amount(monthTable(view).left)} {isShort(left) ? 'short' : 'left'}<span className="hud__per"> a month</span></span>{' '}
                  <span>{plain(view.free)} h free<span className="hud__per"> a week</span></span>
                </span>
              </p>
              <p className="hud__world">{world}</p>
              <Link className="game__link hud__leave" to={`/sim/${simId}`}>Leave</Link>
            </>
          )}
        </div>
        {!only.on && (
          <div className="hud__ticks" aria-hidden="true">
            {YEARS.map((y) => <i key={y} className={y === shown ? 'is-you' : y <= year ? 'is-lived' : undefined} />)}
          </div>
        )}
      </header>
      {/* Said once when the year changes; the words themselves stand on the card. */}
      <p className="visually-hidden" role="status" aria-live={reading.on ? 'off' : undefined}>{looking !== undefined ? 'Looking back. ' : ''}{shown}. {what}</p>

      <div className="game__over" ref={over}>
        {!only.on && !isOpen && (
          <YearCard ref={more} year={shown} title={shown === FIRST_YEAR ? title : `${title} in ${shown}`} folded={folded} onFold={setFolded}
            onMore={() => onOpen('year')} onTaken={setCard} speaking={reading.speaking} tools={<ReadAloud reading={reading} />} why={<WhyOfYear record={record} onWhere={onWhere} />} asks={toAsks}>
            <NumbersChanged simId={simId} />
            {happened(false)}
            <SaveTrouble simId={simId} />
          </YearCard>
        )}
        {!only.on && opened && (
          <LifeSheet side={side} room={room} page={`${shown}/${pageOf(opened)}`} back={back && { label: 'All your people', onBack: back }} onTaken={setPanel} onCover={setSheetCovers} onClose={close}>
            {opened === 'year' ? (
              <>
                <section aria-labelledby="year-what">
                  <h2 className="game__h2" id="year-what" tabIndex={-1}>{title}</h2>
                  <NumbersChanged simId={simId} />
                  <ReadAloud reading={reading} />
                  {happened(true)}
                  {toAsks}
                </section>
                <section aria-labelledby="year-matters">
                  <h2 className="game__h2" id="year-matters">What matters to you</h2>
                  <Meters label="What matters to you" matters={life.character.matters} lived={lived} character={life.character} onWhere={onWhere} />
                </section>
                {changes((of) => <Suggestions {...of} />)}
                {looking === undefined && client && (
                  <section aria-labelledby="year-andif">
                    <h2 className="game__h2" id="year-andif">What could happen</h2>
                    <p>See 100 lives like yours with something happening and without it.</p>
                    <button type="button" className="game__other" onClick={() => onAndIf()}>And if?</button>
                  </section>
                )}
                <CityNews sim={sim} simId={simId} future={future} drawn={drawn} year={shown} />
                <SaveLife simId={simId} />
                <p className="game__small year__foot">
                  {drawn
                    ? `This is a drawn world: nobody knows where it goes. In ${shown} its numbers are a mix of the written futures: ${sharesInWords(futures, drawn.path.weights[at])}.`
                    : `This is ${world}.`} A possible life, not a prediction or advice. <Link to={`/sim/${simId}/about`}>How this works</Link>
                </p>
              </>
            ) : ask ? (
              <TurningPoint key={ask.key} simId={simId} ask={ask} record={record} answers={answers} ctx={ctx} names={names} past={looking !== undefined} onWhere={onWhere} onAsk={(key) => onOpen({ ask: key })}
                tools={<ReadAloud reading={reading} />} speaking={reading.speaking} typedAloud={reading.local} />
            ) : opened === 'chosen' ? (
              changes((of) => <Chosen of={of} />)
            ) : tapped ? (
              <MapCard opened={tapped} lived={lived} records={records.slice(0, lived.length)} character={life.character} names={names} session={session} simId={simId} sim={sim} future={future} drawn={drawn} ctx={ctx} onWhere={onWhere} />
            ) : area && (
              <AreaPanel key={area} area={area} lived={lived} records={records.slice(0, lived.length)} without={without[shown - FIRST_YEAR].view} character={life.character} names={names} session={session}
                simId={simId} ctx={ctx} onWhere={onWhere} onCity={onCity}
                onPerson={(id) => {
                  setRow(id);
                  onPerson(id);
                }}>
                {changes((of) => <AreaChanges {...of} area={area} show={show?.year === shown ? show : undefined} />)}
              </AreaPanel>
            )}
          </LifeSheet>
        )}
      </div>

      {!only.on && (
        <AreaBar open={area} chosen={picked} plan={looking === undefined && plan !== undefined ? planLine(plan).slice(0, -1) : undefined}
          onArea={(a) => (a === area ? close() : onOpen({ area: a }))}>
          {looking !== undefined ? (
            <>
              <button type="button" className="game__go" onClick={() => lookAt(simId, year)}>Back to {year}</button>
              <button type="button" className="game__other" onClick={() => setAsked(true)}>Start again from {shown}</button>
            </>
          ) : (
            <>
              {undecided && <p className="areabar__open" id="still-open">{undecided}</p>}
              {side && toChosen}
              <button type="button" className="game__go" aria-describedby={undecided ? 'still-open' : undefined} onClick={() => {
                setPlaying(false);
                setStopped(undefined);
                goOn();
              }}>
                Next year
              </button>
              {!side && toChosen}
              <button type="button" className="game__other game__play" data-playing={playing || undefined} aria-describedby={undecided ? 'still-open' : undefined} onClick={playing ? pause : play}>
                {playing ? 'Pause' : 'Play'}
              </button>
            </>
          )}
        </AreaBar>
      )}

      {asked && (
        <AskSheet what={`Start again from ${shown}`} onGo={startAgain} onClose={() => setAsked(false)}>
          <Again simId={simId} year={shown} until={year} choices={choices} plans={life.plans} answers={life.answers} notes={notes} views={(y) => records[Math.min(y, year) - FIRST_YEAR].view} />
        </AskSheet>
      )}
    </>
  );
}

/** What is chosen for the year, always in reach beside "Next year": how many changes, and when one of them cannot be made any more. */
function ChosenButton({ picked, year, open, onClick }: { picked: Picked[]; year: Year; open: boolean; onClick: () => void }) {
  const { all, no } = countOf(picked);
  return (
    <button type="button" className="game__other areabar__chosen" aria-expanded={open} aria-label={`${all} in ${year}${no && `, ${no}`}`} onClick={onClick}>
      {all}{no && <small>{no}</small>}
    </button>
  );
}

function CityNews({ sim, simId, future, drawn, year }: Pick<ScreenProps, 'sim' | 'simId' | 'future' | 'drawn'> & { year: Year }) {
  const id = useId();
  const told = drawn?.told[year - FIRST_YEAR];
  // Whose news these are, and where Explore goes. In 2026 they are the same everywhere.
  const from = told ? told.future : (future as Exclude<typeof future, 'drawn'>);
  const title = worldName(sim.manifest.futures, from);
  return (
    <section aria-labelledby={id}>
      <h2 className="game__h2" id={id}>In the news</h2>
      {told && year > FIRST_YEAR && (
        <p className="game__small">
          News written for {title}: the shares of the futures in this world decide whose are told. What does not fit the numbers of this world is left out.
        </p>
      )}
      {(['bucharest', 'romania'] as const).map((level) => {
        const news = told ? told.headlines.filter((h) => h.level === level) : getHeadlines(sim, from, level, year);
        return (
          <div key={level} className="news">
            <h3 className="news__where">{LEVEL_NAMES[level]}</h3>
            {news.length > 0 ? (
              <ul role="list">
                {news.map((h) => (
                  <li key={h.title}>
                    <strong>{h.title}</strong>
                    <span>{h.blurb}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="game__small">{told ? 'No news items that fit this year.' : 'No news items for this year.'}</p>
            )}
            <Link className="game__link" to={`/sim/${simId}/explore?future=${from}&year=${year}&level=${level}`}>
              Explore {LEVEL_NAMES[level]} in {year}{told && ` in ${title}`}
            </Link>
          </div>
        );
      })}
    </section>
  );
}

type AgainProps = {
  simId: string;
  year: Year;
  /** The year being lived. After a replay, choices and notes of later years still wait for theirs. */
  until: Year;
  choices: Choices;
  plans: Life['plans'];
  answers: Life['answers'];
  notes: Partial<Record<Year, string>>;
  /** The life in a year, or, for a year still to come, as it is now. */
  views: (y: Year) => LifeView;
};

/** What is lost by starting again: all that was chosen or written from that year on. */
function Again({ simId, year, until, choices, plans = {}, answers = {}, notes, views }: AgainProps) {
  const lost = YEARS.filter((y) => y >= year && (choices[y] || plans[y] !== undefined || answers[y] || notes[y]));
  return (
    <>
      <p>Everything after {year} is lived again. The luck of this life stays the same.</p>
      {lost.length === 0 ? (
        <p>You chose and wrote nothing from {year} on, so nothing of that is lost.</p>
      ) : (
        <>
          <p>You will lose what you chose and wrote from {year} on:</p>
          <ul>
            {lost.map((y) => (
              <li key={y}>
                {y}: {[...chosenIn(choices, y).map((id) => actionTitle(id, views(y))), plans[y] !== undefined && planLine(plans[y]!).slice(0, -1), ...keptAnswers(answers[y], views(y)).map((d) => `decided ${d}`), notes[y] && `“${notes[y]}”`].filter(Boolean).join(', ')}
                {y > until && ' (still waiting for its year)'}
              </li>
            ))}
          </ul>
          <GoneForGood simId={simId} />
        </>
      )}
    </>
  );
}
