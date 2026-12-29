import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { beginLife, clearSession, getSession, lifeInProgress, updateSession, useSession } from '../../src/life/session';
import type { Life } from '../../src/life/types';

const life: Life = {
  seed: 'x',
  character: { gender: 'woman', age: 34, work: 'office', pay: 1000, partner: false, partnerPay: 0, children: [], home: 'rent', savings: 0, matters: ['money'] },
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
});
