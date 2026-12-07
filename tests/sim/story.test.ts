import { describe, expect, it } from 'vitest';
import type { StoryScene } from '../../src/data/schema';
import { MAX_SPEECH_WAIT_MS, sceneToTimeline, storyEnded, storyProgress, storyReducer, initialStory, type StoryState } from '../../src/sim/story';

const scene = (year: number, durationMs: number, level: StoryScene['level'] = 'world'): StoryScene => ({
  year,
  level,
  camera: { center: [0, 0], zoom: 2 },
  narration: `Scene ${year}`,
  focusIndicators: ['happiness'],
  focusCharacters: ['c01'],
  durationMs,
});
const scenes = [scene(2026, 1000), scene(2030, 2000, 'romania'), scene(2040, 1000, 'bucharest')];
const reduce = storyReducer(scenes);
const at = (index: number, elapsedInScene = 0, playing = true): StoryState => ({ future: 'managed', index, playing, elapsedInScene });

describe('storyReducer', () => {
  it('starts at scene 0, playing', () => {
    expect(initialStory('fractured')).toEqual({ future: 'fractured', index: 0, playing: true, elapsedInScene: 0 });
  });

  it('tick adds time inside a scene', () => {
    expect(reduce(at(0), { type: 'tick', ms: 400 })).toEqual(at(0, 400));
  });

  it('tick past durationMs advances to the next scene and carries the leftover', () => {
    expect(reduce(at(0, 900), { type: 'tick', ms: 300 })).toEqual(at(1, 200));
  });

  it('tick carries leftover across several scenes', () => {
    expect(reduce(at(0), { type: 'tick', ms: 3500 })).toEqual(at(2, 500));
  });

  it('tick exactly at the end of a scene moves on with elapsed 0', () => {
    expect(reduce(at(0), { type: 'tick', ms: 1000 })).toEqual(at(1, 0));
  });

  it('tick past the end of the last scene stops, clamped to its duration', () => {
    const s = reduce(at(2, 900), { type: 'tick', ms: 5000 });
    expect(s).toEqual(at(2, 1000, false));
    expect(storyEnded(s, scenes)).toBe(true);
  });

  it('tick that runs through every remaining scene ends the story', () => {
    const s = reduce(at(0), { type: 'tick', ms: 99999 });
    expect(s).toEqual(at(2, 1000, false));
  });

  it('ignores ticks while paused', () => {
    const s = at(1, 300, false);
    expect(reduce(s, { type: 'tick', ms: 5000 })).toBe(s);
  });

  it('ignores negative or non-finite ticks', () => {
    const s = at(1, 300);
    expect(reduce(s, { type: 'tick', ms: -50 })).toBe(s);
    expect(reduce(s, { type: 'tick', ms: NaN })).toBe(s);
  });

  it('next goes to the next scene and resets elapsed', () => {
    expect(reduce(at(0, 700), { type: 'next' })).toEqual(at(1, 0));
  });

  it('next on the last scene ends the story', () => {
    const s = reduce(at(2, 100), { type: 'next' });
    expect(s).toEqual(at(2, 1000, false));
    expect(storyEnded(s, scenes)).toBe(true);
  });

  it('prev goes back and resets elapsed', () => {
    expect(reduce(at(2, 500), { type: 'prev' })).toEqual(at(1, 0));
  });

  it('prev at 0 stays at 0 with elapsed reset', () => {
    expect(reduce(at(0, 600), { type: 'prev' })).toEqual(at(0, 0));
  });

  it('prev from the ended state goes back one scene without playing', () => {
    const s = reduce(at(2, 1000, false), { type: 'prev' });
    expect(s).toEqual(at(1, 0, false));
    expect(storyEnded(s, scenes)).toBe(false);
  });

  it('play and pause toggle playing', () => {
    expect(reduce(at(1, 300, false), { type: 'play' })).toEqual(at(1, 300, true));
    expect(reduce(at(1, 300, true), { type: 'pause' })).toEqual(at(1, 300, false));
  });

  it('play when ended restarts from scene 0', () => {
    expect(reduce(at(2, 1000, false), { type: 'play' })).toEqual(at(0, 0, true));
  });

  it('restart plays again from the first scene', () => {
    expect(reduce(at(2, 1000, false), { type: 'restart' })).toEqual(at(0, 0, true));
  });

  it('is not ended while still on the last scene mid-way, or when paused mid-scene', () => {
    expect(storyEnded(at(2, 500, false), scenes)).toBe(false);
    expect(storyEnded(at(2, 1000, true), scenes)).toBe(false);
  });

  it('an empty scene list changes nothing', () => {
    const s = at(0);
    expect(storyReducer([])(s, { type: 'tick', ms: 10 })).toBe(s);
    expect(storyReducer([])(s, { type: 'next' })).toBe(s);
  });
});

describe('hold and release (a sheet opens and closes)', () => {
  it('hold pauses and remembers that it was playing', () => {
    const s = reduce(at(1, 300), { type: 'hold' });
    expect(s).toMatchObject({ index: 1, elapsedInScene: 300, playing: false, resumeOnRelease: true });
  });

  it('hold on a paused story remembers that it was paused', () => {
    expect(reduce(at(1, 300, false), { type: 'hold' })).toMatchObject({ playing: false, resumeOnRelease: false });
  });

  it('release resumes a story that was playing, and clears the flag', () => {
    const s = reduce(reduce(at(1, 300), { type: 'hold' }), { type: 'release' });
    expect(s).toEqual(at(1, 300, true));
    expect('resumeOnRelease' in s).toBe(false);
  });

  it('release leaves a story that was paused paused', () => {
    expect(reduce(reduce(at(1, 300, false), { type: 'hold' }), { type: 'release' })).toEqual(at(1, 300, false));
  });

  it('ticks while held change nothing', () => {
    const held = reduce(at(1, 300), { type: 'hold' });
    expect(reduce(held, { type: 'tick', ms: 99999 })).toBe(held);
  });

  it('a final tick that ends the story, then a hold, never restarts it on release', () => {
    const ended = reduce(at(2, 990), { type: 'tick', ms: 100 });
    const s = reduce(reduce(ended, { type: 'hold' }), { type: 'release' });
    expect(s).toEqual(at(2, 1000, false));
    expect(storyEnded(s, scenes)).toBe(true);
  });

  it('a hold while already held keeps the first answer', () => {
    const once = reduce(at(1, 300), { type: 'hold' });
    expect(reduce(once, { type: 'hold' })).toBe(once);
  });

  it('release without a hold changes nothing', () => {
    const s = at(1, 300);
    expect(reduce(s, { type: 'release' })).toBe(s);
  });
});

describe('sceneToTimeline', () => {
  it('carries the scene year and level, the future, and is paused at the default speed', () => {
    expect(sceneToTimeline(scenes[1], 'fractured')).toEqual({ future: 'fractured', year: 2030, level: 'romania', playing: false, speed: 1 });
  });
});

describe('storyProgress', () => {
  it('is the fraction of the whole story', () => {
    expect(storyProgress(at(0), scenes)).toBe(0);
    expect(storyProgress(at(1, 1000), scenes)).toBeCloseTo(0.5);
    expect(storyProgress(at(2, 500), scenes)).toBeCloseTo(0.875);
    expect(storyProgress(at(2, 1000, false), scenes)).toBe(1);
  });
  it('is 0 for no scenes and never leaves 0..1', () => {
    expect(storyProgress(at(0), [])).toBe(0);
    expect(storyProgress(at(2, 99999), scenes)).toBe(1);
  });
});

describe('storyReducer with read-aloud', () => {
  const on = (s: StoryState): StoryState => reduce(s, { type: 'readAloud', on: true });

  it('turning it on waits for speech; turning it off clears that', () => {
    const s = on(at(0, 300));
    expect(s.readAloud).toBe(true);
    expect(s.speechDone).toBeFalsy();
    expect(reduce(s, { type: 'readAloud', on: false }).readAloud).toBeFalsy();
  });

  it('a scene past its time does not advance until the speech is done', () => {
    let s = on(at(0));
    s = reduce(s, { type: 'tick', ms: 1500 });
    expect(s.index).toBe(0);
    expect(s.elapsedInScene).toBe(1500); // time keeps counting while it waits, so the stall guard can fire
    expect(storyProgress(s, scenes)).toBeCloseTo(1000 / 4000); // but the bar never goes past the scene
    expect(s.playing).toBe(true);
    s = reduce(s, { type: 'tick', ms: 1500 });
    expect(s.index).toBe(0);
    s = reduce(s, { type: 'speechDone' });
    s = reduce(s, { type: 'tick', ms: 100 });
    expect(s.index).toBe(1);
    expect(s.elapsedInScene).toBe(100);
    expect(s.speechDone).toBeFalsy(); // the new scene has its own speech
  });

  it('speech that ends early does not shorten the scene', () => {
    let s = reduce(on(at(0)), { type: 'speechDone' });
    s = reduce(s, { type: 'tick', ms: 900 });
    expect(s).toMatchObject({ index: 0, elapsedInScene: 900 });
  });

  it('the last scene does not end the story until its speech is done', () => {
    let s = on(at(2, 0));
    s = reduce(s, { type: 'tick', ms: 5000 });
    expect(s).toMatchObject({ index: 2, playing: true, elapsedInScene: 5000 });
    s = reduce(reduce(s, { type: 'speechDone' }), { type: 'tick', ms: 100 });
    expect(storyEnded(s, scenes)).toBe(true);
  });

  it('with read-aloud off the timing is unchanged', () => {
    expect(reduce(at(0, 900), { type: 'tick', ms: 300 })).toEqual(at(1, 200));
    expect(reduce(at(2, 900), { type: 'tick', ms: 300 }).playing).toBe(false);
  });

  it('next, prev and restart give the new scene a fresh speech', () => {
    const done = reduce(on(at(0)), { type: 'speechDone' });
    expect(reduce(done, { type: 'next' }).speechDone).toBeFalsy();
    expect(reduce({ ...done, index: 1 }, { type: 'prev' }).speechDone).toBeFalsy();
    expect(reduce(done, { type: 'restart' }).speechDone).toBeFalsy();
    expect(reduce(done, { type: 'next' }).readAloud).toBe(true);
  });

  it('pause, hold and release keep the speech state', () => {
    const s = on(at(0, 200));
    expect(reduce(s, { type: 'pause' }).speechDone).toBeFalsy();
    const done = reduce(s, { type: 'speechDone' });
    expect(reduce(reduce(done, { type: 'hold' }), { type: 'release' }).speechDone).toBe(true);
  });

  it('stall guard: a scene whose speech never reports back advances at durationMs + MAX_SPEECH_WAIT_MS', () => {
    expect(MAX_SPEECH_WAIT_MS).toBe(15_000);
    let s = on(at(0));
    s = reduce(s, { type: 'tick', ms: 500 });
    s = reduce(s, { type: 'tick', ms: 500 + MAX_SPEECH_WAIT_MS - 100 });
    expect(s.index).toBe(0);
    s = reduce(s, { type: 'tick', ms: 100 });
    expect(s).toMatchObject({ index: 1, elapsedInScene: 100 });
    expect(s.speechDone).toBeFalsy();
  });

  it('stall guard on the last scene ends the story at the cap', () => {
    let s = on(at(2, 0));
    s = reduce(s, { type: 'tick', ms: 1000 + MAX_SPEECH_WAIT_MS - 1 });
    expect(s.playing).toBe(true);
    s = reduce(s, { type: 'tick', ms: 1 });
    expect(storyEnded(s, scenes)).toBe(true);
  });

  it('speech done after a long wait gives the next scene only the current tick, not the whole wait', () => {
    let s = reduce(on(at(0)), { type: 'tick', ms: 6000 });
    s = reduce(reduce(s, { type: 'speechDone' }), { type: 'tick', ms: 100 });
    expect(s).toMatchObject({ index: 1, elapsedInScene: 100 });
  });

  it('with read-aloud off, ticks never run past a scene', () => {
    expect(reduce(at(0, 900), { type: 'tick', ms: 20_000 }).index).toBeGreaterThan(0);
  });

  it('sceneRun counts every new run of a scene while read-aloud is on: next, prev (even on scene 0), restart, auto-advance', () => {
    const run = (s: StoryState) => s.sceneRun ?? 0;
    const r = (index: number, elapsed = 0) => on(at(index, elapsed));
    expect(run(reduce(r(0), { type: 'next' }))).toBe(1);
    expect(run(reduce(r(0), { type: 'prev' }))).toBe(1);
    expect(run(reduce(r(1), { type: 'restart' }))).toBe(1);
    expect(run(reduce(reduce(r(0, 900), { type: 'speechDone' }), { type: 'tick', ms: 300 }))).toBe(1);
    expect(run(reduce(r(0, 100), { type: 'tick', ms: 300 }))).toBe(0);
    expect(run(reduce(at(0), { type: 'next' }))).toBe(0); // off: state unchanged from before
  });
});
