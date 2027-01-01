import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FUTURE_IDS, type FutureId } from '../../src/data/schema';
import { liveTo } from '../../src/life/engine';
import { MODEL, fingerprint, forgetSaved, hasSaved, isSaving, readSaved, rememberNumbers, saveLife, type Saved } from '../../src/life/saved';
import { beginLife, clearSession, getSession, updateSession } from '../../src/life/session';
import type { Start } from '../../src/life/factors';
import type { Character, Choices, Life, LifeContext, Person } from '../../src/life/types';
import { STRONG } from './oddsNumbers';
import { TEST_VALUES, drawnContext, oldTenure, testContext } from './testNumbers';

const KEY = 'simulations.life.mini';
const character: Character = {
  gender: 'woman', age: 34, work: 'looking', lastWork: 'office', pay: 1000, partner: true, partnerPay: 800, children: [4, 7],
  parents: { mother: 61, father: 'unknown' }, place: 'titan', home: 'rent', savings: 6000, homePay: 300, ill: true, matters: ['money', 'family'],
};
const life: Life = { seed: 'x', character };
const contexts = { 'ai-boom': testContext('ai-boom'), fractured: testContext('fractured'), managed: testContext('managed') };

/** A life under way, as the screens would have it. */
function lived() {
  beginLife('mini', life, 'fractured');
  updateSession('mini', { year: 2031, choices: { 2027: 'raise', 2035: 'club' }, notes: { 2028: 'adopt a cat' }, names: { partner1: 'Ana', mother: 'Mama' } });
  return getSession('mini');
}
const stored = () => JSON.parse(localStorage.getItem(KEY)!) as Saved;
/** What is read back after a change to what is stored. */
function read(change: (s: any) => void) {
  saveLife('mini', lived());
  const s = stored();
  change(s);
  localStorage.setItem(KEY, JSON.stringify(s));
  return readSaved('mini');
}

beforeEach(() => {
  localStorage.clear();
  clearSession('mini');
  rememberNumbers('mini', contexts);
});

describe('a saved life', () => {
  it('is nothing until it is saved', () => {
    lived();
    expect(localStorage.length).toBe(0);
    expect(readSaved('mini')).toBeNull();
    expect(hasSaved('mini')).toBe(false);
    expect(isSaving('mini')).toBe(false);
  });

  it('comes back as it was saved', () => {
    expect(saveLife('mini', lived())).toBe(true);
    expect(isSaving('mini')).toBe(true);
    expect(hasSaved('mini')).toBe(true);
    expect(readSaved('mini')).toEqual({
      v: 1, numbers: fingerprint(contexts.fractured), life, future: 'fractured', year: 2031, stage: 'year',
      choices: { 2027: 'raise', 2035: 'club' }, notes: { 2028: 'adopt a cat' }, names: { partner1: 'Ana', mother: 'Mama' },
    });
  });

  it('comes back with its plans for saving, and one saved before there were plans opens too', () => {
    const plans = { 2026: 50, 2031: 'usual', 2034: 0 } as const;
    const s = lived();
    saveLife('mini', { ...s, life: { ...s.life!, plans } });
    expect(readSaved('mini')).toMatchObject({ life: { ...life, plans } });
    // One as version 3 wrote it.
    saveLife('mini', lived());
    expect(stored().life).toEqual(life);
    expect(readSaved('mini')).toMatchObject({ life, choices: { 2027: 'raise' } });
    for (const bad of [{ 2026: 40 }, { 2026: '50' }, { 2040: 50 }, { 2025: 50 }, 50]) expect(read((x) => (x.life.plans = bad)), JSON.stringify(bad)).toBe('broken');
  });

  it('comes back with several changes a year, its answers and what is left out', () => {
    const answers = { 2028: { argueMore: 'time' }, 2030: { 'marksFall/child1': 'lessons', 'marksFall/child2': 'talkSchool' } } as const;
    const s = lived();
    const own: Life = { ...life, answers, character: { ...character, leaveOut: ['drugs', 'bullying'] } };
    saveLife('mini', { ...s, life: own, choices: { 2027: ['raise', 'check'], 2030: 'club' } });
    expect(readSaved('mini')).toMatchObject({ life: own, choices: { 2027: ['raise', 'check'], 2030: 'club' } });
    for (const bad of [['raise', 'raise'], [], ['raise', 'fly']]) expect(read((x) => (x.choices[2027] = bad)), JSON.stringify(bad)).toBe('broken');
    for (const bad of [
      { 2040: { argueMore: 'time' } }, { 2028: { argueMore: 'fly' } }, { 2028: { flies: 'time' } }, { 2028: { 'argueMore/child1': 'time' } }, { 2028: { marksFall: 'talkSchool' } }, { 2028: { 'marksFall/child0': 'talkSchool' } },
      // An answer of another moment.
      { 2028: { argueMore: 'talkSchool' } },
    ])
      expect(read((x) => (x.life.answers = bad)), JSON.stringify(bad)).toBe('broken');
    for (const bad of [['drugs', 'drugs'], ['weather']]) expect(read((x) => (x.life.character.leaveOut = bad)), JSON.stringify(bad)).toBe('broken');
  });

  it('is not one whose start no answer could have given', () => {
    // 34 years old, with a partner of 30: at most 18 years in a job, 16 together, and the highest debts the question has.
    const most = { tenure: 18, together: 16, debts: 40_000 };
    expect(read((x) => Object.assign(x.life.character, { partnerAge: 30, start: most }))).toMatchObject({ life: { character: { start: most } } });
    for (const bad of [{ tenure: 19 }, { together: 17 }, { debts: 40_001 }])
      expect(read((x) => Object.assign(x.life.character, { partnerAge: 30, start: bad })), JSON.stringify(bad)).toBe('broken');
  });

  it('can be one in a drawn world, with a seed for that world where it is not that of the life', () => {
    const drawn = drawnContext({ 'world.drift': 0.8 });
    rememberNumbers('mini', { ...contexts, drawn });
    for (const l of [life, { ...life, world: 'another' }]) {
      beginLife('mini', l, 'drawn');
      updateSession('mini', { year: 2030 });
      expect(saveLife('mini', getSession('mini'))).toBe(true);
      expect(readSaved('mini')).toMatchObject({ future: 'drawn', life: l, year: 2030, numbers: fingerprint(drawn) });
    }
    expect(stored().life.world).toBe('another');
    expect(read((s) => (s.future = 'nowhere'))).toBe('broken');
    for (const bad of ['', 'x'.repeat(101), 5]) expect(read((s) => (s.life.world = bad)), String(bad)).toBe('broken');
  });

  it('is kept for each simulation on its own', () => {
    saveLife('mini', lived());
    expect(readSaved('other')).toBeNull();
  });

  it('at 2040 is at the end, also while an earlier year is looked at', () => {
    lived();
    updateSession('mini', { year: 2040, stage: 'year', looking: 2030 });
    saveLife('mini', getSession('mini'));
    expect(stored()).toMatchObject({ year: 2040, stage: 'end' });
  });

  it('holds the parents and the partner’s age', () => {
    expect(read((s) => {
      s.life.character.partnerAge = 36;
      s.life.character.parents = { mother: 61, father: 'unknown' };
    })).toMatchObject({ life: { character: { partnerAge: 36, parents: { mother: 61, father: 'unknown' } } } });
    expect(read((s) => (s.life.character.parents = {}))).toMatchObject({ life: { character: { parents: {} } } });
  });

  it('holds what the reader told about the start, and nothing else', () => {
    const start = { education: 'middle', contract: 'temporary', tenure: 3, partnerEducation: 'high', partnerContract: 'self', partnerIll: false, married: 'no', together: 7, closeness: 'close', smoking: 'stopped', alcohol: 'little', sport: 'often', sleep: 'enough', mood: 'well', lonely: 'no', debts: 1200, help: true, childhood: 'fine', school: ['well', null] };
    expect(read((s) => (s.life.character.start = start))).toMatchObject({ life: { character: { start } } });
    // Each part can be missing, and all of it, as in a life saved by version 4.
    for (const key of Object.keys(start)) expect(read((s) => (s.life.character.start = { [key]: start[key as keyof typeof start] })), key).not.toBe('broken');
    expect(read((s) => (s.life.character.start = {}))).not.toBe('broken');
    expect(read((s) => delete s.life.character.start)).not.toBe('broken');
    for (const bad of [{ education: 'phd' }, { tenure: -1 }, { tenure: 2.5 }, { together: '7' }, { debts: -5 }, { debts: '1200' }, { help: 'yes' }, { school: ['good'] }, { school: Array(6).fill('well') }, { religion: 'x' }, []])
      expect(read((s) => (s.life.character.start = bad)), JSON.stringify(bad)).toBe('broken');
  });

  it('can do without what was not answered', () => {
    expect(read((s) => {
      for (const k of ['parents', 'ill', 'homePay', 'lastWork']) delete s.life.character[k];
    })).not.toBe('broken');
  });

  it.each<[string, (s: any) => void]>([
    ['an older version', (s) => (s.v = 0)],
    ['no version', (s) => delete s.v],
    ['a field it does not know', (s) => (s.health = 'good')],
    ['the time it was saved, which is not kept', (s) => (s.savedAt = '2026-12-30T10:00:00Z')],
    ['a field of the character it does not know', (s) => (s.life.character.pet = 'cat')],
    ['the old count of living parents', (s) => (s.life.character.parentsAlive = 2)],
    ['a missing part of the character', (s) => delete s.life.character.pay],
    ['no life', (s) => delete s.life],
    ['an age below 18', (s) => (s.life.character.age = 7)],
    ['a pay that is no number', (s) => (s.life.character.pay = '1000')],
    ['an unknown neighbourhood', (s) => (s.life.character.place = 'pipera')],
    ['an unknown action', (s) => (s.choices[2027] = 'fly')],
    ['a choice before 2026', (s) => (s.choices[2025] = 'raise')],
    ['a choice in 2040', (s) => (s.choices[2040] = 'raise')],
    ['a year after 2040', (s) => (s.year = 2041)],
    ['a year before 2026', (s) => (s.year = 2025)],
    ['an end before 2040', (s) => (s.stage = 'end')],
    ['the questions', (s) => (s.stage = 'questions')],
    ['an unknown future', (s) => (s.future = 'utopia')],
    ['a name of 25 characters', (s) => (s.names.mother = 'a'.repeat(25))],
    ['a name for nobody', (s) => (s.names.cat = 'Tom')],
    ['a note longer than the field allows', (s) => (s.notes[2028] = 'a'.repeat(141))],
    ['no names', (s) => delete s.names],
  ])('is broken with %s', (_n, change) => {
    expect(read(change)).toBe('broken');
  });

  it.each(['', '{"v":1', 'null', '[]', '"a life"', '7'])('is broken when the text is %j', (text) => {
    localStorage.setItem(KEY, text);
    expect(readSaved('mini')).toBe('broken');
    expect(hasSaved('mini')).toBe(true);
  });

  it('is never written in a shape that could not be read back', () => {
    lived();
    updateSession('mini', { names: { mother: 'a'.repeat(25) } });
    expect(saveLife('mini', getSession('mini'))).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it('is not written without a life', () => {
    expect(saveLife('mini', getSession('mini'))).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it('is forgotten on request', () => {
    saveLife('mini', lived());
    forgetSaved('mini');
    expect(localStorage.length).toBe(0);
    expect(readSaved('mini')).toBeNull();
    expect(isSaving('mini')).toBe(false);
  });

  it('says it is not saved when storage is full, and throws nothing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(saveLife('mini', lived())).toBe(false);
    expect(isSaving('mini')).toBe(false);
  });

  it('throws nothing when storage is blocked', () => {
    lived();
    const session = getSession('mini');
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(saveLife('mini', session)).toBe(false);
    expect(readSaved('mini')).toBeNull();
    expect(hasSaved('mini')).toBe(false);
    expect(() => forgetSaved('mini')).not.toThrow();
  });
});

describe('the fingerprint of the numbers', () => {
  it('covers what a drawn world is drawn from, and leaves that of a written future as it was', () => {
    const print = (over = {}) => fingerprint(drawnContext(over));
    expect(print()).toBe(print());
    expect(print({ 'world.drift': 0.8 })).not.toBe(print());
    const ctx = drawnContext();
    const other = { ...ctx.drawn!, likely: { 'ai-boom': 0.5, fractured: 0.25, managed: 0.25 } };
    expect(fingerprint({ ...ctx, drawn: other })).not.toBe(fingerprint(ctx));
    const written = testContext('managed');
    expect(fingerprint({ ...written, drawn: undefined })).toBe(fingerprint(written));
  });

  const ctx = contexts.fractured;
  it('is the same for the same numbers, whatever their order or their notes', () => {
    const numbers = Object.fromEntries(Object.entries(ctx.numbers).reverse().map(([k, n]) => [k, { ...n, note: 'other words' }]));
    expect(fingerprint({ ...ctx, numbers: numbers as typeof ctx.numbers })).toBe(fingerprint(ctx));
  });
  it('changes with a number, a dropped action or a city number', () => {
    const one = ctx.numbers['cost.adult'];
    expect(fingerprint({ ...ctx, numbers: { ...ctx.numbers, 'cost.adult': { ...one, mid: one.mid + 1 } } })).not.toBe(fingerprint(ctx));
    expect(fingerprint({ ...ctx, dropped: new Set(['club']) })).not.toBe(fingerprint(ctx));
    expect(fingerprint({ ...ctx, world: { ...ctx.world, rent: ctx.world.rent.map((v) => v + 1) } })).not.toBe(fingerprint(ctx));
  });
});

/*
 * A saved life says that some years may differ when the numbers or the rules have changed. The rules have no fingerprint
 * of their own, so 54 lives are lived with fixed numbers, 18 of them with partners, grown children and parents. If this fails, the rules now give other results: raise MODEL in
 * saved.ts and put the new pair here. Before a version is live, only the second one changes.
 */
const printOf = (contexts: Record<FutureId, LifeContext>, told: Start[], withMoments = true) => {
  // The rules of model 4 had no memory of people and no moments: to compare with them, these two are left out, and everything else has to be the same.
  const kindsOf = (events: readonly { kind: string }[]) => events.map((e) => e.kind).filter((k) => withMoments || k !== 'moment');
  const people = (all: readonly Person[]) => (withMoments ? all : all.map(({ memory: _, ...p }) => p));
  const v1 = JSON.parse(readFileSync('tests/life/version1.json', 'utf8')) as { lives: { character: Omit<Character, 'place'>; seed: string; choices: Choices }[] };
  const start = (k: number) => (told.length > 0 ? { start: told[k % told.length] } : {});
  const lived = FUTURE_IDS.flatMap((future) =>
    v1.lives.map(({ character: c, seed, choices }, k) =>
      // What a life comes to, not the words for it.
      liveTo({ character: { ...c, place: 'drumul-taberei', ...start(k) }, seed }, contexts[future], choices, 2040).map(({ view, events }) => [view.money, view.levels, view.household, kindsOf(events)]),
    ),
  );
  // The people of version 3, with needs and changes that version 1 did not have.
  const family: Partial<Character>[] = [
    { age: 34 },
    { age: 47, gender: 'man', work: 'public', partnerAge: 51, children: [17, 12, 4], parents: { mother: 74, father: 79 } },
    { age: 62, children: [19, 24], parents: { mother: 86 }, ill: false },
  ];
  for (const future of FUTURE_IDS)
    for (const [k, change] of family.entries())
      for (const choices of [{}, { 2028: 'care', 2031: 'payCare', 2034: 'abroad' }] as Choices[])
        lived.push(liveTo({ character: { ...character, ...change, ...start(k) }, seed: `family ${change.age}` }, contexts[future], choices, 2040).map(({ view, events }) => [view.money, view.levels, view.household, people(view.people), kindsOf(events)] as never));
  // They say nothing about help for a parent unless one of them needs it.
  expect(JSON.stringify(lived)).toContain('"needsHelp":"you"');
  return createHash('sha256').update(JSON.stringify(lived, (_, v: unknown) => (typeof v === 'number' ? Number(v.toPrecision(8)) : v))).digest('hex').slice(0, 16);
};

it('MODEL is raised when the rules give other results', () => {
  const strong = Object.fromEntries(FUTURE_IDS.map((f) => [f, testContext(f, STRONG)])) as Record<FutureId, LifeContext>;
  const told: Start[] = [
    {},
    { education: 'low', contract: 'temporary', tenure: 1, smoking: 'daily', mood: 'low', lonely: 'yes', debts: 9000, help: true, partnerEducation: 'middle', partnerIll: true, married: 'no', together: 3, school: ['badly', 'well', null] },
    { education: 'high', contract: 'permanent', tenure: 12, sport: 'often', debts: 0, help: false, partnerContract: 'self', together: 20, closeness: 'tense' },
  ];
  expect([MODEL, printOf(strong, told)]).toEqual([6, '92a203cc78644b0d']);
});

it('with odds that make no difference and nothing told, lives come out as with the rules of model 4', () => {
  const old = Object.fromEntries(FUTURE_IDS.map((f) => [f, testContext(f, oldTenure(TEST_VALUES['act.raise.newJobRisk']))])) as Record<FutureId, LifeContext>;
  expect(printOf(old, [], false)).toBe('4015a6d4eadb090b');
});
