// @vitest-environment node
// "And if?": one event made to happen in one year, and nothing else changed.
import { describe, expect, it, vi } from 'vitest';
import { FUTURE_IDS } from '../../src/data/years';
import { ahead, andIf, ifInLife, liveTo, whyNotIf, withoutAction } from '../../src/life/engine';
import { below, newRun, type Force } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import { answer } from '../../src/life/suggest';
import { IF_EVENTS, MATTERS, type AndIf, type Character, type Choices, type EventKind, type IfEvent, type Life, type YearRecord } from '../../src/life/types';
import { CALM, flatContext, person, testContext } from './testNumbers';

vi.setConfig({ testTimeout: 60_000 });

const NOW = 2028;
const seeds = (n: number) => Array.from({ length: n }, (_, k) => `if${k}`);
/** A life in which each of the eight can happen. */
const someone = (over: Partial<Character> = {}): Character => person({ age: 44, partner: true, partnerAge: 46, partnerPay: 900, children: [9], savings: 15_000, parents: { mother: 74, father: 'unknown' }, ill: false, ...over });
const life = (over: Partial<Character> = {}, seed = 'x'): Life => ({ character: someone(over), seed });
const partnerless = { partner: false, partnerPay: 0, partnerAge: undefined, children: [] };
const lifeFor = (event: IfEvent, seed = 'x') => (event === 'meetPartner' ? life(partnerless, seed) : life({}, seed));
const KIND: Record<IfEvent, EventKind> = {
  loseJob: 'jobLost', partnerLosesJob: 'partnerJobLost', ill: 'ill', partnerIll: 'partnerIll', parentNeedsHelp: 'parentNeedsHelp', separate: 'separated', meetPartner: 'metPartner', partnerDies: 'partnerDied',
};
const has = (r: YearRecord, event: IfEvent) => r.events.some((e) => e.kind === KIND[event] && e.turning);

describe('the event itself', () => {
  it.each(IF_EVENTS)('%s: happens in exactly that year, and everything before it is the same', (event) => {
    const ctx = testContext('managed');
    let could = 0;
    for (const seed of seeds(120)) {
      const l = lifeFor(event, seed);
      const q: AndIf = { event, year: 2033 };
      const [a, b] = [liveTo(l, ctx, {}, 2040), liveTo(l, ctx, {}, 2040, q)];
      expect(b.slice(0, 7)).toEqual(a.slice(0, 7));
      const { years, place } = ifInLife(l, ctx, {}, q);
      expect(years).toEqual(b);
      // Three ways it can go in one life: made to happen, there anyway, or without a place that year.
      expect(place, `${seed} ${event}`).toBe(!has(b[7], event) ? 'none' : has(a[7], event) ? 'anyway' : 'made');
      if (place !== 'made') expect(b).toEqual(a);
      else could++;
    }
    expect(could).toBeGreaterThan(10);
  });

  it('where it would have happened by itself, nothing changes at all', () => {
    const ctx = testContext('managed', { 'illness.30to44': 40, 'illness.45to59': 40 });
    let same = 0;
    for (const seed of seeds(80)) {
      const l = life({}, seed);
      const a = liveTo(l, ctx, {}, 2040);
      if (!has(a[1], 'ill')) continue;
      same++;
      expect(liveTo(l, ctx, {}, 2040, { event: 'ill', year: 2027 })).toEqual(a);
    }
    expect(same).toBeGreaterThan(5);
  });

  it('all other luck stays: an illness moves no other chance event of the same years', () => {
    const ctx = testContext('managed');
    const others: EventKind[] = ['jobLost', 'separated', 'partnerDied', 'partnerIll', 'metPartner', 'parentDied', 'parentNeedsHelp', 'pensionFrozen', 'childStudies', 'childWorks', 'childLeaves', 'childAbroad', 'partnerJobLost'];
    for (const seed of seeds(60)) {
      const fate = (q?: AndIf) => liveTo(life({}, seed), ctx, {}, 2040, q);
      const b = fate({ event: 'ill', year: 2030 });
      const kinds = (rs: YearRecord[], leave: EventKind[]) => rs.flatMap((r) => r.events.filter((e) => others.includes(e.kind) && !leave.includes(e.kind)).map((e) => `${r.view.year} ${e.kind} ${e.who ?? ''}`));
      // Whoever stops working because of it can lose no job, and has a pension from then on, which can be frozen.
      const stopped = b.some((r) => r.events.some((e) => e.kind === 'stoppedWork'));
      const follows: EventKind[] = stopped ? ['jobLost', 'pensionFrozen'] : [];
      expect(kinds(b, follows)).toEqual(kinds(fate(), follows));
    }
  });

  it('the month in which a job is lost stays spread evenly over the year', () => {
    const p = 0.03;
    const moments = Array.from({ length: 20_000 }, (_, k) => below((k + 0.5) / 20_000, p) / p);
    expect(moments.every((t) => t >= 0 && t < 1)).toBe(true);
    for (let k = 1; k < 10; k++) expect(moments.filter((t) => t < k / 10).length / moments.length).toBeCloseTo(k / 10, 2);

    // In lives: the money of the year in which it goes shows the month. Nobody finds other work and there is no benefit.
    const ctx = flatContext({ ...CALM, 'jobLoss.base': 3, 'jobFind.year': 0.001, 'jobFind.later': 0.001, 'pay.benefit': 0 });
    const saved = seeds(1500).map((seed) => {
      const run = newRun(person({ pay: 3000, home: 'own' }), ctx, seed, false);
      run.force = { event: 'loseJob', i: 0, done: false };
      const s = start(run);
      step(run, s, undefined, undefined);
      expect(s.status).toBe('out');
      return s.savings;
    }).sort((a, b) => a - b);
    // Those above what they started with worked long enough to save; the middle one lost it near the middle of the year.
    const at = (t: number) => saved[Math.floor(t * saved.length)];
    expect((at(0.75) - at(0.5)) / (at(0.95) - at(0.7))).toBeCloseTo(1, 0);
  });

  it('with two parents it happens to one of them, as likely each as by itself', () => {
    const ctx = testContext('managed');
    let [mother, father] = [0, 0];
    for (const seed of seeds(1500)) {
      const force: Force = { event: 'parentNeedsHelp', i: 0, done: false };
      const run = newRun(someone({ parents: { mother: 82, father: 70 } }), ctx, seed, false);
      run.force = force;
      const s = start(run);
      const before = { ...s.parents };
      step(run, s, undefined, undefined);
      if (!force.done || before.mother!.needs || before.father!.needs || !s.parents.mother || !s.parents.father) continue;
      if (force.who === 'mother') mother++;
      else father++;
    }
    expect(mother).toBeGreaterThan(4 * father);
    expect(father).toBeGreaterThan(0);
  });
});

describe('over 100 lives', () => {
  const ctx = testContext('managed');

  it.each(IF_EVENTS)('%s: the lives counted have it in that year; the counts add up', (event) => {
    const l = lifeFor(event);
    const q: AndIf = { event, year: 2032 };
    const r = andIf(l, ctx, {}, NOW, q);
    expect(r.lives).toBeGreaterThan(0);
    expect(r.lives).toBeLessThanOrEqual(100);
    expect(r.tally.helped + r.tally.little + r.tally.hurt).toBe(r.lives);
    for (const m of l.character.matters) if (r.byMatter[m]) expect(r.byMatter[m]!.helped + r.byMatter[m]!.little + r.byMatter[m]!.hurt).toBe(r.lives);
    expect(r.left.reduce((sum, x) => sum + x.count, r.lives)).toBe(100);
    expect(r.left.map((x) => x.count)).toEqual(r.left.map((x) => x.count).sort((a, b) => b - a));
    // Each is the end of "In 4 of the 100 lives, ..."; nobody is told that they have died.
    for (const x of r.left) expect(x.reason).toMatch(/^(?!.*you (have died|die)\b)[a-z][^.]*$/);
    expect(r.owned.lives).toBeLessThanOrEqual(r.lives);
    expect(r.owned.more + r.owned.less).toBeLessThanOrEqual(r.owned.lives);
    for (const m of MATTERS) expect(r.middle[m]!.map((x) => x.year)).toEqual([2032, 2033, 2034, 2035, 2036, 2037, 2038, 2039, 2040]);
    for (const a of r.after) {
      expect(a.count).toBeGreaterThanOrEqual(0);
      expect(a.count).toBeLessThanOrEqual(a.of ?? r.lives);
      expect(a.of ?? 0).toBeLessThanOrEqual(r.lives);
      expect(a.refs.length, a.text).toBeGreaterThan(0);
      expect(a.text).toMatch(/^(You|Your|Children|The) [^.]*\.$/);
    }
    // Each of the lives counted really has it, and is the same as without it until then.
    const { from, without } = withoutAction(l, ctx, {}, NOW);
    let counted = 0;
    for (let k = 0; k < 100; k++) {
      const force: Force = { event, i: 2032 - 2026 - 1, done: false };
      const b = ahead(from, k, undefined, force);
      expect(b.slice(0, 3)).toEqual(without[k].slice(0, 3));
      if (!force.done || force.anyway) expect(b).toEqual(without[k]);
      else if (b.length > 3) counted++;
    }
    expect(counted).toBe(r.lives);
  });

  it('a life in which it happens that year anyway is not counted, and the answer says how many there are', () => {
    // Every other life falls ill that year by itself.
    const c = testContext('managed', { 'illness.30to44': 50, 'illness.45to59': 50, 'illness.airPass': 0, 'illness.women': 1 });
    const l = life({ ill: false });
    const r = andIf(l, c, {}, 2026, { event: 'ill', year: 2027 });
    const by = withoutAction(l, c, {}, 2026).without.filter((views) => views[0]?.health.ill).length;
    expect(by).toBeGreaterThan(30);
    expect(r.lives).toBe(100 - by);
    expect(r.left).toEqual([{ reason: 'it happens that year anyway', count: by }]);
    expect(r.middle.health![0]).toEqual({ year: 2027, with: 0, without: 100 });
    // Nothing pulls the comparison towards no difference: for each life counted, the year asked differs.
    expect(andIf(l, c, {}, 2026, { event: 'ill', year: 2040 }).lives).toBe(0);
    expect(r.byMatter.money!.helped + r.byMatter.money!.little + r.byMatter.money!.hurt).toBe(r.lives);
  });

  it('leaving those out moves nothing else: who falls ill then is as likely to be any of the others', () => {
    const p = 0.4;
    const u = Array.from({ length: 50_000 }, (_, k) => (k + 0.5) / 50_000).filter((x) => x >= p).map((x) => below(x, p) / p);
    for (let k = 1; k < 10; k++) expect(u.filter((x) => x < k / 10).length / u.length).toBeCloseTo(k / 10, 3);
  });

  it('a partner at the oldest age of the model dies that year anyway', () => {
    const c = flatContext({ ...CALM });
    const l = life({ age: 60, partnerAge: 107, children: [], parents: {} });
    expect(andIf(l, c, {}, 2026, { event: 'partnerDies', year: 2029 })).toMatchObject({ lives: 0, left: [{ reason: 'it happens that year anyway', count: 100 }] });
  });

  it('two parents: when one of them starts to need help by itself, that life is not counted either', () => {
    const force: Force = { event: 'parentNeedsHelp', i: 0, done: false };
    const c = testContext('managed', { 'help.now65to74': 5, 'help.now75to84': 60, 'help.now85plus': 95 });
    let anyway = 0;
    for (const seed of seeds(60)) {
      const l = life({ parents: { mother: 78, father: 78 } }, seed);
      const natural = has(liveTo(l, c, {}, 2027)[1], 'parentNeedsHelp');
      const run = newRun(l.character, c, seed, false);
      run.force = { ...force };
      step(run, start(run), undefined, undefined);
      if (!run.force.done) continue;
      expect(run.force.anyway ?? false, seed).toBe(natural);
      if (natural) anyway++;
    }
    expect(anyway).toBeGreaterThan(3);
  });

  it('work after a lost job is not told of people who have retired by then', () => {
    const c = flatContext({ 'retire.ageMan': 65, 'jobFind.year': 80 });
    const near = life({ gender: 'man', age: 60, partner: false, partnerPay: 0, partnerAge: undefined, children: [], parents: {} });
    const said = (year: number) => andIf(near, c, {}, 2026, { event: 'loseJob', year }).after.map((a) => a.text);
    expect(said(2029)).toEqual(['You find other work within the same year.', 'You have work at the start of 2030.']);
    expect(said(2030)).toEqual(['You find other work within the same year.']);
    expect(said(2031)).toEqual([]);
  });

  it('where only some have retired, the sentence says how many', () => {
    const c = flatContext({ 'partner.olderMan': 0, 'retire.ageMan': 65, 'retire.ageWoman2026': 65, 'retire.ageWoman2035': 65, 'separation.over40': 20, 'ordinary.partnerOver40': 60, 'jobLoss.base': 1 });
    const l = life({ age: 52, partnerAge: 60, children: [], parents: {} });
    const r = andIf(l, c, {}, 2026, { event: 'partnerLosesJob', year: 2031 });
    expect(r.after[0].text).toMatch(/^Your partner finds other work within the same year; in \d+ other lives they have retired by then\.$/);
    const retired = Number(r.after[0].text.match(/in (\d+) other/)![1]);
    expect(retired + r.after[0].count).toBeLessThanOrEqual(r.lives);
  });

  it("a parent's death is told only as far as the life of the reader goes", () => {
    const r = andIf(life(), ctx, {}, 2026, { event: 'parentNeedsHelp', year: 2029 });
    expect(r.after.map((a) => a.text)).toContain('The parent who needs the help dies before 2040, while the life goes on.');
  });

  it('is the same every time, and depends on nothing chosen for the year itself or later', () => {
    const q: AndIf = { event: 'loseJob', year: 2030 };
    const a = andIf(life(), ctx, { 2026: 'save' }, NOW, q);
    expect(andIf(life(), ctx, { 2026: 'save', 2028: 'abroad', 2031: 'buy' }, NOW, q)).toEqual(a);
    expect(answer({ kind: 'andIf', future: 'managed', life: life(), choices: { 2026: 'save' }, now: NOW, q }, ctx)).toEqual(a);
  });

  it('without the event the middle is that of the same lives, and illness leaves the matters it does not touch alone', () => {
    const r = andIf(life(), ctx, {}, NOW, { event: 'ill', year: 2032 });
    expect(r.middle.health!.every((x) => x.with === 0)).toBe(true);
    expect(r.middle.learning!.every((x) => x.with === x.without)).toBe(true);
  });

  it('how things stand in 2040 is counted only in the lives that reach it, with it and without it', () => {
    const old = life({ age: 70, work: 'retired', pay: 650, partnerPay: 650, partnerAge: 74, children: [], parents: {}, home: 'own', ill: true });
    for (const event of ['partnerDies', 'separate'] as const) {
      const r = andIf(old, ctx, {}, 2026, { event, year: 2029 });
      const { from, without } = withoutAction(old, ctx, {}, 2026);
      const both = without.flatMap((a, k) => {
        const force: Force = { event, i: 2, done: false };
        const b = ahead(from, k, undefined, force);
        return force.done && !force.anyway && a.at(-1)?.year === 2040 && b.at(-1)?.year === 2040 ? [[a.at(-1)!, b.at(-1)!]] : [];
      });
      expect(both.length).toBeLessThan(r.lives);
      expect(r.after.find((a) => a.text === 'You live with a partner in 2040.')).toMatchObject({
        of: both.length, count: both.filter(([, b]) => b.household.partner).length, without: both.filter(([a]) => a.household.partner).length,
      });
      expect(r.owned.lives).toBe(both.length);
    }
  });

  it('what they own: a few couples who part later without it, and share their home, are counted apart', () => {
    const rare = { 'death.man70to79': 0.1, 'death.woman70to79': 0.1, 'death.man80plus': 0.1, 'death.woman80plus': 0.1 };
    const c = flatContext({ ...CALM, ...rare, 'separation.over40': 1.5 });
    const old = life({ age: 70, work: 'retired', pay: 650, partnerPay: 650, partnerAge: 72, children: [], parents: {}, home: 'own', savings: 20_000 });
    const r = andIf(old, c, {}, 2026, { event: 'partnerDies', year: 2027 });
    expect(r.owned.lives).toBeGreaterThan(80);
    expect(r.owned.parted).toBeGreaterThan(3);
    expect(r.owned.parted).toBe(withoutAction(old, c, {}, 2026).without.filter((v) => v.at(-1)!.year === 2040 && v.some((x) => x.home.tenure === 'rent')).length);
    // Most own less, and still the average can be above zero.
    expect(r.owned.less).toBeGreaterThan(r.owned.more);
    expect(r.owned.more).toBeGreaterThanOrEqual(r.owned.parted);
    expect(andIf(old, flatContext({ ...CALM, ...rare }), {}, 2026, { event: 'partnerDies', year: 2027 }).owned.parted).toBe(0);
  });

  it('someone who lives with their parents: how often the home is theirs to pay for in 2040, with it and without it', () => {
    const l = life({ ...partnerless, home: 'parents', parents: { mother: 80, father: 78 } });
    const paying = (o: Partial<Character>) => andIf({ ...l, character: { ...l.character, ...o } }, ctx, {}, 2026, { event: 'parentNeedsHelp', year: 2028 }).after.find((a) => a.text.startsWith('In 2040 no parent of yours lives'));
    const got = paying({})!;
    expect(got.text).toBe('In 2040 no parent of yours lives, and you pay all the costs of the home that was theirs.');
    expect(got.count).toBeGreaterThan(got.without!);
    expect(got.count).toBeLessThanOrEqual(got.of!);
    expect(paying({ home: 'rent' })).toBeUndefined();
  });

  it('dying is told only for someone who said whether they are ill', () => {
    const told = (ill: boolean | undefined) => andIf(life({ ill }), ctx, {}, NOW, { event: 'ill', year: 2032 }).after.some((a) => a.text === 'The life ends before 2040.');
    expect(told(false)).toBe(true);
    expect(told(undefined)).toBe(false);
  });
});

describe('the edges', () => {
  const ctx = testContext('managed');
  const why = (l: Life, event: IfEvent, year = NOW + 1, choices: Choices = {}, now = NOW, c = ctx) => whyNotIf(l, c, choices, now, { event, year });

  it('2040 can be asked, and no year after it or before the next one', () => {
    const r = andIf(life(), ctx, {}, NOW, { event: 'loseJob', year: 2040 });
    expect(r.lives).toBeGreaterThan(0);
    expect(r.middle.money).toHaveLength(1);
    const last = andIf(life(), ctx, {}, 2039, { event: 'separate', year: 2040 });
    expect(last.lives === 0 ? last.after : last.middle.money).toHaveLength(last.lives === 0 ? 0 : 1);
    expect(why(life(), 'ill', NOW)).toBe('Choose a year from 2029 to 2040.');
    expect(why(life(), 'ill', 2041)).toBe('Choose a year from 2029 to 2040.');
    expect(why(life(), 'ill', 2039, {}, 2039)).toBe('The only year left is 2040.');
    expect(why(life(), 'ill', 2041, {}, 2040)).toBe('2040 is the last year of this life.');
  });

  it('retired: no job to lose, now or later', () => {
    const old = life({ age: 70, work: 'retired', pay: 500 });
    expect(why(old, 'loseJob')).toBe('You have no job to lose.');
    expect(why(old, 'loseJob', 2036)).toBe('You have no job to lose.');
    expect(why(life({ age: 58 }), 'loseJob', 2030)).toBeNull();
    expect(why(life({ age: 58 }), 'loseJob', 2039)).toBe('You are past retirement age then, with no job to lose.');
    expect(andIf(old, ctx, {}, NOW, { event: 'loseJob', year: 2030 })).toMatchObject({ lives: 0, after: [], tally: { helped: 0, little: 0, hurt: 0 }, wealth: 0 });
  });

  it('no partner: nothing happens to one next year; later there may be one, in some of the lives', () => {
    const c = flatContext({ 'ordinary.partnerOver40': 5 });
    const single = life(partnerless);
    for (const event of ['partnerLosesJob', 'partnerIll', 'separate', 'partnerDies'] as const) {
      const alone = seeds(30).map((s) => life(partnerless, s)).find((l) => !liveTo(l, c, {}, NOW).at(-1)!.view.household.partner)!;
      expect(why(alone, event, NOW + 1, {}, NOW, c), event).toBe('You have no partner.');
      expect(why(single, event, 2036, {}, NOW, c)).toBeNull();
    }
    const l = life(partnerless);
    const r = andIf(l, c, {}, 2026, { event: 'separate', year: 2030 });
    expect(r.lives).toBeGreaterThan(0);
    expect(r.lives).toBeLessThan(40);
    expect(r.left.map((x) => x.reason)).toContain('you have no partner then');
    expect(why(life(), 'meetPartner', 2027, {}, 2026)).toBe('You already have a partner.');
  });

  it('a partner without a job, someone already ill, parents who are not living or not spoken of', () => {
    expect(why(life({ partnerPay: 0 }), 'partnerLosesJob', 2027, {}, 2026)).toBe('Your partner has no job to lose.');
    expect(why(life({ ill: true }), 'ill', 2035)).toBe('You already have a long-lasting illness.');
    expect(why(life({ parents: {} }), 'parentNeedsHelp', 2035)).toBe('You have no living parent in this life.');
    expect(why(life({ parents: undefined }), 'parentNeedsHelp', 2035)).toBe('You did not say whether your parents are living.');
    const all = testContext('managed', { 'help.now65to74': 100, 'help.now75to84': 100, 'help.now85plus': 100 });
    expect(why(life({ parents: { mother: 80 } }), 'parentNeedsHelp', 2035, {}, 2026, all)).toBe('Your mother already needs help every day.');
    expect(why(life({ parents: { mother: 80, father: 80 } }), 'parentNeedsHelp', 2035, {}, 2026, all)).toBe('Both your parents already need help every day.');
  });

  it('abroad: jobs and people there can be asked about like here', () => {
    const c = testContext('managed', { 'act.abroad.job': 100 });
    const l = life({ pay: 3000, savings: 30_000 });
    expect(liveTo(l, c, { 2027: 'abroad' }, NOW).at(-1)!.view.abroad).toBe(true);
    for (const event of ['loseJob', 'ill', 'parentNeedsHelp'] as const) {
      const r = andIf(l, c, { 2027: 'abroad' }, NOW, { event, year: 2030 });
      expect(r.lives, event).toBeGreaterThan(20);
    }
  });

  it('hardly any life in which it could happen: the few are counted, and the others explained', () => {
    const c = testContext('managed', { 'death.woman80plus': 700, 'death.woman90plus': 700, 'death.illUnder65': 1, 'death.ill65plus': 1 });
    const r = andIf(life({ age: 85, work: 'retired', pay: 400, partnerAge: 80, children: [], parents: {} }), c, {}, 2026, { event: 'partnerDies', year: 2029 });
    expect(r.lives).toBeLessThan(12);
    expect(r.left.map((x) => x.reason)).toContain('the life has ended by then');
    expect(r.after.every((a) => a.count <= r.lives)).toBe(true);
  });

  it('in every future', () => {
    for (const f of FUTURE_IDS) expect(andIf(life(), testContext(f), {}, NOW, { event: 'loseJob', year: 2031 }).lives).toBeGreaterThan(30);
  });
});
