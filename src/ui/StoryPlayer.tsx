import { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { assumptionReasoning, getCharacterUpdate, nameAndAge, getIndicator, trendArrow } from '../data/query';
import { FUTURE_IDS, type FutureId, type SimulationData } from '../data/schema';
import { futureTone } from './tone';
import { initialStory, sceneToTimeline, storyEnded, storyProgress, storyReducer } from '../sim/story';
import { getStoredVoice, pickVoice, rankVoices, sceneSpeech, setStoredVoice, voiceId, voiceLabels } from './narration';
import { BackToSim } from './BackToSim';
import { CharacterCard } from './CharacterCard';
import type { FigureCardProps } from './FigureCard';
import { FigureCard } from './FigureCard';
import { LikelihoodOdds } from './LikelihoodOdds';
import { IndicatorChart } from './IndicatorChart';
import { MapView } from './MapView';
import { Sheet } from './Sheet';
import { StoryCaption } from './StoryCaption';
import { LEVEL_NAMES, formatValue } from './labels';
import { useIsPhone } from './media';
import { ConfidenceChip } from './ConfidenceChip';
import './Chart.css';
import './Panel.css';
import './Story.css';

const ARROW_WORDS = { '↑': 'rising', '↓': 'falling', '→': 'steady', '': '' } as const;
/** How often the clock ticks while playing. */
const TICK_MS = 100;
/** One tick never counts more than this, so a sleeping laptop does not skip a story. */
const MAX_STEP_MS = 500;

/** The browser can read text aloud (feature-detected when the player renders; nothing is stored). */
const canSpeak = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

type Props = { id: string; data: SimulationData; future: FutureId };

export function StoryPlayer({ id, data, future }: Props) {
  const phone = useIsPhone();
  const story = data.futures[future].story!;
  const scenes = story.scenes;
  const reducer = useMemo(() => storyReducer(scenes), [scenes]);
  const [state, dispatch] = useReducer(reducer, future, initialStory);
  const [chartId, setChartId] = useState<string>();
  const [characterId, setCharacterId] = useState<string>();
  const [figure, setFigure] = useState<FigureCardProps>();
  const [whyOpen, setWhyOpen] = useState(false);
  const speechAvailable = canSpeak();
  const [tabHidden, setTabHidden] = useState(() => typeof document !== 'undefined' && document.hidden);

  const scene = scenes[state.index];
  const ended = storyEnded(state, scenes);
  const timeline = useMemo(() => sceneToTimeline(scene, future), [scene, future]);
  const { year, level } = timeline;

  // One clock, only while playing. Time while the page is hidden is never counted.
  useEffect(() => {
    if (!state.playing) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const step = now - last;
      last = now;
      if (document.hidden) return;
      dispatch({ type: 'tick', ms: Math.min(step, MAX_STEP_MS) });
    }, TICK_MS);
    const resync = () => {
      last = performance.now();
    };
    document.addEventListener('visibilitychange', resync);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', resync);
    };
  }, [state.playing]);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Voices can arrive after the page loads (Chrome fills the list late), so they are kept in a ref and refreshed.
  // The ranked English voices (state, so the picker fills in when they arrive). The speech effect reads them through a ref.
  const [rankedVoices, setRankedVoices] = useState<SpeechSynthesisVoice[]>([]);
  const voices = useRef<SpeechSynthesisVoice[]>([]);
  const voiceOptionLabels = useMemo(() => voiceLabels(rankedVoices), [rankedVoices]);
  // The voice the reader chose (the voiceURI), remembered in this browser only.
  const [chosenVoice, setChosenVoice] = useState<string | undefined>(getStoredVoice);
  const chosenRef = useRef(chosenVoice);
  // Counts voice changes that really change the voice in effect; the speech effect restarts on it (never on late voices).
  const [voiceRun, setVoiceRun] = useState(0);
  const voiceSelectId = useId();
  // The voice the live run speaks with (undefined: the browser's default), so a new choice is compared with what is heard.
  const speakingVoice = useRef<SpeechSynthesisVoice | undefined>(undefined);
  // A network voice failed (offline): until voices change or the network is back, go straight to a local voice.
  const networkFailed = useRef(false);
  const voiceFor = (uri: string | undefined) =>
    pickVoice(networkFailed.current ? voices.current.filter((v) => v.localService !== false) : voices.current, uri);
  useEffect(() => {
    if (!speechAvailable) return;
    const synth = window.speechSynthesis;
    const load = () => {
      networkFailed.current = false;
      voices.current = synth.getVoices?.() ?? [];
      setRankedVoices(rankVoices(voices.current));
    };
    load();
    const online = () => {
      networkFailed.current = false;
    };
    synth.addEventListener?.('voiceschanged', load);
    window.addEventListener('online', online);
    return () => {
      synth.removeEventListener?.('voiceschanged', load);
      window.removeEventListener('online', online);
    };
  }, [speechAvailable]);

  // Read aloud. Speech runs only while the scene is playing, the tab is showing and its speech is unfinished; every other
  // case (pause, a sheet, a hidden tab, a new scene, off, leaving) ends the effect, and its cleanup cancels the speech.
  // Paused means silent: turning read aloud on while paused speaks nothing until Play, which then speaks the scene.
  // `live` ignores events from an utterance we cancelled ourselves (Chrome reports those as errors).
  const readAloud = !!state.readAloud && speechAvailable;
  const speechDone = !!state.speechDone;
  const speakNow = readAloud && state.playing && !ended && !tabHidden && !speechDone;
  const { index: sceneIndex, sceneRun = 0 } = state;
  // Turning it on is a user gesture, and iOS only speaks inside one: that first speak is synchronous. Every other run waits
  // one task, so the cancel of the previous scene settles before the new queue starts. If it is turned on while paused
  // nothing speaks and the flag waits: the next run (Play, Watch again, closing a sheet) then speaks synchronously, which is
  // fine because each of those is a click too.
  const fromGesture = useRef(false);
  // The chunk being spoken, from its utterance's start event: 0 is the year and place, n is sentence n - 1 of the caption.
  // Undefined when nothing is spoken, or when the browser never reports a start (then nothing lights up).
  // It carries the scene run it was started in: a new scene renders once before the cleanup below clears the old chunk.
  const [speaking, setSpeaking] = useState<{ chunk: number; index: number; run: number }>();
  const speakingChunk = speaking?.index === sceneIndex && speaking.run === sceneRun ? speaking.chunk : undefined;
  useEffect(() => {
    if (!speakNow) return;
    const synth = window.speechSynthesis;
    let live = true;
    let attempt = 0; // a new attempt (the local-voice retry) makes events from the old one stale
    const timers: ReturnType<typeof setTimeout>[] = [];
    // Held here so the browser cannot garbage-collect an utterance mid-speech and lose its events.
    const held: SpeechSynthesisUtterance[] = [];
    const chunks = sceneSpeech(scenes[sceneIndex]);
    const run = (voice: SpeechSynthesisVoice | undefined, canRetry: boolean) => {
      const mine = ++attempt;
      const alive = () => live && mine === attempt;
      const done = () => {
        if (!alive()) return;
        setSpeaking(undefined);
        dispatch({ type: 'speechDone' });
      };
      held.length = 0;
      speakingVoice.current = voice;
      chunks.forEach((text, i) => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = voice ? voice.lang.replace('_', '-') : 'en-GB';
        u.rate = 1;
        if (voice) u.voice = voice;
        u.onstart = () => {
          if (alive()) setSpeaking({ chunk: i, index: sceneIndex, run: sceneRun });
        };
        u.onerror = (e) => {
          if (!alive()) return;
          // A network voice that fails (offline): try the scene once more with the best voice on the device.
          if (canRetry && voice?.localService === false && (e.error === 'network' || e.error === 'synthesis-failed')) {
            attempt++;
            setSpeaking(undefined);
            networkFailed.current = true;
            synth.cancel();
            const local = pickVoice(voices.current.filter((v) => v.localService !== false), chosenRef.current);
            timers.push(setTimeout(() => live && run(local, false), 0));
            return;
          }
          done(); // "not-allowed", "synthesis-failed": never stall the story
        };
        if (i === chunks.length - 1) u.onend = done;
        held.push(u);
      });
      dispatch({ type: 'speechStart' }); // the stall cap counts from here
      synth.resume?.(); // Chrome can be stuck paused
      held.forEach((u) => synth.speak(u));
    };
    const start = () => run(voiceFor(chosenRef.current), true);
    if (fromGesture.current) {
      fromGesture.current = false;
      start();
    } else {
      timers.push(setTimeout(start, 0));
    }
    return () => {
      live = false;
      timers.forEach(clearTimeout);
      held.length = 0;
      setSpeaking(undefined);
      synth.cancel();
    };
  }, [speakNow, sceneIndex, sceneRun, scenes, voiceRun]);

  // Someone reading a chart or a card should not have the story move on under them: the reducer holds the story
  // (pausing it) and releases it when the sheet closes, resuming only if it was playing and has not ended meanwhile.
  const sheetOpenRef = useRef(false);
  sheetOpenRef.current = chartId !== undefined || characterId !== undefined || figure !== undefined;

  // The end panel takes focus so a screen reader hears it, but never while a sheet is open.
  const endRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (ended && !sheetOpenRef.current) endRef.current?.focus();
  }, [ended]);

  const pauseForSheet = useCallback(() => dispatch({ type: 'hold' }), []);
  const closeSheet = useCallback((clear: () => void) => {
    clear();
    dispatch({ type: 'release' });
  }, []);
  const openChart = useCallback((v: string) => { pauseForSheet(); setChartId(v); }, [pauseForSheet]);
  const openCharacter = useCallback((v: string) => { pauseForSheet(); setCharacterId(v); }, [pauseForSheet]);
  const openFigure = useCallback((v: FigureCardProps) => { pauseForSheet(); setFigure({ ...v, year }); }, [pauseForSheet, year]);
  const ignoreZoom = useCallback(() => {}, []);

  // After "Watch again" focus goes to Pause, not to the button that vanished.
  const playRef = useRef<HTMLButtonElement>(null);
  const restarted = useRef(false);
  useEffect(() => {
    if (restarted.current && !ended) {
      restarted.current = false;
      playRef.current?.focus();
    }
  }, [ended]);

  const focusIndicators = scene.focusIndicators.flatMap((iid) => data.manifest.indicators.filter((d) => d.id === iid));
  const people = data.futures[future].characters;
  const focusPeople = scene.focusCharacters.flatMap((cid) => people.filter((c) => c.id === cid));
  const chartDef = data.manifest.indicators.find((d) => d.id === chartId);
  const character = people.find((c) => c.id === characterId);
  const otherFutures = FUTURE_IDS.filter((f) => f !== future);
  const futureTitle = (f: FutureId) => data.manifest.futures.find((m) => m.id === f)?.title ?? f;
  const percent = Math.round(storyProgress(state, scenes) * 100);
  /** One progress segment per scene: done scenes are full, the current one fills with its time, later ones are empty. */
  const segmentPercent = (i: number) =>
    i === state.index ? Math.min(100, Math.round((state.elapsedInScene / scene.durationMs) * 100)) : i < state.index ? 100 : 0;
  const base = `/sim/${id}`;

  return (
    <main className={`story${phone ? ' story--phone' : ''}${ended ? ' story--ended' : ''}`} data-tone={futureTone(data.manifest.futures, future)}>
      <header className="story__head">
        <BackToSim id={id} title={data.manifest.title} className="story__back" />
        <p className="story__count">
          Scene {state.index + 1} of {scenes.length}
        </p>
        <h1 className="story__title" tabIndex={-1}>{story.title}</h1>
      </header>

      <div className="story__stage">
        <div className="story__map">
          <MapView
            data={data}
            state={timeline}
            camera={scene.camera}
            highlight={scene.focusCharacters}
            cameraKey={state.index}
            onZoomLevel={ignoreZoom}
            onSelectCharacter={openCharacter}
            onSelectFigure={openFigure}
          />
        </div>

        {/* The scene's headline: the year straddles the map's lower edge, the place sits beside or under it. */}
        {!ended && (
          <h2 className="story__when">
            <span className="story__year">{year}</span>
            <span className="visually-hidden">{' · '}</span>
            <span className="story__place">{LEVEL_NAMES[level]}</span>
          </h2>
        )}

        <div className="story__side">
          <section className="story__card" aria-label="This scene">
            <div
              className="story__progress"
              role="progressbar"
              aria-label="Story progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              {scenes.map((_, i) => (
                <span key={i} className="story__seg">
                  <span className="story__seg-fill" style={{ width: `${segmentPercent(i)}%` }} />
                </span>
              ))}
            </div>

            {ended ? (
              <div className="story__end">
                <h2 className="story__end-title" ref={endRef} tabIndex={-1}>
                  End of this future
                </h2>
                <ul className="story__end-links">
                  {otherFutures.map((f) => {
                    const m = data.manifest.futures.find((x) => x.id === f);
                    return (
                      <li key={f}>
                        <Link to={`${base}/story/${f}`} className="story__link story__watch" data-tone={futureTone(data.manifest.futures, f)}>
                          Watch {futureTitle(f)}
                          {m && (
                            <span className="story__odds">
                              {' '}
                              <LikelihoodOdds percent={m.likelihood.percent} confidence={m.likelihood.confidence} />
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                  <li>
                    <button type="button" className="story__why-btn" aria-expanded={whyOpen} aria-controls="story-why"
                      onClick={() => setWhyOpen((v) => !v)}>
                      Why these likelihoods?
                    </button>
                    <div className="story__why" id="story-why" hidden={!whyOpen}>
                      {otherFutures.map((f) => {
                        const m = data.manifest.futures.find((x) => x.id === f);
                        return (
                          <p key={f}>
                            {futureTitle(f)}: {assumptionReasoning(data, m?.likelihood.assumption) ?? 'No reasoning recorded for this estimate.'}
                          </p>
                        );
                      })}
                      <p>
                        <Link to={`${base}/about`}>More on how this works</Link>
                      </p>
                    </div>
                  </li>
                  <li>
                    <Link to={`${base}/compare?year=2040&level=world`} className="story__link">
                      Compare the futures in 2040
                    </Link>
                  </li>
                  <li>
                    <Link to={`${base}/explore?future=${future}`} className="story__link">
                      Explore freely
                    </Link>
                  </li>
                  <li>
                    <button type="button" className="story__link story__again" onClick={() => {
                        restarted.current = true;
                        dispatch({ type: 'restart' });
                      }}>
                      Watch again
                    </button>
                  </li>
                </ul>
              </div>
            ) : (
              // Changes once per scene, never on a tick, so a screen reader announces each scene once.
              <p className="story__narration" aria-live={readAloud ? 'off' : 'polite'} aria-atomic="true">
                <span className="visually-hidden">
                  {year}, {LEVEL_NAMES[level]}.{' '}
                </span>
                <StoryCaption text={scene.narration} speaking={speakingChunk ? speakingChunk - 1 : undefined} />
              </p>
            )}

            <div className="story__controls">
              <button type="button" className="story__ctl" aria-label="Previous scene" onClick={() => dispatch({ type: 'prev' })}>
                <span aria-hidden="true">‹ </span>Previous
              </button>
              <button
                type="button"
                ref={playRef}
                className="story__ctl story__ctl--main"
                onClick={() => dispatch({ type: state.playing ? 'pause' : 'play' })}
              >
                <span aria-hidden="true">{state.playing ? '❚❚ ' : '▶ '}</span>
                {state.playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="story__ctl" aria-label="Next scene" onClick={() => dispatch({ type: 'next' })}>
                Next<span aria-hidden="true"> ›</span>
              </button>
            </div>
            <div className="story__extras">
              {speechAvailable && (
                <button
                  type="button"
                  className="story__aloud"
                  aria-pressed={readAloud}
                  onClick={() => {
                    fromGesture.current = !readAloud;
                    dispatch({ type: 'readAloud', on: !readAloud });
                  }}
                >
                  <span aria-hidden="true">{readAloud ? '🔊 ' : '🔈 '}</span>Read aloud
                </button>
              )}
              <Link to={`${base}/explore?future=${future}&year=${year}&level=${level}`} className="story__jump">
                Jump into Explore here
              </Link>
            </div>
            {readAloud && rankedVoices.length >= 2 && (
              <div className="story__voice">
                <label className="story__voice-label" htmlFor={voiceSelectId}>Voice</label>
                <select
                  id={voiceSelectId}
                  className="story__voice-select"
                  value={rankedVoices.some((v) => voiceId(v) === chosenVoice) ? chosenVoice : ''}
                  onChange={(e) => {
                    const uri = e.target.value || undefined;
                    const before = voiceFor(chosenRef.current);
                    const after = voiceFor(uri);
                    setStoredVoice(uri);
                    chosenRef.current = uri;
                    setChosenVoice(uri);
                    // Picking the voice already in use changes nothing. Otherwise the scene is read again with the new one,
                    // through the normal path (one task after the cancel). No gesture flag is touched here: speech is already
                    // unlocked while it is live, and a flag waiting for Play must stay.
                    if (speakNow ? after !== speakingVoice.current : before !== after) setVoiceRun((n) => n + 1);
                  }}
                >
                  <option value="">Automatic (best available)</option>
                  {rankedVoices.map((v, i) => (
                    <option key={`${i}-${voiceId(v)}`} value={voiceId(v)}>
                      {voiceOptionLabels[i]}
                    </option>
                  ))}
                </select>
                <p className="story__voice-help">Want a more natural voice? Your device's speech settings can add better ones.</p>
              </div>
            )}
          </section>

          <section className="story__focus" aria-label="In focus">
            <h3 className="panel__sub">Numbers in focus</h3>
            <ul className="indicators">
              {focusIndicators.map((def) => {
                const point = getIndicator(data, future, level, def.id, year);
                const arrow = trendArrow(getIndicator(data, future, level, def.id, year - 1)?.value, point?.value);
                return (
                  <li key={def.id}>
                    <button type="button" className="indicator story__indicator" onClick={() => openChart(def.id)}>
                      <span className="indicator__label">{def.label}</span>
                      {point ? (
                        <span className="indicator__value">
                          {formatValue(point.value)} <small>{def.unit}</small>
                          {arrow && (
                            <span className="indicator__arrow">
                              {' '}
                              <span aria-hidden="true">{arrow}</span>
                              <span className="visually-hidden">, {ARROW_WORDS[arrow]}</span>
                            </span>
                          )}{' '}
                          <ConfidenceChip confidence={point.confidence} />
                        </span>
                      ) : (
                        <span className="indicator__value indicator__value--none">
                          — <small>no data</small>
                        </span>
                      )}
                      <span className="visually-hidden">, open chart</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {focusPeople.length > 0 && <h3 className="panel__sub">People in focus</h3>}
            <ul className="people">
              {focusPeople.map((c) => (
                <li key={c.id}>
                  <button type="button" className="person" onClick={() => openCharacter(c.id)}>
                    <span className="person__name">
                      {nameAndAge(c, year)}
                    </span>
                    <span className="person__update">{getCharacterUpdate(data, future, c.id, year) ?? 'No update this year.'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {chartDef && (
        <Sheet title={`${chartDef.label} (${chartDef.unit})`.replace(/ \(\)$/, '')} onClose={() => closeSheet(() => setChartId(undefined))}>
          <IndicatorChart data={data} indicatorId={chartDef.id} level={level} future={future} year={year} />
        </Sheet>
      )}
      {character && (
        <Sheet title={character.name} onClose={() => closeSheet(() => setCharacterId(undefined))}>
          <CharacterCard character={character} year={year} />
        </Sheet>
      )}
      {figure && (
        <Sheet title="Someone on the map" onClose={() => closeSheet(() => setFigure(undefined))}>
          <FigureCard {...figure} />
        </Sheet>
      )}
    </main>
  );
}
