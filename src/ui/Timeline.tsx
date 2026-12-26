import { useEffect, useState } from 'react';
import type { Dispatch } from 'react';
import { Link } from 'react-router-dom';
import { FIRST_YEAR, LAST_YEAR, LEVELS, FUTURE_IDS } from '../data/schema';
import type { SimulationData } from '../data/schema';
import { SPEEDS, YEAR_MS } from '../sim/timeline';
import type { TimelineAction, TimelineState } from '../sim/timeline';
import { assumptionReasoning } from '../data/query';
import { ConfidenceChip } from './ConfidenceChip';
import { CONFIDENCE_LABELS, LEVEL_NAMES } from './labels';
import { futureTone } from './tone';
import './Timeline.css';

export type TimelineProps = {
  data: SimulationData;
  state: TimelineState;
  dispatch: Dispatch<TimelineAction>;
  /**
   * 'all' is the full control block (desktop). The phone's bottom sheet shows it in two parts:
   * 'bar' (Play, year, slider; also runs the timer) and 'rest' (speed, futures, levels).
   */
  part?: 'all' | 'bar' | 'rest';
};

export function Timeline({ data, state, dispatch, part = 'all' }: TimelineProps) {
  const { future, year, level, playing, speed } = state;
  const [showWhy, setShowWhy] = useState(false);

  // One timer while playing; cleared on pause, on a speed change and on unmount.
  useEffect(() => {
    if (!playing || part === 'rest') return;
    const id = setInterval(() => dispatch({ type: 'tick' }), YEAR_MS / speed);
    return () => clearInterval(id);
  }, [playing, speed, dispatch, part]);

  const current = data.manifest.futures.find((f) => f.id === future);
  const reasoning = assumptionReasoning(data, current?.likelihood.assumption);

  const futureList = data.manifest.futures;
  const tight = futureList.some((f) => f.likelihood.percent < 15 || f.shortTitle.length > 9);
  const tone = futureTone(futureList, future);
  const futures = (
    <>
      <div className="split__label">
        <span>How likely is each future?</span>
        {current && <ConfidenceChip confidence={current.likelihood.confidence} />}
      </div>
      <div className={`split${tight ? ' split--tight' : ''}`} role="group" aria-label="Future" data-tone={tone}>
        {FUTURE_IDS.map((id) => {
          const f = futureList.find((m) => m.id === id);
          if (!f) return null;
          return (
            <button
              key={id}
              type="button"
              className="split__seg"
              data-tone={futureTone(futureList, id)}
              aria-pressed={future === id}
              style={{ flexGrow: f.likelihood.percent }}
              onClick={() => dispatch({ type: 'setFuture', future: id })}
            >
              <span className="split__title">{f.shortTitle}</span>{' '}
              <span className="split__odds">
                {f.likelihood.percent}% <span className="split__likely">likely</span>
              </span>
              <span className="visually-hidden">, {CONFIDENCE_LABELS[f.likelihood.confidence]}</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="link-btn" aria-expanded={showWhy}
        aria-controls="likelihood-why" onClick={() => setShowWhy((v) => !v)}>
        Why these likelihoods?
      </button>
      <p className="why" id="likelihood-why" hidden={!showWhy}>
        {current?.title}: {reasoning ?? 'No reasoning recorded for this estimate.'}{' '}
        <Link to={`/sim/${data.manifest.id}/about`}>More on how this works</Link>
      </p>

    </>
  );
  const levels = (
    <>
      <div className="levels" role="group" aria-label="Level">
        {LEVELS.map((l) => (
          <button key={l} type="button" className="btn" aria-pressed={level === l} onClick={() => dispatch({ type: 'setLevel', level: l })}>
            {LEVEL_NAMES[l]}
          </button>
        ))}
      </div>

    </>
  );
  const scrub = (
    <>
      <div className="scrub" data-tone={tone}>
        <button type="button" className="btn" onClick={() => dispatch({ type: playing ? 'pause' : 'play' })}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <label className="scrub__label">
          <span className="scrub__year">{year}</span>
          <input
            type="range"
            aria-label="Year"
            min={FIRST_YEAR}
            max={LAST_YEAR}
            step={1}
            value={year}
            onChange={(e) => {
              const y = Number(e.target.value);
              dispatch({ type: 'setYear', year: y });
              if (y >= LAST_YEAR && playing) dispatch({ type: 'pause' });
            }}
          />
        </label>
      </div>

    </>
  );
  const speeds = (
    <>
      <div className="speeds" role="group" aria-label="Speed">
        {SPEEDS.map((s) => (
          <button key={s} type="button" className="btn" aria-pressed={speed === s} onClick={() => dispatch({ type: 'setSpeed', speed: s })}>
            {s}x
          </button>
        ))}
      </div>
    </>
  );

  if (part === 'bar') return <div className="controls controls--bar">{scrub}</div>;
  if (part === 'rest') {
    return (
      <div className="controls controls--rest">
        {futures}
        {levels}
        {speeds}
      </div>
    );
  }
  return (
    <div className="controls" data-tone={tone}>
      {futures}
      {levels}
      {scrub}
      {speeds}
    </div>
  );
}
