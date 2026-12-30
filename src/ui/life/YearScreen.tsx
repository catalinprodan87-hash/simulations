/*
 * One year of the life: the year and the meters over the map, and a panel with what happened, the reader's choice and the
 * city's news. "Next year" goes on by hand; "Play" lets quiet years pass and stops when something turns the life.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FIRST_YEAR, LAST_YEAR, YEARS, type FutureId, type SimulationData, type Year } from '../../data/schema';
import { getHeadlines } from '../../data/query';
import { actionTitle } from '../../life/actions';
import { namesOf } from '../../life/peopleWords';
import { liveTo } from '../../life/engine';
import { MATTER_LABELS, describe } from '../../life/meters';
import { PLACE_NAMES } from '../../life/numbers';
import { againFrom, getSession, lookAt, nextYear, updateSession } from '../../life/session';
import { beforeYear } from '../../life/choices';
import type { Choices, LifeView, Matter } from '../../life/types';
import type { Insets } from '../../scene/props';
import { AskSheet } from '../AskSheet';
import { LEVEL_NAMES } from '../labels';
import { useMedia } from '../media';
import { splitSentences } from '../narration';
import { Events, happenedLines } from './Events';
import { ReadAloud, Told, useLifeReading } from './ReadAloud';
import { CityWay } from './CityView';
import type { ScreenProps, Shown } from './Game';
import { LifeSheet, rem, type SheetControl } from './LifeSheet';
import { MapCard } from './MapCard';
import { People } from './People';
import { GoneForGood, NumbersChanged, SaveLife } from './SaveLife';
import { Suggestions } from './Suggestions';
import { sinceStart, whoYouAre } from './lifeWords';
import { meterRefs } from './meterRefs';

/** What the panel says of 2026. Where 2026 already holds news (a parent who needs help), only the second sentence. */
const HOW_IT_GOES = 'Each year you can change something, or just press Play.';
const NOTHING_YET = `Nothing has happened yet. ${HOW_IT_GOES}`;
/** How long a quiet year stays on the screen while the game plays. */
export const PLAY_MS = 2500;
/** Beside the map there is a panel; on a phone held upright it is a sheet from below. */
export const SIDE_QUERY = '(min-width: 768px), (min-width: 560px) and (max-height: 480px)';
/** On a screen of fewer lines of text than this (large text, or zoomed in), the meters stand in the panel: over the map they would hide it. */
const FEW_LINES = 22;

type Props = ScreenProps & {
  /** "Where does this come from?" or the map of the city is open. */
  asking: boolean;
  /** A move picked on the map of the city. */
  show?: Shown;
  onInsets: (insets: Insets) => void;
  onCover: (covered: boolean) => void;
};

export function YearScreen({ simId, sim, contexts, life, future, session, heading, client, records, without, opened, asking, show, aloud, onClose, onPerson, onWhere, onCity, onAndIf, onInsets, onCover }: Props) {
  const ctx = contexts[future];
  const { year, looking, choices, notes, names } = session;
  const shown = looking ?? year;
  const record = records[shown - FIRST_YEAR];
  const before = records[shown - FIRST_YEAR - 1];
  const { view } = record;
  const lived = useMemo(() => records.slice(0, shown - FIRST_YEAR + 1).map((r) => r.view), [records, shown]);
  const world = sim.manifest.futures.find((f) => f.id === future)!;

  const side = useMedia(SIDE_QUERY);
  const sheet = useRef<SheetControl>(null);
  const [playing, setPlaying] = useState(false);
  /** The year at which Play stopped by itself. */
  const [stopped, setStopped] = useState<Year>();
  const [asked, setAsked] = useState(false);

  const who = shown === FIRST_YEAR ? whoYouAre(view) : '';
  const news = record.events.length > 0;
  const said = news ? HOW_IT_GOES : NOTHING_YET;
  const reading = useLifeReading(
    (local) => {
      const read = local ? names : {};
      return [
        `${looking !== undefined ? 'Looking back. ' : ''}${shown}.`,
        ...(shown === FIRST_YEAR
          ? [...splitSentences(who), ...happenedLines({ record, names: read }), ...splitSentences(said)]
          : happenedLines({ record, before, note: local ? notes[shown - 1] : undefined, names: read })),
      ];
    },
    aloud,
    opened !== undefined,
  );
  const whoRead = reading.speaking;
  // In 2026 the news stands between who you are and how it goes on.
  const after = (lines: number) => (whoRead === undefined ? undefined : whoRead - lines);
  const newsRead = after(splitSentences(who).length);
  const saidRead = after(splitSentences(who).length + happenedLines({ record, names: reading.local ? names : {} }).length);
  const stillReading = reading.busy;

  /** One year on, with this year's choice. Says whether something in the new year turns the life. */
  const goOn = useCallback(() => {
    const now = getSession(simId);
    const next = now.year + 1;
    const turning = liveTo(life, ctx, now.choices, next)[next - FIRST_YEAR].events.some((e) => e.turning);
    nextYear(simId);
    return turning || next >= LAST_YEAR;
  }, [simId, life, ctx]);
  const pause = useCallback(() => {
    setPlaying(false);
    sheet.current?.back();
  }, []);
  const clock = useRef<ReturnType<typeof setInterval>>();
  const step = useCallback(() => {
    // Read aloud: the year on show is heard to its end first.
    if (stillReading.current) return true;
    if (!goOn()) return true;
    clearInterval(clock.current);
    setPlaying(false);
    setStopped(getSession(simId).year);
    sheet.current?.open();
    return false;
  }, [goOn, simId, stillReading]);
  const play = () => {
    sheet.current?.small();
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
  const open = asking || opened !== undefined;
  useEffect(() => {
    if (open && playing) pause();
  }, [open, playing, pause]);

  /** Where the focus goes once the next screen stands. */
  const afterwards = useRef<() => void>();
  useEffect(() => {
    afterwards.current?.();
    afterwards.current = undefined;
  });

  // What a tap on the map opens takes the place of the year in the panel; closing it goes back to what was tapped.
  const from = useRef<HTMLElement | null>(null);
  const card = opened !== undefined;
  /** Whose row of the list was tapped: the list is drawn anew when the card closes, so the row is found again. */
  const row = useRef<string>();
  // Before the card takes the focus.
  useLayoutEffect(() => {
    if (!card) return;
    const active = document.activeElement as HTMLElement | null;
    from.current = active?.closest('.maplabels') ? active : null;
    sheet.current?.open();
  }, [card]);
  const closeCard = () => {
    onClose();
    const person = row.current;
    row.current = undefined;
    afterwards.current = () => {
      const listed = person && document.querySelector<HTMLElement>(`[data-person="${person}"]`);
      if (listed) return listed.focus();
      from.current?.focus({ preventScroll: true });
      // Tapped on the picture itself, gone, or under the open sheet: the year takes the focus.
      if (!from.current || document.activeElement !== from.current) heading.current?.focus({ preventScroll: true });
    };
  };

  // The move picked on the map of the city is shown among the changes.
  useEffect(() => {
    if (show) sheet.current?.open();
  }, [show]);

  // The map keeps its subject in the part that nothing covers.
  const hud = useRef<HTMLElement>(null);
  const [top, setTop] = useState(0);
  const [low, setLow] = useState(false);
  useLayoutEffect(() => {
    const el = hud.current!;
    const read = () => {
      setTop(Math.round(el.getBoundingClientRect().height));
      setLow(window.innerHeight / rem() < FEW_LINES);
    };
    read();
    window.addEventListener('resize', read);
    // The bar also grows with the text.
    const watch = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(read);
    watch?.observe(el);
    return () => {
      window.removeEventListener('resize', read);
      watch?.disconnect();
    };
  }, []);
  const [taken, setTaken] = useState({ left: 0, bottom: 0 });
  useEffect(() => onInsets({ top, right: 0, ...taken }), [top, taken, onInsets]);

  const past = useMemo(() => beforeYear(choices, shown), [choices, shown]);
  const chosen = choices[shown];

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

  const meters = (
    <ul className="meters" aria-label="What matters to you" role="list">
      {life.character.matters.map((m) => (
        <Meter key={m} matter={m} view={view} start={records[0].view}
          onOpen={(title, said) => {
            const { refs, lines } = meterRefs(m, lived, life.character);
            onWhere({ title, lines: [...said, ...lines], refs });
          }} />
      ))}
    </ul>
  );

  const what = news ? record.events.map((e) => [namesOf(e.who, names), e.text].filter(Boolean).join(': ')).join(' ') : shown === FIRST_YEAR ? 'Nothing has happened yet.' : '';
  return (
    <>
      <header className={`hud${side ? ' hud--side' : ''}`} ref={hud}>
        <div className="hud__row" data-looking={looking !== undefined || undefined}>
          <button type="button" className="hud__step" aria-label={`Look at ${shown - 1}`} aria-disabled={shown === FIRST_YEAR}
            onClick={() => {
              if (shown === FIRST_YEAR) return;
              setPlaying(false);
              lookAt(simId, shown - 1);
            }}>
            ‹
          </button>
          <h1 className="hud__year" ref={heading} tabIndex={-1}>
            {shown}<span className="visually-hidden">, {world.title}</span>
          </h1>
          {looking !== undefined && (
            <button type="button" className="hud__step" aria-label={`Look at ${shown + 1}`} onClick={further}>
              ›
            </button>
          )}
          <p className="hud__where">
            <strong>{world.title}</strong>
            <span className="hud__you"><span>You are {view.age}</span>{' '}<span>in {view.abroad ? 'western Europe' : PLACE_NAMES[view.home.place]}</span></span>
          </p>
          <Link className="game__link hud__leave" to={`/sim/${simId}`}>Leave</Link>
        </div>
        <div className="hud__ticks" aria-hidden="true">
          {YEARS.map((y) => <i key={y} className={y === shown ? 'is-you' : y <= year ? 'is-lived' : undefined} />)}
        </div>
        {!low && meters}
      </header>
      {/* Said once when the year changes; the words themselves stand in the panel. */}
      <p className="visually-hidden" role="status" aria-live={reading.on ? 'off' : undefined}>{looking !== undefined ? 'Looking back. ' : ''}{shown}. {what}</p>

      <LifeSheet
        ref={sheet}
        side={side}
        top={top}
        page={`${shown}/${card}`}
        onTaken={setTaken}
        onCover={onCover}
        onEscape={card ? closeCard : undefined}
        foot={
          card ? (
            <button type="button" className="game__go" onClick={closeCard}>Back to {shown}</button>
          ) : looking !== undefined ? (
            <>
              <button type="button" className="game__go" onClick={() => lookAt(simId, year)}>Back to {year}</button>
              <button type="button" className="game__other" onClick={() => setAsked(true)}>Start again from {shown}</button>
            </>
          ) : (
            <>
              <button type="button" className="game__go" onClick={() => {
                setPlaying(false);
                setStopped(undefined);
                goOn();
              }}>
                Next year
              </button>
              <button type="button" className="game__other game__play" data-playing={playing || undefined} onClick={playing ? pause : play}>
                {playing ? 'Pause' : 'Play'}
              </button>
            </>
          )
        }
      >
        {card ? (
          <MapCard opened={opened} lived={lived} records={records.slice(0, lived.length)} character={life.character} names={session.names} simId={simId} sim={sim} future={future} onWhere={onWhere} />
        ) : (
          <>
            <section aria-labelledby="year-what">
              <h2 className="game__h2" id="year-what">{shown === FIRST_YEAR ? 'This is you' : 'What happened'}</h2>
              <NumbersChanged simId={simId} />
              <ReadAloud reading={reading} />
              {shown === FIRST_YEAR ? (
                <>
                  <p className="year__who"><Told text={who} speaking={whoRead} /></p>
                  {news && <Events record={record} onWhere={onWhere} names={names} typedAloud={reading.local} speaking={newsRead} />}
                  <p><Told text={said} speaking={saidRead} /></p>
                  {year === FIRST_YEAR && Object.keys(choices).length + Object.keys(notes).length > 0 && (
                    <p>Your changes from before come along. Each one waits for its year, and you can still change it then.</p>
                  )}
                </>
              ) : (
                <Events record={record} before={before} note={notes[shown - 1]} onWhere={onWhere} names={names} typedAloud={reading.local} speaking={reading.speaking} />
              )}
              {stopped === shown && looking === undefined && <p className="game__small">Play stopped here. Press Play to go on.</p>}
              <CityWay view={view} without={without[shown - FIRST_YEAR].view} onCity={onCity} />
            </section>
            {low && meters}

            {looking !== undefined ? (
              <section aria-labelledby="year-chose">
                <h2 className="game__h2" id="year-chose">What you changed in {shown}</h2>
                <p>{chosen ? `${actionTitle(chosen, view)}.` : 'Nothing.'}{notes[shown] && <> You wrote: <q>{notes[shown]}</q></>}</p>
                <p className="game__small">You are looking back, so nothing can be changed here.</p>
              </section>
            ) : playing ? (
              <p className="game__small">Press Pause to change something in {shown}.</p>
            ) : (
              client && (
                <div className="year__choice">
                  <Suggestions
                    sim={sim} client={client} contexts={contexts} life={life} future={future} choices={past} year={shown} view={view}
                    chosen={chosen} note={notes[shown]} onAndIf={onAndIf} show={show?.year === shown ? show : undefined} onWhere={(title, refs) => onWhere({ title, refs })}
                    onChoose={(action) => {
                      const { [shown]: _, ...rest } = getSession(simId).choices;
                      updateSession(simId, { choices: action ? { ...rest, [shown]: action } : rest });
                    }}
                    onNote={(text) => {
                      const { [shown]: _, ...rest } = getSession(simId).notes;
                      updateSession(simId, { notes: text ? { ...rest, [shown]: text } : rest });
                    }}
                  />
                </div>
              )
            )}

            <People records={records.slice(0, lived.length)} names={names} onPerson={(id) => {
              row.current = id;
              onPerson(id);
            }} />

            {looking === undefined && client && (
              <section aria-labelledby="year-andif">
                <h2 className="game__h2" id="year-andif">What could happen</h2>
                <p>See 100 lives like yours with something happening and without it.</p>
                <button type="button" className="game__other" onClick={() => onAndIf()}>And if?</button>
              </section>
            )}

            <SaveLife simId={simId} />

            <CityNews sim={sim} simId={simId} future={future} year={shown} />
            <p className="game__small year__foot">
              A possible life, not a prediction or advice. <Link to={`/sim/${simId}/about`}>How this works</Link>
            </p>
          </>
        )}
      </LifeSheet>

      {asked && (
        <AskSheet what={`Start again from ${shown}`} onGo={startAgain} onClose={() => setAsked(false)}>
          <Again simId={simId} year={shown} until={year} choices={choices} notes={notes} views={(y) => records[Math.min(y, year) - FIRST_YEAR].view} />
        </AskSheet>
      )}
    </>
  );
}

type MeterProps = { matter: Matter; view: LifeView; start: LifeView; onOpen: (title: string, lines: string[]) => void };

function Meter({ matter, view, start, onOpen }: MeterProps) {
  const { main, detail, level } = describe(matter, view);
  const first = view.year === start.year;
  const change = sinceStart(matter, view, start);
  const name = MATTER_LABELS[matter];
  return (
    <li className="meter">
      <button type="button" onClick={() => onOpen(`${name}: ${main}`, [...(detail ? [`${detail}.`] : []), ...(first ? [] : [`${change}.`]), 'It starts from what you entered for 2026, and these numbers move it.'])}>
        <span className="meter__name">{name}</span>{' '}
        <span className="meter__main">{main}</span>{' '}
        {level !== undefined && (
          <span className="meter__level" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i <= level ? 'is-on' : undefined} />)}
          </span>
        )}
        {first ? detail && <span className="meter__more">{detail}</span> : <span className="meter__more">{change}</span>}
        <span className="visually-hidden">. Where does this come from?</span>
      </button>
    </li>
  );
}

function CityNews({ sim, simId, future, year }: { sim: SimulationData; simId: string; future: FutureId; year: Year }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 className="game__h2" id={id}>In the news</h2>
      {(['bucharest', 'romania'] as const).map((level) => {
        const news = getHeadlines(sim, future, level, year);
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
              <p className="game__small">No news items for this year.</p>
            )}
            <Link className="game__link" to={`/sim/${simId}/explore?future=${future}&year=${year}&level=${level}`}>
              Explore {LEVEL_NAMES[level]} in {year}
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
  notes: Partial<Record<Year, string>>;
  /** The life in a year, or, for a year still to come, as it is now. */
  views: (y: Year) => LifeView;
};

/** What is lost by starting again: all that was chosen or written from that year on. */
function Again({ simId, year, until, choices, notes, views }: AgainProps) {
  const lost = YEARS.filter((y) => y >= year && (choices[y] || notes[y]));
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
                {y}: {[choices[y] && actionTitle(choices[y], views(y)), notes[y] && `“${notes[y]}”`].filter(Boolean).join(', ')}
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
