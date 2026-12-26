import { describe, expect, it } from 'vitest';
import { parseYearParam, SPEEDS, initialTimeline, startStateFromParams, timelineReducer, YEAR_MS, FIRST_YEAR, LAST_YEAR } from '../../src/sim/timeline';

describe('timelineReducer', () => {
  it('has the expected constants and initial state', () => {
    expect(YEAR_MS).toBe(6000);
    expect(FIRST_YEAR).toBe(2026);
    expect(LAST_YEAR).toBe(2040);
    expect(initialTimeline()).toEqual({ future: 'ai-boom', year: 2026, level: 'world', playing: false, speed: 1 });
  });
  it('tick advances the year by 1', () => {
    const s = { ...initialTimeline(), playing: true };
    expect(timelineReducer(s, { type: 'tick' }).year).toBe(2027);
  });
  it('tick at 2040 stays and stops playing', () => {
    const s = { ...initialTimeline(), year: 2040, playing: true };
    const n = timelineReducer(s, { type: 'tick' });
    expect(n.year).toBe(2040);
    expect(n.playing).toBe(false);
  });
  it('play at 2040 restarts at 2026', () => {
    const n = timelineReducer({ ...initialTimeline(), year: 2040 }, { type: 'play' });
    expect(n.year).toBe(2026);
    expect(n.playing).toBe(true);
  });
  it('pause stops playing', () => {
    expect(timelineReducer({ ...initialTimeline(), playing: true }, { type: 'pause' }).playing).toBe(false);
  });
  it('setYear clamps', () => {
    expect(timelineReducer(initialTimeline(), { type: 'setYear', year: 2050 }).year).toBe(2040);
    expect(timelineReducer(initialTimeline(), { type: 'setYear', year: 2000 }).year).toBe(2026);
  });
  it('setFuture keeps year, level and playing', () => {
    const s = { ...initialTimeline(), year: 2033, level: 'bucharest' as const, playing: true };
    const n = timelineReducer(s, { type: 'setFuture', future: 'fractured' });
    expect(n).toMatchObject({ future: 'fractured', year: 2033, level: 'bucharest', playing: true });
  });
  it('setLevel and setSpeed update their fields', () => {
    expect(timelineReducer(initialTimeline(), { type: 'setLevel', level: 'romania' }).level).toBe('romania');
    expect(timelineReducer(initialTimeline(), { type: 'setSpeed', speed: 2 }).speed).toBe(2);
  });
  it('setYear rounds fractions and treats a non-finite year as the first year', () => {
    expect(timelineReducer(initialTimeline(), { type: 'setYear', year: 2030.5 }).year).toBe(2031);
    expect(timelineReducer(initialTimeline(), { type: 'setYear', year: 2030.4 }).year).toBe(2030);
    expect(timelineReducer({ ...initialTimeline(), year: 2035 }, { type: 'setYear', year: NaN }).year).toBe(2026);
    expect(timelineReducer({ ...initialTimeline(), year: 2035 }, { type: 'setYear', year: Infinity }).year).toBe(2026);
  });
  it('exports the speeds once', () => {
    expect(SPEEDS).toEqual([0.5, 1, 2]);
  });
});

describe('startStateFromParams', () => {
  const p = (s: string) => startStateFromParams(new URLSearchParams(s));
  it('defaults to the initial state without params', () => {
    expect(p('')).toEqual(initialTimeline());
  });
  it('reads valid future, year and level', () => {
    expect(p('future=managed&year=2033&level=bucharest')).toEqual({ ...initialTimeline(), future: 'managed', year: 2033, level: 'bucharest' });
  });
  it('ignores invalid values one by one', () => {
    expect(p('future=nope&year=2050&level=mars')).toEqual(initialTimeline());
    expect(p('year=abc')).toEqual(initialTimeline());
    expect(p('year=2030.5')).toEqual(initialTimeline());
    expect(p('year=&future=fractured')).toEqual({ ...initialTimeline(), future: 'fractured' });
  });
});

describe('parseYearParam', () => {
  it('accepts digits from 2026 to 2040', () => {
    expect(parseYearParam('2026')).toBe(2026);
    expect(parseYearParam('2040')).toBe(2040);
  });
  it('rejects everything else', () => {
    for (const bad of [null, '', '2025', '2041', '20x0', '2030.5', '-2030', ' 2030', '0x7e0']) expect(parseYearParam(bad)).toBeNull();
  });
});

it("open shows an address's view, paused, and keeps the reader's speed", () => {
  const playing = { ...initialTimeline(), playing: true, speed: 2 as const };
  const view = { ...initialTimeline(), future: 'managed' as const, year: 2035, level: 'romania' as const };
  expect(timelineReducer(playing, { type: 'open', view })).toEqual({ future: 'managed', year: 2035, level: 'romania', playing: false, speed: 2 });
});
