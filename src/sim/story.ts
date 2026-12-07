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
};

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
  | { type: 'speechDone' };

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
  return last >= 0 && !s.playing && s.index === last && s.elapsedInScene >= scenes[last].durationMs;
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
    const fresh = ({ speechDone, ...rest }: StoryState): StoryState => rest;
    const finish = (): StoryState => ({ ...s, index: last, playing: false, elapsedInScene: scenes[last].durationMs });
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
        const { readAloud, ...rest } = fresh(s);
        return a.on ? { ...rest, readAloud: true } : rest;
      }
      case 'speechDone':
        return s.readAloud && !s.speechDone ? { ...s, speechDone: true } : s;
      case 'tick': {
        if (!s.playing || !Number.isFinite(a.ms) || a.ms <= 0) return s;
        let index = s.index;
        let elapsed = s.elapsedInScene + a.ms;
        let next = s;
        while (elapsed >= scenes[index].durationMs) {
          // Read aloud: the scene has had its time but not all of its speech, so it waits at its end.
          if (next.readAloud && !next.speechDone) return { ...next, index, elapsedInScene: scenes[index].durationMs };
          if (index === last) return finish();
          elapsed -= scenes[index].durationMs;
          index++;
          next = fresh(next);
        }
        return { ...next, index, elapsedInScene: elapsed };
      }
    }
  };
