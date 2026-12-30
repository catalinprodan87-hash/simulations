// @vitest-environment node
// What happens to partners, children and parents over thousands of lives must match the numbers put in.
import { describe, expect, it, vi } from 'vitest';
import { deathChance, helpShare, needChance, parentRisks } from '../../src/life/engine/chances';
import { careHours } from '../../src/life/engine/money';
import { newRun, type Grown, type Parent, type State } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { suggest } from '../../src/life/suggest';
import { start } from '../../src/life/engine/view';
import type { Character, LifeContext } from '../../src/life/types';
import { TEST_VALUES, flatContext, person } from './testNumbers';

vi.setConfig({ testTimeout: 60_000 });

const LIVES = 4000;
const mid = (id: keyof typeof TEST_VALUES) => TEST_VALUES[id][1];
/** Within 4 standard errors of the expected share. */
function near([hits, cases]: readonly [number, number], expected: number, what: string) {
  const tolerance = 4 * Math.sqrt((expected * (1 - expected)) / cases);
  expect(cases, what).toBeGreaterThan(300);
  expect(Math.abs(hits / cases - expected), `${what}: ${(100 * hits) / cases}% of ${cases}, expected ${100 * expected}%`).toBeLessThan(tolerance);
}

type Count = (before: State, after: State) => (boolean | null) | (boolean | null)[];
/** Lives played year by year; several counts at once. */
function rates(c: Partial<Character>, ctx: LifeContext, ordinary: boolean, count: Count, years = 14, lives = LIVES, more: (s: State) => void = () => {}) {
  const sums: [number, number][] = [];
  for (let k = 0; k < lives; k++) {
    const run = newRun(person(c), ctx, `family${k}`, ordinary);
    const s = start(run);
    more(s);
    for (let y = 0; y < years && s.alive; y++) {
      const before = { ...s };
      s.lostJob = s.childBorn = s.separated = false;
      step(run, s, undefined, undefined);
      [count(before, s)].flat().forEach((hit, n) => {
        sums[n] ??= [0, 0];
        if (hit === null) return;
        sums[n][1]++;
        if (hit) sums[n][0]++;
      });
    }
  }
  return sums;
}

describe('a partner', () => {
  const couple = { partner: true, partnerPay: 900 } as const;
  const still = { 'separation.under40': 0, 'separation.over40': 0, 'ordinary.partnerUnder40': 0, 'ordinary.partnerOver40': 0, 'ordinary.partnerOver60': 0 } as const;

  it('falls ill, stops working and dies at the rates of their own age', () => {
    for (const ordinary of [false, true]) {
      const [ill, dies] = rates({ ...couple, age: 40, partnerAge: 61, partnerPay: 0 }, flatContext(still), ordinary, (b, a) => [b.partner && !b.partnerIll && a.partner ? a.partnerIll : null, b.partner && b.partnerAge < 70 ? !a.partner : null], 9);
      near(ill, mid('illness.60plus') / 100, 'ill from 60');
      near(dies, (mid('death.man60to69') + mid('death.woman60to69')) / 2000, 'dying from 60 to 69');
    }
    const [young] = rates({ ...couple, age: 60, partnerAge: 31 }, flatContext(still), false, (b, a) => (b.partner && !b.partnerIll && a.partner ? a.partnerIll : null), 12);
    near(young, mid('illness.30to44') / 100, 'ill from 30 to 44');
    const [stops] = rates({ ...couple, age: 40, partnerAge: 46 }, flatContext({ ...still, 'illness.45to59': 30 }), false, (b, a) => (!b.partnerIll && a.partnerIll && !b.partnerOut && !a.partnerOut ? a.partnerStopped : null), 12);
    near(stops, mid('illness.stopWork') / 100, 'stopping work');
  });

  it('separation: the average age of the two says which rate', () => {
    const rate = (age: number, partnerAge: number) => rates({ ...couple, age, partnerAge }, flatContext(), false, (b, a) => (b.partner && a.partner !== undefined ? a.separated : null), 1)[0];
    near(rate(45, 33), mid('separation.under40') / 100, '45 and 33');
    near(rate(45, 36), mid('separation.over40') / 100, '45 and 36');
  });

  it('maintenance is paid as often as the data says, once for each separation, whoever would pay', () => {
    for (const stay of [0, 100]) {
      const ctx = flatContext({ 'separation.under40': 100, 'separation.over40': 100, 'separation.childrenStayWoman': stay, 'separation.pays': 30 });
      const [pays] = rates({ ...couple, age: 35, children: [9, 4] }, ctx, false, (_b, a) => {
        // A partner who died in that year is no separation.
        if (!a.separated) return null;
        const kids = stay ? a.kids : a.away;
        const paid = kids.map((k) => (stay ? k.ex > 0 : k.owed));
        expect(kids.length).toBe(2);
        expect(paid[0]).toBe(paid[1]);
        return paid[0];
      }, 1);
      near(pays, 0.3, stay ? 'to you' : 'by you');
    }
  });
});

it('a year of suggestions stays quick for a family of six', () => {
  const life = (seed: string) => ({ character: person({ age: 45, partner: true, partnerPay: 900, children: [16, 12, 4], savings: 20_000, home: 'own', parents: { mother: 'unknown', father: 'unknown' } }), seed });
  suggest(life('warm'), flatContext(), {}, 2026);
  const times = Array.from({ length: 5 }, (_, k) => {
    const from = performance.now();
    suggest(life(`quick${k}`), flatContext(), {}, 2026);
    return performance.now() - from;
  }).sort((a, b) => a - b);
  // About 0.3 seconds on a slow machine; the wide margin is for a busy one.
  expect(times[2]).toBeLessThan(3000);
});

describe('grown children', () => {
  const only = (s: State) => s.grown[0] as Grown | undefined;

  it('study, work, leave and move abroad as often as the numbers say', () => {
    const ctx = flatContext();
    const goes = mid('grown.abroad') / 100;
    const [studies, works, abroad, leaves] = rates({ age: 50, children: [18] }, ctx, false, (b, a) => {
      const [was, is] = [only(b), only(a)!];
      return [
        was ? null : is.does === 'student',
        is.does === 'student' || is.studied || is.age >= 25 ? null : is.does === 'working',
        was && was.age < 25 && !was.there ? is.there : null,
        was && was.age < 25 && was.lives === 'withYou' ? is.lives !== 'withYou' : null,
      ];
    }, 6, 8000);
    near(studies, mid('grown.study') / 100, 'studying');
    // One luck for each child: count each child once.
    expect(works[0] / works[1]).toBeCloseTo(mid('grown.work19to24') / 100, 1);
    near(abroad, goes, 'moving abroad');
    near(leaves, mid('grown.leave19to24') / 100, 'leaving home, abroad included');
  });

  it('from 25 and from 30 the later rates count; back from abroad as others', () => {
    const [mid25, late, abroad, back] = rates({ age: 55, children: [25] }, flatContext(), false, (b, a) => {
      const [was, is] = [only(b)!, only(a)!];
      return [
        was.lives === 'withYou' && was.age < 30 ? is.lives !== 'withYou' : null,
        was.lives === 'withYou' && was.age >= 30 ? is.lives !== 'withYou' : null,
        was.age >= 30 && !was.there ? is.there : null,
        was.there ? !is.there : null,
      ];
    }, 12, 6000);
    near(mid25, mid('grown.leave25to29') / 100, 'leaving at 25 to 29');
    near(late, mid('grown.leave30plus') / 100, 'leaving from 30');
    near(abroad, mid('ordinary.abroadUnder40') / 100, 'moving abroad from 30');
    near(back, mid('act.abroad.returns') / 100, 'coming back');
  });

  it('who has ended their studies works as often as people of 25 to 29', () => {
    const [works] = rates({ age: 50, children: [18] }, flatContext({ 'grown.study': 100, 'grown.studyYears': 2 }), false, (b, a) => (only(b)?.does === 'student' && only(a)!.studied ? only(a)!.does === 'working' : null), 4);
    near(works, mid('grown.work25to29') / 100, 'after studies');
  });

  it('go with a parent as often as younger ones do', () => {
    const ctx = flatContext({ 'separation.under40': 100, 'separation.over40': 100 });
    const [stay] = rates({ partner: true, partnerPay: 900, age: 48, children: [21] }, ctx, false, (_b, a) => (only(a)!.lives === 'own' ? null : only(a)!.lives === 'withYou'), 1);
    near(stay, mid('separation.childrenStayWoman') / 100, 'with a woman');
  });
});

describe('parents who need daily help', () => {
  const run = (ctx: LifeContext) => newRun(person(), ctx, 'x', false);

  it('the shares come out as published at 70, 79 and 89, rise with age in between and stay flat below 65', () => {
    const r = run(flatContext());
    expect(100 * helpShare(r, 70)).toBeCloseTo(mid('help.now65to74'), 6);
    expect(100 * helpShare(r, 79)).toBeCloseTo(mid('help.now75to84'), 6);
    expect(100 * helpShare(r, 89)).toBeCloseTo(mid('help.now85plus'), 6);
    for (let a = 65; a < 109; a++) expect(helpShare(r, a + 1)).toBeGreaterThan(helpShare(r, a));
    expect(helpShare(r, 50)).toBe(helpShare(r, 65));
  });

  it('by calculation: at each age as many need it as published, and as many die', () => {
    const r = run(flatContext());
    for (const g of ['woman', 'man'] as const) {
      let need = helpShare(r, 55);
      for (let a = 55; a < 108; a++) {
        const { all, others, needs } = parentRisks(r, g, a);
        expect(need).toBeCloseTo(helpShare(r, a), 9);
        expect(need * needs + (1 - need) * others).toBeCloseTo(deathChance(r, g, a), 9);
        const start = needChance(r, g, a);
        expect(start).toBeGreaterThan(0);
        need = (need * (1 - needs) + (1 - need) * (1 - others) * start) / (1 - all);
      }
    }
  });

  it('in lives: the shares by age, deaths by age, and how much more often those who need help die', () => {
    const ages = [66, 74, 82] as const;
    for (const from of ages) {
      for (const [who, g] of [['mother', 'woman'], ['father', 'man']] as const) {
        const ctx = flatContext();
        const r = run(ctx);
        const p = (s: State) => s.parents[who] as Parent | undefined;
        const expected = { need: 0, dies: 0, diesInNeed: 0 };
        const [need, dies, inNeed] = rates({ age: 45, parents: { [who]: from } }, ctx, false, (b, a) => {
          const was = p(b);
          if (!was) return [null, null, null];
          expected.need += helpShare(r, was.age);
          expected.dies += deathChance(r, g, was.age);
          if (was.needs) expected.diesInNeed += parentRisks(r, g, was.age).needs;
          return [was.needs, !p(a), was.needs ? !p(a) : null];
        }, 8, 6000);
        near(dies, expected.dies / dies[1], `${who} from ${from}, deaths`);
        near(inNeed, expected.diesInNeed / inNeed[1], `${who} from ${from}, deaths in need`);
        // The same parent counts in several years, so the spread is wider than for separate people.
        expect(Math.abs(need[0] - expected.need) / need[1], `${who} from ${from}, share`).toBeLessThan(4 * Math.sqrt(0.25 / 6000));
      }
    }
  });

  it('a parent with the need has the risk of help.dies alone, never the one of an illness too', () => {
    const r = run(flatContext());
    const { others, needs } = parentRisks(r, 'woman', 80);
    expect(needs / others).toBeCloseTo(mid('help.dies'), 9);
  });

  it('the 100 lives give the care themselves as often as people do, once for each parent, and never pay by chance', () => {
    const ctx = flatContext({ 'help.now75to84': 90, 'help.now85plus': 95, 'ordinary.abroadUnder40': 0, 'ordinary.abroadOver40': 0, 'ordinary.abroadOver60': 0 });
    const [gives, changes, pays] = rates({ age: 45, parents: { mother: 80 } }, ctx, true, (b, a) => {
      const [was, is] = [b.parents.mother, a.parents.mother];
      if (!is) return [null, null, null];
      return [is.needs && !was!.decided ? is.given === 'you' : null, was!.decided ? is.given !== was!.given : null, is.given === 'paid'];
    }, 6);
    near(gives, mid('help.given') / 100, 'giving care');
    expect(changes[0]).toBe(0);
    expect(pays[0]).toBe(0);
  });

  it('stops work because of it as often as the number says', () => {
    const ctx = flatContext({ 'help.now65to74': 100, 'help.now75to84': 100, 'help.now85plus': 100, 'help.given': 100, 'jobLoss.base': 0, 'jobFind.year': 0.1, 'act.care.stopsWork': 20 });
    let n = 0;
    for (let k = 0; k < LIVES; k++) {
      const r = newRun(person({ age: 50, parents: { father: 75 } }), ctx, `stop${k}`, false);
      const s = start(r);
      step(r, s, 'care', undefined);
      if (s.status === 'out' && !s.ill) n++;
    }
    near([n, LIVES], 0.2, 'stopping work');
  });

  it('the hours keep their place in the spread when the job goes', () => {
    const ctx = flatContext({ 'act.care.hoursJob': [2, 9, 25], 'act.care.hoursNoJob': [4, 19, 44] });
    const people = Array.from({ length: 4000 }, (_, k) => newRun(person(), ctx, `hours${k}`, false)).map((r) => ({ job: careHours(r, true), none: careHours(r, false) }));
    const byJob = [...people].sort((a, b) => a.job - b.job);
    for (let k = 1; k < byJob.length; k++) expect(byJob[k].none).toBeGreaterThanOrEqual(byJob[k - 1].none);
    near([people.filter((p) => p.job <= 9).length, 4000], 0.5, 'half give 9 hours or less with a job');
    near([people.filter((p) => p.none <= 19).length, 4000], 0.5, 'half give 19 hours or less without one');
    near([people.filter((p) => p.none <= 4).length, 4000], 0.1, 'one in ten 4 or less');
  });
});
