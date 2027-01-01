import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fingerprint, isSaving, readSaved, rememberNumbers, type Saved } from '../../src/life/saved';
import { addChange, againFrom, beginLife, clearSession, forgetLife, getSession, keepLife, lifeInProgress, lookAt, nextYear, openSaved, replayLife, setAnswer, setPlan, settleNames, takeBack, updateSession, useSession } from '../../src/life/session';
import { liveTo } from '../../src/life/engine';
import type { Choices, Life, LifeView, PersonId } from '../../src/life/types';
import { person, testContext } from './testNumbers';

const life: Life = {
  seed: 'x',
  character: { gender: 'woman', age: 34, work: 'office', pay: 1000, partner: false, partnerPay: 0, children: [], place: 'titan', home: 'rent', savings: 0, matters: ['money'] },
};

beforeEach(() => {
  localStorage.clear();
  clearSession('mini');
});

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

  it('lives again in another drawn world with the same luck, and a new life has the world of its seed', () => {
    beginLife('mini', life, 'drawn');
    expect(lifeInProgress(getSession('mini'))).toEqual({ future: 'drawn', year: 2026 });
    updateSession('mini', { choices: { 2027: 'course' } });
    setPlan('mini', 2026, 50);
    replayLife('mini', { ...getSession('mini').life!, world: 'w2' }, 'drawn');
    expect(getSession('mini')).toMatchObject({ future: 'drawn', choices: { 2027: 'course' }, life: { seed: 'x', world: 'w2', plans: { 2026: 50 } } });
    // A plan and going back leave it the world it has.
    setPlan('mini', 2026, 0);
    expect(getSession('mini').life!.world).toBe('w2');
    againFrom('mini', 2026, []);
    expect(getSession('mini').life).toEqual({ ...life, world: 'w2' });
  });

  it('keeps the changes of a year in the order in which they were chosen', () => {
    beginLife('mini', life, 'managed');
    const now = () => getSession('mini').choices;
    addChange('mini', 2026, 'check');
    expect(now()).toEqual({ 2026: 'check' });
    addChange('mini', 2026, 'save');
    addChange('mini', 2026, 'raise');
    addChange('mini', 2026, 'save');
    expect(now()).toEqual({ 2026: ['check', 'save', 'raise'] });
    takeBack('mini', 2026, 'save');
    takeBack('mini', 2026, 'check');
    expect(now()).toEqual({ 2026: 'raise' });
    takeBack('mini', 2026, 'raise');
    expect(now()).toEqual({});
    // A year that is over stays as it was lived, and in 2040 nothing is chosen any more.
    updateSession('mini', { year: 2030, choices: { 2027: 'course' } });
    addChange('mini', 2027, 'check');
    takeBack('mini', 2027, 'course');
    addChange('mini', 2040, 'check');
    expect(now()).toEqual({ 2027: 'course' });
  });

  it('keeps what the reader decided until the year is lived again, and not for another life', () => {
    beginLife('mini', life, 'managed');
    const said = () => getSession('mini').life!.answers;
    setAnswer('mini', 2026, 'argueMore', 'time');
    setAnswer('mini', 2026, 'argueMore', 'counsel');
    setPlan('mini', 2026, 50);
    expect(getSession('mini').life).toMatchObject({ plans: { 2026: 50 }, answers: { 2026: { argueMore: 'counsel' } } });
    updateSession('mini', { year: 2028 });
    setAnswer('mini', 2026, 'argueMore', 'time');
    setAnswer('mini', 2028, 'argueMore', 'time');
    expect(said()).toEqual({ 2026: { argueMore: 'counsel' }, 2028: { argueMore: 'time' } });
    const { life: lived } = getSession('mini');
    againFrom('mini', 2027, []);
    expect(said()).toEqual({ 2026: { argueMore: 'counsel' } });
    setAnswer('mini', 2027, 'argueMore', 'time');
    setAnswer('mini', 2027, 'argueMore');
    expect(said()).toEqual({ 2026: { argueMore: 'counsel' } });
    replayLife('mini', lived!, 'managed');
    expect(said()).toEqual(lived!.answers);
    beginLife('mini', lived!, 'managed');
    expect(getSession('mini').life).toEqual(life);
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
    againFrom('mini', 2029, []);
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

const KEY = 'simulations.life.mini';
const saved = () => readSaved('mini') as Saved;
/** What another tab does to the storage, and how this one hears of it. */
const elsewhere = (value: string | null, key: string | null = KEY) => {
  if (key === null) localStorage.clear();
  else if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  window.dispatchEvent(new StorageEvent('storage', { key, newValue: value }));
};

describe('a plan for saving', () => {
  const plans = () => getSession('mini').life!.plans;
  const at = (year: 2026 | 2030 | 2040) => {
    beginLife('mini', life, 'managed');
    updateSession('mini', { year });
  };

  it('belongs to the life, from its year on', () => {
    at(2026);
    setPlan('mini', 2026, 50);
    updateSession('mini', { year: 2030 });
    setPlan('mini', 2030, 0);
    expect(plans()).toEqual({ 2026: 50, 2030: 0 });
    setPlan('mini', 2030, 25);
    expect(plans()).toEqual({ 2026: 50, 2030: 25 });
  });

  it('that changes nothing is not kept', () => {
    at(2026);
    setPlan('mini', 2026, 'usual');
    expect(getSession('mini').life).toEqual(life);
    setPlan('mini', 2026, 50);
    updateSession('mini', { year: 2030 });
    setPlan('mini', 2030, 75);
    setPlan('mini', 2030, 50);
    expect(plans()).toEqual({ 2026: 50 });
    setPlan('mini', 2030, 'usual');
    expect(plans()).toEqual({ 2026: 50, 2030: 'usual' });
  });

  it('cannot change a year already lived, nor 2040, nor a life that is not there', () => {
    setPlan('mini', 2026, 50);
    expect(getSession('mini').life).toBeUndefined();
    at(2030);
    setPlan('mini', 2029, 50);
    expect(plans()).toBeUndefined();
    at(2040);
    setPlan('mini', 2040, 50);
    expect(plans()).toBeUndefined();
  });

  it('goes with "start again from" up to that year only, stays on a replay, and a new life has none', () => {
    at(2026);
    setPlan('mini', 2026, 50);
    updateSession('mini', { year: 2030 });
    setPlan('mini', 2030, 0);
    replayLife('mini', getSession('mini').life!, 'fractured');
    expect(plans()).toEqual({ 2026: 50, 2030: 0 });
    updateSession('mini', { year: 2034 });
    againFrom('mini', 2030, []);
    expect(plans()).toEqual({ 2026: 50 });
    againFrom('mini', 2026, []);
    expect(getSession('mini').life).toEqual(life);
    setPlan('mini', 2026, 75);
    beginLife('mini', getSession('mini').life!, 'managed');
    expect(getSession('mini').life).toEqual(life);
  });
});

describe('names', () => {
  const family: Life = { seed: 'x', character: { ...life.character, partner: true, partnerPay: 900, children: [12, 7], parents: { mother: 70 } } };
  const all = { partner1: 'Dan', partner2: 'Radu', child1: 'Ana', child2: 'Ion', child3: 'Eva', mother: 'Mama' } as const;
  const lived = (...years: PersonId[][]) => years.map((ids) => ({ people: ids.map((id) => ({ id })) })) as unknown as LifeView[];

  it('on a replay only those of 2026 keep theirs, and a new life has none', () => {
    beginLife('mini', family, 'managed');
    updateSession('mini', { names: all });
    replayLife('mini', { ...family, seed: 'y' }, 'fractured');
    expect(getSession('mini').names).toEqual({ partner1: 'Dan', child1: 'Ana', child2: 'Ion', mother: 'Mama' });
    beginLife('mini', life, 'managed');
    updateSession('mini', { names: all });
    replayLife('mini', life, 'managed');
    expect(getSession('mini').names).toEqual({});
  });

  it('from an earlier year on, those who came later lose theirs; those who had died or left by then keep it', () => {
    beginLife('mini', family, 'managed');
    updateSession('mini', { names: all, year: 2036 });
    keepLife('mini');
    againFrom('mini', 2030, lived(['partner1', 'child1', 'child2', 'mother'], ['child1', 'child2', 'child3']));
    const left = { partner1: 'Dan', child1: 'Ana', child2: 'Ion', child3: 'Eva', mother: 'Mama' };
    expect(getSession('mini').names).toEqual(left);
    // The saved life has the same, also when it is opened and lived again after that.
    expect(saved().names).toEqual(left);
    clearSession('mini');
    openSaved('mini', saved());
    againFrom('mini', 2026, lived(['partner1', 'child1', 'child2', 'mother']));
    expect(saved().names).toEqual({ partner1: 'Dan', child1: 'Ana', child2: 'Ion', mother: 'Mama' });
    openSaved('mini', saved());
    updateSession('mini', { names: all });
    replayLife('mini', family, 'fractured');
    expect(saved().names).toEqual({ partner1: 'Dan', child1: 'Ana', child2: 'Ion', mother: 'Mama' });
  });

  it('in a real life: a child born later the second time has no name yet', () => {
    const ctx = testContext('managed', { 'conceive.under30': 100, 'conceive.30to34': 100, 'separation.under40': 0, 'separation.over40': 0 });
    const one: Life = { seed: 'n', character: person({ age: 30, partner: true, partnerPay: 900 }) };
    const years = (choices: Choices, to: number) => liveTo(one, ctx, choices, to).map((r) => r.view);
    expect(years({ 2027: 'child' }, 2035).at(-1)!.people.find((p) => p.id === 'child1')!.since).toBe(2028);
    beginLife('mini', one, 'managed');
    updateSession('mini', { year: 2035, choices: { 2027: 'child' }, names: { child1: 'Ana', partner1: 'Dan' } });
    againFrom('mini', 2027, years({ 2027: 'child' }, 2027));
    expect(getSession('mini').names).toEqual({ partner1: 'Dan' });
  });

  describe('in a life opened with other numbers than it was saved with', () => {
    const contexts = { 'ai-boom': testContext('ai-boom'), fractured: testContext('fractured'), managed: testContext('managed') };
    const left = { partner1: 'Dan', child1: 'Ana', child2: 'Ion', mother: 'Mama' };
    const kept = (sim: string, numbers: string) => {
      beginLife('mini', family, 'managed');
      updateSession('mini', { names: all, year: 2036 });
      keepLife('mini');
      const s = { ...saved(), numbers };
      localStorage.setItem(`simulations.life.${sim}`, JSON.stringify(s));
      clearSession('mini');
      return s;
    };

    it('only those of people who were there in 2026 stay', () => {
      rememberNumbers('known', contexts);
      openSaved('known', kept('known', 'older'));
      expect(getSession('known')).toMatchObject({ names: left, from: 'older', namesDropped: true });
      openSaved('known', kept('known', fingerprint(contexts.managed)));
      expect(getSession('known')).toMatchObject({ names: all, namesDropped: false });
    });

    it('also when the numbers are loaded only after it was opened', () => {
      openSaved('later', kept('later', 'older'));
      expect(getSession('later').names).toEqual(all);
      rememberNumbers('later', contexts);
      settleNames('later');
      expect(getSession('later').names).toEqual(left);
    });

    it('a name given since is kept the next time, and the older numbers are remembered until the life goes on', () => {
      rememberNumbers('known', contexts);
      openSaved('known', kept('known', 'older'));
      updateSession('known', { names: { ...left, child3: 'Mara' } });
      const again = readSaved('known') as Saved;
      expect(again).toMatchObject({ numbers: fingerprint(contexts.managed), from: 'older' });
      clearSession('known');
      openSaved('known', again);
      expect(getSession('known')).toMatchObject({ names: { ...left, child3: 'Mara' }, from: 'older' });
      nextYear('known');
      expect(readSaved('known')).not.toHaveProperty('from');
    });
  });

  it('go with the life', () => {
    beginLife('mini', family, 'managed');
    updateSession('mini', { names: all });
    beginLife('mini', life, 'managed');
    expect(getSession('mini').names).toEqual({});
  });
});

describe('saving a life', () => {
  it('writes nothing until the reader asks', () => {
    beginLife('mini', life, 'managed');
    nextYear('mini');
    updateSession('mini', { choices: { 2027: 'course' }, names: { mother: 'Mama' } });
    expect(localStorage.length).toBe(0);
  });

  it('then writes every change by itself', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    expect(getSession('mini').saveFailed).toBe(false);
    nextYear('mini');
    expect(saved().year).toBe(2027);
    updateSession('mini', { choices: { 2027: 'course' } });
    expect(saved().choices).toEqual({ 2027: 'course' });
    updateSession('mini', { notes: { 2027: 'a cat' } });
    expect(saved().notes).toEqual({ 2027: 'a cat' });
    updateSession('mini', { names: { mother: 'Mama' } });
    expect(saved().names).toEqual({ mother: 'Mama' });
    againFrom('mini', 2026, []);
    expect(saved()).toMatchObject({ year: 2026, choices: {} });
    replayLife('mini', { ...life, seed: 'y' }, 'fractured');
    expect(saved()).toMatchObject({ future: 'fractured', life: { seed: 'y' } });
  });

  it('writes nothing for looking back', () => {
    beginLife('mini', life, 'managed');
    updateSession('mini', { year: 2030 });
    keepLife('mini');
    const set = vi.spyOn(Storage.prototype, 'setItem');
    lookAt('mini', 2028);
    expect(set).not.toHaveBeenCalled();
  });

  it('a new life leaves the saved one as it is, until the reader saves again', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    nextYear('mini');
    clearSession('mini');
    expect(isSaving('mini')).toBe(false);
    beginLife('mini', { ...life, seed: 'new' }, 'fractured');
    nextYear('mini');
    expect(saved()).toMatchObject({ year: 2027, life: { seed: 'x' } });
    keepLife('mini');
    expect(saved().life.seed).toBe('new');
  });

  it('also when the new life begins without the old one having been cleared', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    beginLife('mini', { ...life, seed: 'new' }, 'fractured');
    expect(saved().life.seed).toBe('x');
    expect(isSaving('mini')).toBe(false);
  });

  it('says when a write fails, goes on, and tries again at the next change', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    nextYear('mini');
    expect(getSession('mini')).toMatchObject({ year: 2027, saveFailed: true });
    full.mockRestore();
    nextYear('mini');
    expect(getSession('mini').saveFailed).toBe(false);
    expect(saved().year).toBe(2028);
  });

  it('says when the first save fails, and saves nothing later by itself', () => {
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    beginLife('mini', life, 'managed');
    keepLife('mini');
    expect(getSession('mini').saveFailed).toBe(true);
    full.mockRestore();
    nextYear('mini');
    expect(localStorage.length).toBe(0);
  });

  it('forgets, and writes no more', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    forgetLife('mini');
    nextYear('mini');
    expect(localStorage.length).toBe(0);
    expect(getSession('mini')).toMatchObject({ year: 2027 });
  });

  it('opens the saved life where it was, and goes on saving it', () => {
    beginLife('mini', life, 'managed');
    updateSession('mini', { year: 2031, choices: { 2027: 'course' }, names: { mother: 'Mama' } });
    keepLife('mini');
    const kept = saved();
    clearSession('mini');
    openSaved('mini', kept);
    expect(getSession('mini')).toMatchObject({ stage: 'year', year: 2031, future: 'managed', life, choices: { 2027: 'course' }, names: { mother: 'Mama' }, draft: life.character, from: kept.numbers });
    expect(isSaving('mini')).toBe(true);
    nextYear('mini');
    expect(saved().year).toBe(2032);
    expect(getSession('mini').from).toBeUndefined();
  });

  it('a life forgotten in another tab is not written back', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    elsewhere(null);
    expect(isSaving('mini')).toBe(false);
    nextYear('mini');
    expect(localStorage.length).toBe(0);
  });

  it('nor when all storage was cleared, or the word of it has not arrived yet', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    elsewhere(null, null);
    expect(isSaving('mini')).toBe(false);
    keepLife('mini');
    localStorage.clear();
    nextYear('mini');
    expect(localStorage.length).toBe(0);
    expect(isSaving('mini')).toBe(false);
  });

  it('nor is a life written over that another tab has saved since, until the reader saves again', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    elsewhere(JSON.stringify({ ...saved(), year: 2035 }));
    expect(isSaving('mini')).toBe(false);
    nextYear('mini');
    expect(saved().year).toBe(2035);
    keepLife('mini');
    nextYear('mini');
    expect(saved().year).toBe(2028);
  });

  it('also when the word of that write has not arrived yet', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    localStorage.setItem(KEY, JSON.stringify({ ...saved(), year: 2035 }));
    nextYear('mini');
    expect(saved().year).toBe(2035);
    expect(isSaving('mini')).toBe(false);
    expect(getSession('mini').saveFailed).toBeFalsy();
  });

  it('says that it is no longer saved because of another tab, until the reader saves it again or it ends', () => {
    const lost = () => {
      beginLife('mini', life, 'managed');
      keepLife('mini');
      expect(getSession('mini').savedElsewhere).toBeUndefined();
      elsewhere(JSON.stringify({ ...saved(), year: 2035 }));
      expect(getSession('mini').savedElsewhere).toBe(true);
      nextYear('mini');
      expect(getSession('mini').savedElsewhere).toBe(true);
    };
    lost();
    keepLife('mini');
    expect(getSession('mini').savedElsewhere).toBeUndefined();
    lost();
    forgetLife('mini');
    expect(getSession('mini').savedElsewhere).toBeUndefined();
    lost();
    openSaved('mini', saved());
    expect(getSession('mini').savedElsewhere).toBeUndefined();
    lost();
    beginLife('mini', life, 'managed');
    expect(getSession('mini').savedElsewhere).toBeUndefined();
    // Before the word of it arrives, the next change finds out.
    keepLife('mini');
    localStorage.removeItem(KEY);
    nextYear('mini');
    expect(getSession('mini').savedElsewhere).toBe(true);
    // A life that was never saved lost nothing.
    clearSession('mini');
    beginLife('mini', life, 'managed');
    elsewhere('{}');
    expect(getSession('mini').savedElsewhere).toBeUndefined();
  });

  it('goes on saving when the storage tells of something else', () => {
    beginLife('mini', life, 'managed');
    keepLife('mini');
    elsewhere('x', 'simulations.life.other');
    elsewhere('x', 'something');
    expect(isSaving('mini')).toBe(true);
  });

  it('tells screens when another tab changes what is saved', () => {
    const { result } = renderHook(() => useSession('mini'));
    const before = result.current;
    act(() => elsewhere('{}'));
    expect(result.current).not.toBe(before);
  });
});
