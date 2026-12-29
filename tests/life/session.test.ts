import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { againFrom, beginLife, clearSession, getSession, lifeInProgress, lookAt, nextYear, replayLife, updateSession, useSession } from '../../src/life/session';
import type { Life } from '../../src/life/types';

const life: Life = {
  seed: 'x',
  character: { gender: 'woman', age: 34, work: 'office', pay: 1000, partner: false, partnerPay: 0, children: [], place: 'titan', home: 'rent', savings: 0, matters: ['money'] },
};

beforeEach(() => clearSession('mini'));

describe('the life in memory', () => {
  it('starts empty, separately for each simulation', () => {
    updateSession('other', { question: 3 });
    expect(getSession('mini')).toMatchObject({ stage: 'start', question: 0, year: 2026, choices: {} });
    expect(lifeInProgress(getSession('mini'))).toBeNull();
  });

  it('beginning a life forgets the choices of the one before', () => {
    updateSession('mini', { choices: { 2027: 'course' }, notes: { 2028: 'a cat' }, year: 2033 });
    beginLife('mini', life, 'managed');
    expect(getSession('mini')).toMatchObject({ stage: 'year', year: 2026, choices: {}, notes: {}, future: 'managed' });
    expect(lifeInProgress(getSession('mini'))).toEqual({ future: 'managed', year: 2026 });
  });

  it('tells screens about changes', () => {
    const { result } = renderHook(() => useSession('mini'));
    act(() => updateSession('mini', { question: 2 }));
    expect(result.current.question).toBe(2);
    act(() => clearSession('mini'));
    expect(result.current.question).toBe(0);
  });

  it('goes on a year at a time and ends in 2040', () => {
    beginLife('mini', life, 'managed');
    nextYear('mini');
    expect(getSession('mini')).toMatchObject({ stage: 'year', year: 2027 });
    updateSession('mini', { year: 2039 });
    nextYear('mini');
    nextYear('mini');
    expect(getSession('mini')).toMatchObject({ stage: 'end', year: 2040 });
  });

  it('looks at an earlier year and comes back to the one being lived', () => {
    beginLife('mini', life, 'managed');
    updateSession('mini', { year: 2031 });
    lookAt('mini', 2028);
    expect(getSession('mini')).toMatchObject({ stage: 'year', year: 2031, looking: 2028 });
    expect(lifeInProgress(getSession('mini'))).toEqual({ future: 'managed', year: 2031 });
    lookAt('mini', 2031);
    expect(getSession('mini').looking).toBeUndefined();
    updateSession('mini', { year: 2040, stage: 'end' });
    lookAt('mini', 2030);
    expect(getSession('mini')).toMatchObject({ stage: 'year', looking: 2030 });
    lookAt('mini', 2040);
    expect(getSession('mini')).toMatchObject({ stage: 'end', looking: undefined });
  });

  it('starts again from a year without the choices and words from that year on', () => {
    beginLife('mini', life, 'managed');
    updateSession('mini', { year: 2033, looking: 2029, choices: { 2027: 'course', 2029: 'club', 2031: 'buy' }, notes: { 2028: 'a cat', 2030: 'a dog' } });
    againFrom('mini', 2029);
    expect(getSession('mini')).toMatchObject({ stage: 'year', year: 2029, looking: undefined, life });
    expect(getSession('mini').choices).toEqual({ 2027: 'course' });
    expect(getSession('mini').notes).toEqual({ 2028: 'a cat' });
  });

  it('replays in another future or with other luck, with the same choices and words', () => {
    beginLife('mini', life, 'managed');
    updateSession('mini', { year: 2040, stage: 'end', choices: { 2027: 'course' }, notes: { 2028: 'a cat' } });
    replayLife('mini', { ...life, seed: 'y' }, 'fractured');
    expect(getSession('mini')).toMatchObject({ stage: 'year', year: 2026, future: 'fractured', life: { seed: 'y' }, choices: { 2027: 'course' }, notes: { 2028: 'a cat' } });
  });
});
