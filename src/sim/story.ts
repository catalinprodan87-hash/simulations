import type { FutureId, StoryScene } from '../data/schema';
import { initialTimeline, type TimelineState } from './timeline';

export type StoryState = {
  future: FutureId;
  index: number;
  playing: boolean;
  elapsedInScene: number;
  /** Set by `hold` (a sheet opened): whether the story was playing then. Cleared by `release`. */
  resumeOnRelease?: boolean;
  /** Read aloud is on: a scene may not end before its speech has. Absent when off. */
  readAloud?: boolean;
  /** The current scene's speech has ended (or failed). Absent until then, and again on every new scene. */
  speechDone?: boolean;
  /** Counts every new run of a scene (next, prev even on scene 0, restart, auto-advance): read aloud speaks again on each. Only counted while read aloud is on. */
  sceneRun?: number;
  /** Read aloud: `elapsedInScene` when the current speech (re)started. The stall cap counts from here. */
  speechFrom?: number;
};

/** Read aloud: how long past its time a scene waits for speech that never reports back (a browser can lose the event). */
export const MAX_SPEECH_WAIT_MS = 15_000;

export type StoryAction =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'tick'; ms: number }
  | { type: 'restart' }
  | { type: 'hold' }
  | { type: 'release' }
  | { type: 'readAloud'; on: boolean }
  | { type: 'speechDone' }
  | { type: 'speechStart' };

/** A story starts on its first scene and plays at once (the viewer chose "Watch a future"). */
export const initialStory = (future: FutureId): StoryState => ({ future, index: 0, playing: true, elapsedInScene: 0 });

const DEFAULT_SPEED = initialTimeline().speed;

/** The map and panel state for a scene: its year and level, in this future, paused. */
export function sceneToTimeline(scene: StoryScene, future: FutureId): TimelineState {
  return { future, year: scene.year, level: scene.level, playing: false, speed: DEFAULT_SPEED };
}

/** The story is over: stopped on the last scene with all of its time used. */
export function storyEnded(s: StoryState, scenes: StoryScene[]): boolean {
  const last = scenes.length - 1;
  // Read aloud: a last scene still waiting for its speech is paused, not over.
  return last >= 0 && !s.playing && s.index === last && s.elapsedInScene >= scenes[last].durationMs && (!s.readAloud || !!s.speechDone);
}

/** 0 to 1 across the whole story. */
export function storyProgress(s: StoryState, scenes: StoryScene[]): number {
  const total = scenes.reduce((a, x) => a + x.durationMs, 0);
  if (total <= 0) return 0;
  const before = scenes.slice(0, s.index).reduce((a, x) => a + x.durationMs, 0);
  const inside = Math.min(s.elapsedInScene, scenes[s.index]?.durationMs ?? 0);
  return Math.min(1, Math.max(0, (before + inside) / total));
}

/**
 * Pure. The scene list is passed first so the reducer knows durations: `useReducer(storyReducer(scenes), ...)`.
 * Durations are positive (the schema and validator say so), so a tick always makes progress.
 */
export const storyReducer =
  (scenes: StoryScene[]) =>
  (s: StoryState, a: StoryAction): StoryState => {
    const last = scenes.length - 1;
    if (last < 0) return s;
    // A new scene always gets its own speech.
    const fresh = ({ speechDone, speechFrom, ...rest }: StoryState): StoryState => (rest.readAloud ? { ...rest, sceneRun: (rest.sceneRun ?? 0) + 1 } : rest);
    const quiet = ({ speechDone, speechFrom, ...rest }: StoryState): StoryState => rest;
    const finish = (): StoryState => ({
      ...quiet(s),
      index: last,
      playing: false,
      elapsedInScene: scenes[last].durationMs,
      ...(s.readAloud ? { speechDone: true } : {}),
    });
    switch (a.type) {
      case 'play':
        return storyEnded(s, scenes) ? fresh({ ...s, index: 0, playing: true, elapsedInScene: 0 }) : { ...s, playing: true };
      case 'pause':
        return { ...s, playing: false };
      case 'hold':
        // Decided here, on the latest state, so a tick that just ended the story is never mistaken for "playing".
        return s.resumeOnRelease === undefined ? { ...s, playing: false, resumeOnRelease: s.playing } : s;
      case 'release': {
        if (s.resumeOnRelease === undefined) return s;
        const { resumeOnRelease, ...rest } = s;
        return { ...rest, playing: resumeOnRelease && !storyEnded(s, scenes) };
      }
      case 'restart':
        return fresh({ ...s, index: 0, playing: true, elapsedInScene: 0 });
      case 'next':
        return s.index >= last ? finish() : fresh({ ...s, index: s.index + 1, elapsedInScene: 0 });
      case 'prev':
        return fresh({ ...s, index: Math.max(0, s.index - 1), elapsedInScene: 0 });
      case 'readAloud': {
        const { readAloud, ...rest } = quiet(s);
        // Turning it off ends a story paused in the last scene's wait (its time is used up, as with read-aloud off); turning
        // it on at the end panel keeps the story ended.
        return a.on ? { ...rest, readAloud: true, ...(storyEnded(s, scenes) ? { speechDone: true } : {}) } : rest;
      }
      case 'speechStart':
        return s.readAloud ? { ...s, speechFrom: s.elapsedInScene } : s;
      case 'speechDone':
        return s.readAloud && !s.speechDone ? { ...s, speechDone: true } : s;
      case 'tick': {
        if (!s.playing || !Number.isFinite(a.ms) || a.ms <= 0) return s;
        let index = s.index;
        let elapsed = s.elapsedInScene + a.ms;
        let next = s;
        while (elapsed >= scenes[index].durationMs) {
          // Read aloud: the scene has had its time but not all of its speech, so it waits (its time keeps counting) until
          // the speech ends or MAX_SPEECH_WAIT_MS, counted from the speech's (re)start plus the scene's time: every start gets the
          // same budget as a first start, so a restarted speech can run its full length.
          const dur = scenes[index].durationMs;
          const waiting = !!next.readAloud && !next.speechDone;
          const deadline = (next.speechFrom ?? 0) + dur + MAX_SPEECH_WAIT_MS;
          if (waiting && elapsed < deadline) return { ...next, index, elapsedInScene: elapsed };
          if (index === last) return finish();
          if (waiting) {
            elapsed = Math.max(0, elapsed - deadline); // the cap fired: only the overshoot carries on
          } else {
            const held = index === s.index && s.elapsedInScene >= dur;
            elapsed -= dur;
            if (held) elapsed = Math.min(elapsed, a.ms); // the wait is not carried into the next scene
          }
          index++;
          next = fresh(next);
        }
        return { ...next, index, elapsedInScene: elapsed };
      }
    }
  };
