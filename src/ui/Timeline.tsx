import { useEffect, useState } from 'react';
import type { Dispatch } from 'react';
import { FIRST_YEAR, LAST_YEAR, LEVELS, FUTURE_IDS } from '../data/schema';
import type { SimulationData } from '../data/schema';
import { YEAR_MS } from '../sim/timeline';
import type { TimelineAction, TimelineState } from '../sim/timeline';
import { LEVEL_NAMES } from './labels';
import './Timeline.css';

const SPEEDS = [0.5, 1, 2] as const;

export type TimelineProps = { data: SimulationData; state: TimelineState; dispatch: Dispatch<TimelineAction> };

export function Timeline({ data, state, dispatch }: TimelineProps) {
  const { future, year, level, playing, speed } = state;
  const [showWhy, setShowWhy] = useState(false);

  // One timer while playing; cleared on pause, on a speed change and on unmount.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => dispatch({ type: 'tick' }), YEAR_MS / speed);
    return () => clearInterval(id);
  }, [playing, speed, dispatch]);

  const current = data.manifest.futures.find((f) => f.id === future);
  const reasoning = data.assumptions.find((a) => a.id === current?.likelihood.assumption)?.reasoning;

  return (
    <div className="controls">
      <div className="futures" role="group" aria-label="Future">
        {FUTURE_IDS.map((id) => {
          const f = data.manifest.futures.find((m) => m.id === id);
          if (!f) return null;
          return (
            <button
              key={id}
              type="button"
              className="future"
              aria-pressed={future === id}
              onClick={() => dispatch({ type: 'setFuture', future: id })}
            >
              <span className="future__title">{f.title}</span>
              <span className="future__odds">
                {f.likelihood.percent}% likely <em>speculative</em>
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" className="link-btn" aria-expanded={showWhy}
        aria-controls="likelihood-why" onClick={() => setShowWhy((v) => !v)}>
        Why this likelihood?
      </button>
      {showWhy && (
        <p className="why" id="likelihood-why">
          {current?.title}: {reasoning ?? 'No reasoning recorded for this estimate.'}
        </p>
      )}

      <div className="levels" role="group" aria-label="Level">
        {LEVELS.map((l) => (
          <button key={l} type="button" className="btn" aria-pressed={level === l} onClick={() => dispatch({ type: 'setLevel', level: l })}>
            {LEVEL_NAMES[l]}
          </button>
        ))}
      </div>

      <div className="scrub">
        <button type="button" className="btn btn--play" onClick={() => dispatch({ type: playing ? 'pause' : 'play' })}>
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

      <div className="speeds" role="group" aria-label="Speed">
        {SPEEDS.map((s) => (
          <button key={s} type="button" className="btn" aria-pressed={speed === s} onClick={() => dispatch({ type: 'setSpeed', speed: s })}>
            {s}x
          </button>
        ))}
      </div>
    </div>
  );
}
