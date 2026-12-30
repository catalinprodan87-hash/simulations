import { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { assumptionReasoning, getCharacterUpdate, nameAndAge } from '../data/query';
import type { FutureId, SimulationData } from '../data/schema';
import { futureTone } from './tone';
import { initialStory, sceneToTimeline, storyEnded, storyProgress, storyReducer } from '../sim/story';
import { getStoredVoice, pickVoice, sceneSpeech, setStoredVoice, voiceId, voiceLabels } from './narration';
import { useReadAloud } from './useReadAloud';
import { BackToSim } from './BackToSim';
import { CharacterCard } from './CharacterCard';
import type { FigureCardProps } from './FigureCard';
import { FigureCard } from './FigureCard';
import { LikelihoodOdds } from './LikelihoodOdds';
import { IndicatorChart } from './IndicatorChart';
import { MapView } from './MapView';
import { Sheet } from './Sheet';
import { FigureTile } from './FigureTile';
import { StoryCaption } from './StoryCaption';
import { LEVEL_NAMES } from './labels';
import { useIsPhone } from './media';
import './Chart.css';
import './Panel.css';
import './Story.css';

/** How often the clock ticks while playing. */
const TICK_MS = 100;
/** One tick never counts more than this, so a sleeping laptop does not skip a story. */
const MAX_STEP_MS = 500;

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

  // Read aloud. Speech runs only while the scene is playing, the tab is showing and its speech is unfinished; every other
  // case (pause, a sheet, a hidden tab, a new scene, off, leaving) stops it. Paused means silent: turning read aloud on
  // while paused speaks nothing until Play, which then speaks the scene.
  const { index: sceneIndex, sceneRun = 0 } = state;
  const chunks = useMemo(() => sceneSpeech(scenes[sceneIndex]), [scenes, sceneIndex]);
  const aloud = useReadAloud({
    active: !!state.readAloud && state.playing && !ended && !state.speechDone,
    runKey: `${sceneIndex} ${sceneRun}`,
    chunks,
    pick: (voices, chosen, deviceOnly) => pickVoice(deviceOnly ? voices.filter((v) => v.localService !== false) : voices, chosen),
    remembered: getStoredVoice,
    remember: setStoredVoice,
    onStart: () => dispatch({ type: 'speechStart' }), // the stall cap counts from here
    onDone: () => dispatch({ type: 'speechDone' }),
  });
  const speechAvailable = aloud.supported;
  const readAloud = !!state.readAloud && speechAvailable;
  const rankedVoices = aloud.voices;
  const voiceOptionLabels = useMemo(() => voiceLabels(rankedVoices), [rankedVoices]);
  const voiceSelectId = useId();
  // Chunk 0 is the year and place, n is sentence n - 1 of the caption.
  const speakingChunk = aloud.speakingChunk;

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
  const otherFutures = data.manifest.futures.map((m) => m.id).filter((f) => f !== future);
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
                    aloud.fromClick(!readAloud);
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
                  value={rankedVoices.some((v) => voiceId(v) === aloud.chosen) ? aloud.chosen : ''}
                  onChange={(e) => aloud.choose(e.target.value || undefined)}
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
            <ul className="tiles">
              {focusIndicators.map((def) => (
                <li key={def.id}>
                  <FigureTile data={data} future={future} level={level} year={year} def={def} onOpen={openChart} className="story__indicator" />
                </li>
              ))}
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
