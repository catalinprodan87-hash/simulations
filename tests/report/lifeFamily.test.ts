/* What the balance report counts about partners, children and parents, and who is played. The numbers are read from life.json. */
import { describe, expect, it } from 'vitest';
import { deathChance, helpShare } from '../../src/life/engine/chances';
import { newRun } from '../../src/life/engine/state';
import type { LifeNumberId } from '../../src/life/numbers';
import type { Character, LifeContext } from '../../src/life/types';
import { cityPeople, livingShare } from '../../scripts/life-people';
import { childYears, emptyFamily, familyMonths, peopleWhoseParentNeedsHelp } from '../../scripts/life-family';
import { context, liveAll } from '../../scripts/life-measure';

const ctx = context('managed');
const { people } = cityPeople(ctx.numbers);
const mid = (id: LifeNumberId) => ctx.numbers[id].mid;
const with_ = (values: Partial<Record<LifeNumberId, number>>): LifeContext => ({
  ...ctx,
  numbers: { ...ctx.numbers, ...Object.fromEntries(Object.entries(values).map(([id, v]) => [id, { ...ctx.numbers[id as LifeNumberId], low: v, mid: v, high: v }])) },
});
/** Nobody dies, parts, falls ill or moves abroad. */
const still = Object.fromEntries(
  (Object.keys(ctx.numbers) as LifeNumberId[]).filter((id) => /^(death\.(wo)?man|separation\.(under|over)40|illness\.(under30|30to44|45to59|60plus)$|ordinary\.(abroad|birth|partner(Under|Over))|grown\.abroad|jobLoss\.base)/.test(id)).map((id) => [id, 0]),
);
const base: Character = {
  place: 'titan', gender: 'woman', age: 45, work: 'office', pay: 1200, partner: false, partnerPay: 0, children: [], home: 'own', savings: 3000, ill: false, matters: ['money', 'time', 'family'], parents: {},
};
const played = (c: Partial<Character>, values: Partial<Record<LifeNumberId, number>>, lives = 100) => {
  const family = emptyFamily();
  liveAll([{ ...base, ...c }], with_({ ...still, ...values }), lives, undefined, undefined, family);
  return family;
};

describe('the people close to those the report plays', () => {
  it('partners: the man is older by the app’s number on average', () => {
    const gaps = people.flatMap((c) => (c.partnerAge === undefined ? [] : [c.gender === 'man' ? c.age - c.partnerAge : c.partnerAge - c.age]));
    expect(gaps).toHaveLength(people.filter((c) => c.partner).length);
    expect(Math.abs(gaps.reduce((a, b) => a + b, 0) / gaps.length - mid('partner.olderMan'))).toBeLessThan(1);
    expect(gaps.some((g) => g < 0)).toBe(true);
  });

  it('children: as the app asks about them, those at home and at most 25', () => {
    const ages = people.flatMap((c) => c.children);
    expect(Math.min(...ages)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ages)).toBeLessThanOrEqual(25);
    expect(ages.some((a) => a >= 19)).toBe(true);
  });

  it('parents: rarer the older they are, always one for whoever lives in their home, and never younger than 16 at the birth', () => {
    expect(people.every((c) => c.parents !== undefined)).toBe(true);
    for (const c of people) {
      const ages = [c.parents!.mother, c.parents!.father].flatMap((a) => (typeof a === 'number' ? [a] : []));
      if (c.home === 'parents') expect(ages.length).toBeGreaterThan(0);
      for (const age of ages) expect(age - c.age).toBeGreaterThanOrEqual(16);
    }
    const run = newRun(base, ctx, 'x', true);
    expect(livingShare(run, 'mother', 0, 30)).toBe(1);
    expect(livingShare(run, 'mother', 60, 86)).toBeLessThan(livingShare(run, 'mother', 45, 71));
    expect(livingShare(run, 'father', 45, 74)).toBeLessThan(livingShare(run, 'mother', 45, 74));
    // Those who died a year ago lived until then: at least the risk of the last year is in it.
    expect(livingShare(run, 'mother', 1, 80)).toBeLessThan(1 - deathChance(run, 'woman', 79));
  });
});

describe('what the report counts about them', () => {
  it('what grown children do and where they live, year by year of age', () => {
    const f = played({ children: [18] }, { 'grown.study': 100, 'grown.studyYears': 4, 'grown.leave19to24': 100, 'grown.work25to29': 100 });
    expect([f.rates.study.cases, f.rates.study.hits]).toEqual([100, 100]);
    expect(childYears([f], 19, 19)).toMatchObject({ all: 100, student: 100, home: 100 });
    expect(childYears([f], 20, 22)).toMatchObject({ all: 300, student: 300, own: 300 });
    expect(childYears([f, f], 23, 24)).toMatchObject({ all: 400, working: 400, own: 400 });
    expect(f.rates.leave19).toMatchObject({ cases: 100, hits: 100 });
  });

  it('leaves out children who were 19 in 2026: they were asked about because they live at home', () => {
    expect(played({ children: [20] }, {}, 5).children).toEqual({});
  });

  it('care, the job it ends, and the hours, once for each reader', () => {
    const f = played({ age: 45, parents: { mother: 88 } }, { 'help.now65to74': 1, 'help.now75to84': 40, 'help.now85plus': 60, 'help.given': 100, 'act.care.stopsWork': 100 });
    expect(f.rates.needStarts.hits).toBeGreaterThan(20);
    expect(f.rates.careGiven.hits).toBe(f.rates.careGiven.cases);
    expect(f.rates.careStops.cases).toBeGreaterThan(20);
    expect(f.rates.careStops.hits).toBe(f.rates.careStops.cases);
    expect(f.lives.jobEnded).toBe(f.rates.careStops.cases);
    expect(f.lives.helped).toBe(f.lives.needed);
    const none = played({ age: 45, parents: { mother: 88 } }, { 'help.now75to84': 40, 'help.now85plus': 60, 'help.given': 0 });
    expect(none.lives.needed).toBeGreaterThan(20);
    expect([none.lives.helped, none.lives.jobEnded, none.middleAged.cares]).toEqual([0, 0, 0]);
  });

  it('maintenance as often as it is paid', () => {
    const couple = { partner: true, partnerAge: 45, partnerPay: 1000, children: [8] };
    const paid = played(couple, { 'separation.over40': 100, 'separation.pays': 100, 'separation.childrenStayWoman': 100 }, 20);
    expect(paid.rates.maintenance).toMatchObject({ cases: 20, hits: 20 });
    expect(paid.parted.paid).toBe(paid.parted.all);
    expect(played(couple, { 'separation.over40': 100, 'separation.pays': 0 }, 20).rates.maintenance).toMatchObject({ cases: 20, hits: 0 });
  });

  it('a family’s month: what the numbers say, step by step', () => {
    const months = familyMonths({ ...base, partner: true, partnerPay: 1000 }, ctx);
    const step = (name: string) => months.find((m) => m.step === name)!;
    const share = (id: LifeNumberId) => (mid('cost.adult') * mid(id)) / 100;
    expect(step('at 18, at school').child).toBeCloseTo(share('cost.child15to18'), 6);
    expect(step('from 19, studies and lives at home').child).toBeCloseTo(share('grown.studyCost'), 6);
    expect(step('studies and has moved out').study).toBeCloseTo(share('grown.studyCostAway'), 6);
    expect(step('studies abroad')).toMatchObject({ child: 0, study: 0 });
    expect(step('works and lives at home').child).toBeCloseTo(share('grown.homeCost'), 6);
  });

  it('the people who try care have a parent who needs it, and older parents come up more often', () => {
    const found = peopleWhoseParentNeedsHelp(people, ctx, 60);
    expect(found.length).toBeGreaterThanOrEqual(60);
    expect(new Set(found.map((f) => f.seed)).size).toBe(found.length);
    const oldest = (c: Character) => Math.max(...[c.parents?.mother, c.parents?.father].flatMap((a) => (typeof a === 'number' ? [a] : [])));
    const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
    const all = people.map(oldest).filter(Number.isFinite);
    expect(average(found.map((f) => oldest(f.character)))).toBeGreaterThan(average(all));
    expect(helpShare(newRun(base, ctx, 'x', true), 85)).toBeGreaterThan(helpShare(newRun(base, ctx, 'x', true), 65));
  });
});
