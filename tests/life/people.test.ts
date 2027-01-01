// @vitest-environment node
// The people of a life: who they are, how old, where, and what becomes of them.
import { describe, expect, it, vi } from 'vitest';
import { liveTo } from '../../src/life/engine';
import { coupleAge, motherAge, newRun, usualPartnerAge, type State } from '../../src/life/engine/state';
import { freeHours, moneyOf } from '../../src/life/engine/money';
import { separate, step } from '../../src/life/engine/step';
import { goAbroad, comeBack } from '../../src/life/engine/act';
import { start, viewOf } from '../../src/life/engine/view';
import { optionsIn } from '../../src/life/actions';
import type { Character, Choices, LifeContext, Person, YearRecord } from '../../src/life/types';
import { CALM, flatContext, person, testContext } from './testNumbers';

vi.setConfig({ testTimeout: 120_000 });

const seeds = (n: number, from = 'p') => Array.from({ length: n }, (_, k) => `${from}${k}`);
const calm = (over: Parameters<typeof flatContext>[0] = {}) => flatContext({ ...CALM, ...over });
const live = (c: Partial<Character>, ctx: LifeContext, choices: Choices = {}, year = 2040, seed = 'x') => liveTo({ character: person(c), seed }, ctx, choices, year);
const short = (p: Person) => `${p.id} ${p.age} ${p.lives} ${p.does ?? '-'}`;
const list = (r: YearRecord) => r.view.people.map(short);
const texts = (years: YearRecord[], kind?: string) => years.flatMap((r) => r.events.filter((e) => !kind || e.kind === kind).map((e) => `${r.view.year} ${e.text}`));
const couple = { partner: true, partnerPay: 900 } as const;
/** A run and its state in 2026, to be changed by hand. */
function at(c: Partial<Character>, ctx: LifeContext, seed = 'x') {
  const run = newRun(person(c), ctx, seed, false);
  return { run, s: start(run), people: (s: State) => viewOf(run, s).people };
}

describe('who is there in 2026', () => {
  it('partner, children from the oldest, mother, father; numbered from the oldest child', () => {
    const [first] = live({ ...couple, partnerAge: 41, children: [4, 12, 8], parents: { mother: 70, father: 58 } }, calm());
    expect(list(first)).toEqual(['partner1 41 withYou working', 'child1 12 withYou school', 'child2 8 withYou school', 'child3 4 withYou kindergarten', 'mother 70 own retired', 'father 58 own -']);
    expect(first.view.people.every((p) => p.assumed === undefined && p.since === undefined)).toBe(true);
    expect(first.view.household.children).toEqual([4, 12, 8]);
  });

  it('an age that was not told is the usual one, and marked as such', () => {
    const usual = (c: Partial<Character>) => live({ ...couple, age: 40, ...c }, calm({ 'partner.olderMan': 3 }))[0].view.people[0];
    expect(usual({ gender: 'woman' })).toMatchObject({ age: 43, assumed: ['age'] });
    expect(usual({ gender: 'man' })).toMatchObject({ age: 37, assumed: ['age'] });
    expect(usual({ gender: 'other' })).toMatchObject({ age: 40, assumed: ['age'] });
    expect(usual({ gender: 'man', age: 19 }).age).toBe(18);
    const [mother, father] = live({ age: 40, parents: { mother: 'unknown', father: 71 } }, calm({ 'parents.motherOlder': 26 }))[0].view.people;
    expect(mother).toMatchObject({ id: 'mother', age: 66, assumed: ['age'] });
    expect(father.assumed).toBeUndefined();
  });

  it('a parent who is not living, or not spoken of, is nowhere', () => {
    expect(live({ parents: { father: 70 } }, calm())[0].view.people.map((p) => p.id)).toEqual(['father']);
    expect(live({ parents: {} }, calm())[0].view.people).toEqual([]);
    expect(live({}, calm())[0].view.people).toEqual([]);
  });

  it('parents live with a reader who lives in their home, until they move out', () => {
    const years = live({ age: 25, home: 'parents', savings: 20_000, pay: 3000, parents: { mother: 50, father: 52 } }, calm(), { 2027: 'moveOut' }, 2029);
    expect(years.map((r) => r.view.people.map((p) => p.lives).join())).toEqual(['withYou,withYou', 'withYou,withYou', 'own,own', 'own,own']);
  });
});

describe('a partner', () => {
  it('ages and retires at their own age, not the age of the reader', () => {
    const years = live({ ...couple, gender: 'man', age: 50, partnerAge: 61 }, calm({ 'retire.ageMan': 65, 'retire.ageWoman2026': 63, 'retire.ageWoman2035': 63 }));
    const retired = years.find((r) => r.events.some((e) => e.kind === 'partnerRetired'))!;
    expect(retired.view.year).toBe(2029);
    expect(retired.view.people[0]).toMatchObject({ age: 64, does: 'retired' });
    expect(retired.events.find((e) => e.kind === 'partnerRetired')!.who).toEqual(['partner1']);
  });

  it('who is past retirement age today has a pension from the start, whatever the age of the reader', () => {
    expect(live({ ...couple, age: 40, partnerAge: 70 }, calm())[0].view.people[0].does).toBe('retired');
    expect(live({ ...couple, age: 70, work: 'retired', partnerAge: 45 }, calm())[0].view.people[0].does).toBe('working');
  });

  it('separation goes by the average age of the two; a birth by the age of the mother', () => {
    const { run, s } = at({ ...couple, gender: 'man', age: 46, partnerAge: 32 }, calm());
    expect(coupleAge(s)).toBe(39);
    expect(motherAge(run, s)).toBe(32);
    expect(live({ ...couple, gender: 'man', age: 46, partnerAge: 32 }, calm({ 'separation.under40': 100 }), {}, 2027)[1].events.map((e) => e.kind)).toContain('separated');
    expect(live({ ...couple, gender: 'man', age: 46, partnerAge: 32 }, calm({ 'conceive.30to34': 100, 'conceive.40to44': 0 }), { 2026: 'child' }, 2027)[1].events.some((e) => e.kind === 'childBorn')).toBe(true);
  });

  it('falls ill at their own age; it takes from their pay or ends their work', () => {
    const ctx = (stop: number) => calm({ 'illness.60plus': 100, 'illness.airPass': 0, 'illness.stopWork': stop, 'illness.payLoss': 10, 'pay.pensionShare': 50 });
    const [first, second, third] = live({ ...couple, age: 40, partnerAge: 60, partnerPay: 1000 }, ctx(0), {}, 2028);
    expect(second.view.people[0]).toMatchObject({ ill: true, does: 'working' });
    expect(second.view.household.partnerPay).toBeCloseTo(first.view.household.partnerPay * 0.9, 4);
    expect(second.view.health.ill).toBe(false);
    expect(texts([second], 'partnerIll')).toEqual(['2027 Your partner falls ill with a long-lasting illness that limits daily life, which takes about €100 a month off their pay.']);
    expect(third.events.some((e) => e.kind === 'partnerIll')).toBe(false);

    const stopped = live({ ...couple, age: 40, partnerAge: 60, partnerPay: 1000 }, ctx(100), {}, 2032);
    expect(stopped[1].view.people[0]).toMatchObject({ ill: true, does: 'out', pay: 500 });
    expect(texts([stopped[1]], 'partnerIll')[1]).toBe('2027 Your partner stops working because of the illness, and gets about €500 a month.');
    // They look for no job, lose none, and the pension they have goes on at retirement age.
    expect(stopped.flatMap((r) => r.events).filter((e) => e.kind === 'partnerJobFound' || e.kind === 'partnerJobLost')).toEqual([]);
    expect(stopped.map((r) => Math.round(r.view.household.partnerPay)).slice(1)).toEqual([500, 500, 500, 500, 500, 500]);
  });

  it('a second one is somebody else: a new number, the usual age, the year they came', () => {
    const ctx = calm({ 'separation.under40': 100, 'ordinary.partnerUnder40': 100, 'partner.olderMan': 3 });
    const years = live({ ...couple, age: 30, partnerAge: 45 }, ctx, {}, 2029);
    expect(years.map((r) => r.view.people.map((p) => `${p.id} ${p.age} ${p.since ?? ''}`).join())).toEqual(['partner1 45 ', '', 'partner2 35 2028', '']);
    expect(years[2].events.find((e) => e.kind === 'metPartner')!.who).toEqual(['partner2']);
    expect(years[3].events.find((e) => e.kind === 'separated')!.who).toEqual(['partner2']);
    expect(years[2].view.people[0].assumed).toBeUndefined();
    const { run } = at({ age: 32 }, ctx);
    expect(usualPartnerAge(run, 32)).toBe(35);
  });
});

describe('children', () => {
  it('reach the ages of kindergarten, school and high school, and nobody is said to go there', () => {
    const years = live({ children: [1] }, calm());
    expect(texts(years, 'schoolStage')).toEqual(['2028 Your child reaches the age of kindergarten.', '2031 Your child reaches the age of school.', '2032 Your child turns 7, and you have about 16 more free hours a week, because children take less care from that age on.', '2040 Your child reaches the age of high school.']);
    expect(years.map((r) => r.view.people[0].does)).toEqual(['small', 'small', ...Array(3).fill('kindergarten'), ...Array(10).fill('school')]);
    expect(texts(live({ children: [5, 14] }, calm(), {}, 2027), 'schoolStage')).toEqual(['2027 One of your children reaches the age of school.', '2027 One of your children reaches the age of high school.']);
    expect(texts(live({ children: [2, 2] }, calm(), {}, 2027), 'schoolStage')).toEqual(['2027 Your children reach the age of kindergarten.']);
  });

  it('a birth adds a new number, whatever became of the others', () => {
    const ctx = calm({ 'conceive.under30': 100, 'conceive.30to34': 100, 'conceive.35to39': 100 });
    const years = live({ ...couple, age: 30, children: [18, 3] }, ctx, { 2026: 'child', 2027: 'child' }, 2028);
    expect(years.map((r) => r.view.people.filter((p) => p.role === 'child').map((p) => `${p.id} ${p.age} ${p.since ?? ''}`))).toEqual([
      ['child1 18 ', 'child2 3 '], ['child1 19 ', 'child2 4 ', 'child3 0 2027'], ['child1 20 ', 'child2 5 ', 'child3 1 2027', 'child4 0 2028'],
    ]);
    expect(years[1].events.find((e) => e.kind === 'childBorn')!.who).toEqual(['child3']);
  });

  it('at 19: studies, then work or none; each step says what it does to the costs', () => {
    const studies = calm({ 'grown.study': 100, 'grown.studyYears': 2, 'grown.work19to24': 100, 'cost.adult': 400, 'cost.child15to18': 30, 'grown.studyCost': 80, 'grown.homeCost': -20 });
    const years = live({ children: [17] }, studies, {}, 2031);
    expect(years.map((r) => r.view.people[0].does)).toEqual(['school', 'school', 'student', 'student', 'working', 'working']);
    expect(years.map((r) => Math.round(r.view.money.childrenCost ?? 0))).toEqual([120, 120, 320, 320, -80, -80]);
    expect(texts(years).filter((t) => /child/.test(t))).toEqual([
      '2027 Your child turns 18, and you have about 9 more free hours a week, because no hours of care are counted from that age on.',
      '2028 Your child goes on to study, and your costs go up by about €200 a month.', '2030 Your child ends their studies and starts work, and your costs go down by about €400 a month.',
    ]);
    const out = live({ children: [18] }, calm({ 'grown.study': 0, 'grown.work19to24': 0, 'cost.adult': 400, 'cost.child15to18': 30, 'cost.secondAdult': 60 }), {}, 2027);
    expect(out[1].view.people[0].does).toBe('out');
    expect(texts([out[1]], 'childGrown')).toEqual(['2027 Your child neither studies nor has paid work, and your costs go up by about €120 a month.']);
  });

  it('nobody goes in and out of work by the year: only the other share from 25 on can change it, once', () => {
    const ctx = calm({ 'grown.study': 0, 'grown.work19to24': 50, 'grown.work25to29': 90 });
    let changed = 0;
    for (const seed of seeds(200)) {
      const does = live({ age: 45, children: [19] }, ctx, {}, 2040, seed).map((r) => r.view.people[0].does);
      expect(new Set(does.slice(0, 6)).size).toBe(1);
      expect(new Set(does.slice(6)).size).toBe(1);
      if (does[5] !== does[6]) changed++;
    }
    expect(changed).toBeGreaterThan(50);
    expect(changed).toBeLessThan(110);
  });

  it('who moves out costs nothing any more, stays in the list, and may move abroad and come back', () => {
    const leaves = live({ children: [20] }, calm({ 'grown.study': 0, 'grown.work19to24': 100, 'grown.homeCost': 25, 'cost.adult': 400, 'rent.family': 0, 'grown.leave19to24': 100 }), {}, 2028);
    expect(leaves.map((r) => list(r)[0])).toEqual(['child1 20 withYou working', 'child1 21 own working', 'child1 22 own working']);
    expect(leaves[1].view.household.children).toEqual([]);
    expect(leaves[1].view.money.childrenCost ?? 0).toBe(0);
    expect(texts([leaves[1]], 'childLeaves')).toEqual(['2027 Your child moves into a home of their own, and your costs go down by about €100 a month.']);

    const away = live({ children: [20] }, calm({ 'grown.abroad': 100, 'act.abroad.returns': 100, 'grown.leave19to24': 100 }), {}, 2028);
    expect(away.map((r) => r.view.people[0].lives)).toEqual(['withYou', 'abroad', 'own']);
    expect(texts(away, 'childAbroad').map((t) => t.replace(/, and.*(?=\.)/, ''))).toEqual(['2027 Your child moves abroad.', '2028 Your child moves back to Romania.']);
  });

  it('stay with you or go to the other parent after a separation, and grow up there too', () => {
    const ctx = (stay: number) => calm({ 'separation.under40': 100, 'separation.childrenStayWoman': stay, 'separation.pays': 100, 'grown.study': 100, 'grown.studyYears': 9, 'separation.oneChild': 20, 'separation.twoChildren': 30 });
    const years = live({ ...couple, age: 38, partnerAge: 38, children: [17, 6] }, ctx(0), {}, 2035);
    expect(list(years[1])).toEqual(['child1 18 otherParent school', 'child2 7 otherParent school']);
    expect(years[1].view.household.children).toEqual([]);
    expect(list(years[2])).toEqual(['child1 19 otherParent student', 'child2 8 otherParent school']);
    // Maintenance goes on for a child who studies, until 26.
    const share = (r: YearRecord) => Math.round((100 * (r.view.money.maintenanceOut ?? 0)) / r.view.work.pay);
    expect(years.slice(1).map(share)).toEqual([30, 30, 30, 30, 30, 30, 30, 30, 20]);
    expect(texts(years, 'childStudies').at(-1)).toMatch(/^2035 Your child of 26 still studies, and maintenance for them ends, and your costs go down by about €\d+ a month\.$/);

    const with_ = live({ ...couple, age: 38, partnerAge: 38, children: [17, 6] }, ctx(100), {}, 2035);
    expect(list(with_[1])).toEqual(['child1 18 withYou school', 'child2 7 withYou school']);
    expect(with_[1].view.money.maintenanceIn).toBeGreaterThan(0);
    expect(with_[9].view.money.maintenanceIn!).toBeCloseTo((with_[8].view.money.maintenanceIn! * 20) / 30, 4);
    const separated = with_[1].events.find((e) => e.kind === 'separated')!;
    expect(separated.who).toEqual(['partner1', 'child1', 'child2']);
  });

  it('a separation says only what is so: a grown child who does not study is not paid for', () => {
    const say = (children: number[], study: number, pays = 100, stay = 0) => {
      const ctx = calm({ 'separation.childrenStayWoman': stay, 'separation.pays': pays, 'grown.study': study, 'grown.studyYears': 6 });
      const { run, s, people } = at({ ...couple, children }, ctx);
      const said: string[] = [];
      separate(run, s, 35, (_k, _t, text) => void said.push(text));
      return { text: said[0], people: people(s).map(short) };
    };
    expect(say([21], 0).text).toBe('You and your partner separate; your child lives mostly with your partner.');
    expect(say([21], 100).text).toBe('You and your partner separate; your child lives mostly with your partner, and you pay towards their costs.');
    expect(say([21, 8], 0).text).toBe('You and your partner separate; your children live mostly with your partner, and you pay towards the costs of those who are under 19 or study.');
    expect(say([8], 0, 0).text).toBe('You and your partner separate; your child lives mostly with your partner, and no maintenance is paid.');
    expect(say([8], 0, 100, 100).text).toBe('You and your partner separate; your child lives mostly with you, and your former partner pays towards their costs.');
    expect(say([8], 0, 0, 100).text).toBe('You and your partner separate; your child lives mostly with you, and no maintenance is paid.');
    expect(say([8], 0).people).toEqual(['child1 8 otherParent school']);
  });

  it('no maintenance, no money either way, for a student neither', () => {
    for (const stay of [0, 100]) {
      const ctx = calm({ 'separation.under40': 100, 'separation.childrenStayWoman': stay, 'separation.pays': 0, 'grown.study': 100, 'grown.studyYears': 9 });
      const years = live({ ...couple, age: 38, partnerAge: 38, children: [17, 6] }, ctx, {}, 2032);
      expect(years.every((r) => !r.view.money.maintenanceIn && !r.view.money.maintenanceOut)).toBe(true);
      expect(years[1].events.find((e) => e.kind === 'separated')!.refs).toContainEqual({ number: 'separation.pays' });
    }
  });

  it('a child who studies and moves out costs what that costs, until the studies end; from then on work goes by the later share', () => {
    const ctx = calm({ 'grown.study': 100, 'grown.studyYears': 3, 'grown.leave19to24': 100, 'grown.studyCost': 80, 'grown.studyCostAway': 110, 'rent.family': 0, 'cost.adult': 400, 'grown.work19to24': 0, 'grown.work25to29': 100 });
    const years = live({ children: [18] }, ctx, {}, 2031);
    expect(years.map((r) => short(r.view.people[0]))).toEqual(['child1 18 withYou school', 'child1 19 withYou student', 'child1 20 own student', 'child1 21 own student', 'child1 22 own working', 'child1 23 own working']);
    expect(years.map((r) => Math.round(r.view.money.studyCost ?? 0))).toEqual([0, 0, 440, 440, 0, 0]);
    expect(texts([years[2]], 'childLeaves')).toEqual(['2028 Your child moves into a home of their own, and your costs go up by about €120 a month.']);
    expect(texts([years[4]], 'childWorks')).toEqual(['2030 Your child ends their studies and starts work, and your costs go down by about €440 a month.']);
  });

  it('no money goes either way for a child who studies abroad; it begins again when they are back', () => {
    const ctx = calm({ 'grown.study': 100, 'grown.studyYears': 9, 'grown.studyCostAway': 110, 'cost.adult': 400, 'rent.family': 0, 'grown.abroad': 100, 'act.abroad.returns': 100, 'separation.oneChild': 20 });
    const { run, s } = at({ children: [20] }, ctx);
    s.grown = s.grown.map((g) => ({ ...g, ex: 1000 }));
    const [here, away] = [moneyOf(run, s, 0), (step(run, s, undefined, undefined), moneyOf(run, s, 0))];
    expect(s.grown[0]).toMatchObject({ lives: 'own', there: true, does: 'student' });
    expect([here.maintenance, away.maintenance].map(Math.round)).toEqual([200, 0]);
    expect(here.children).toBeGreaterThan(0);
    expect([away.children, away.study]).toEqual([0, 0]);
    step(run, s, undefined, undefined);
    const back = moneyOf(run, s, 0);
    expect(back.study).toBeCloseTo(440, 6);
    expect(Math.round(back.maintenance)).toBe(200);
  });

  it('go abroad and back with you; who had left stays where they are', () => {
    const { run, s, people } = at({ children: [21, 9], home: 'own' }, calm());
    s.grown = s.grown.map((g) => ({ ...g, lives: 'own' as const }));
    goAbroad(run, s);
    expect(people(s).map((p) => p.lives)).toEqual(['own', 'withYou']);
    s.grown = s.grown.map((g) => ({ ...g, there: true }));
    comeBack(run, s);
    expect(people(s).map((p) => p.lives)).toEqual(['abroad', 'withYou']);
  });

  it('a father or partner who dies takes no child away', () => {
    const years = live({ ...couple, partnerAge: 38, children: [5] }, calm({ 'death.man30to44': 1000, 'death.woman30to44': 1000 }), {}, 2027);
    expect(list(years[1])).toEqual(['child1 6 withYou school']);
    expect(years[1].events.find((e) => e.kind === 'partnerDied')!.who).toEqual(['partner1']);
  });
});

describe('ids', () => {
  it('are never given twice and never change person, over many lives with everything that can happen', () => {
    const c: Partial<Character> = { ...couple, age: 33, partnerAge: 35, children: [16, 12], parents: { mother: 'unknown', father: 'unknown' } };
    const ctx = testContext('managed', { 'separation.under40': 20, 'separation.over40': 20, 'ordinary.partnerUnder40': 40, 'ordinary.partnerOver40': 40, 'ordinary.birth30to34': 40 });
    for (const seed of seeds(150)) {
      const years = live(c, ctx, { 2027: 'child', 2028: 'child', 2030: 'abroad', 2033: 'back', 2035: 'child' }, 2040, seed);
      const born = new Map<string, number>();
      let before: Person[] = [];
      for (const { view, events } of years) {
        expect(new Set(view.people.map((p) => p.id)).size).toBe(view.people.length);
        for (const p of view.people) {
          const year = view.year - p.age;
          if (!born.has(p.id)) born.set(p.id, year);
          expect(born.get(p.id), `${seed} ${p.id}`).toBe(year);
          if (p.since !== undefined) expect(before.some((b) => b.id === p.id) || p.since === view.year).toBe(true);
        }
        // Nobody disappears without a word, and nobody comes back.
        const gone = before.filter((b) => !view.people.some((p) => p.id === b.id));
        for (const g of gone) expect(events.some((e) => e.who?.includes(g.id) && ['partnerDied', 'separated', 'parentDied'].includes(e.kind)), `${seed} ${view.year} ${g.id}`).toBe(true);
        for (const e of events) for (const id of e.who ?? []) expect([...before, ...view.people].some((p) => p.id === id)).toBe(true);
        before = view.people;
      }
      const partners = [...born.keys()].filter((id) => id.startsWith('partner'));
      expect(partners).toEqual(partners.map((_, k) => `partner${k + 1}`));
      const children = [...born.keys()].filter((id) => id.startsWith('child'));
      expect(children).toEqual(children.map((_, k) => `child${k + 1}`));
    }
  });
});

describe('a parent who needs daily help', () => {
  const NEED = { 'help.now65to74': 100, 'help.now75to84': 100, 'help.now85plus': 100, 'act.care.stopsWork': 0, 'act.care.hoursJob': 10, 'act.care.hoursNoJob': 30, 'act.payCare.cost': 300 } as const;
  const start70 = { age: 45, parents: { mother: 70 } };
  const care = (years: YearRecord[]) => years.map((r) => r.view.people.find((p) => p.id === 'mother')?.needsHelp ?? '-');

  it('in 2026 it is told as something that is so, and marked as filled in', () => {
    const [first] = live(start70, calm(NEED), {}, 2026);
    expect(first.view.people[0]).toMatchObject({ needsHelp: 'none', assumed: ['needsHelp'] });
    expect(first.events).toMatchObject([{ kind: 'parentNeedsHelp', turning: false, text: 'In this life your mother already needs help every day.', who: ['mother'] }]);
  });

  it('nothing chosen: one plain sentence, once, and no number changes', () => {
    const years = live(start70, calm(NEED));
    const without = live(start70, calm());
    expect(texts(years, 'parentNeedsHelp').slice(1)).toEqual(['2027 Your mother still needs help every day; none is given or paid for in this life, and no figure was found for what follows from that.']);
    const numbers = (r: YearRecord) => { const { people: _, ...rest } = r.view; return rest; };
    expect(years.map(numbers)).toEqual(without.map(numbers));
  });

  it('helping takes hours every year until they die, and changes no closeness', () => {
    const ctx = calm({ ...NEED, 'death.woman70to79': 0 });
    const [years, without] = [live(start70, ctx, { 2027: 'care' }, 2031), live(start70, ctx, {}, 2031)];
    expect(care(years)).toEqual(['none', 'none', 'you', 'you', 'you', 'you']);
    expect(years.map((r, k) => Math.round(without[k].view.free - r.view.free))).toEqual([0, 0, 10, 10, 10, 10]);
    expect(years.map((r) => r.view.levels.family)).toEqual(without.map((r) => r.view.levels.family));
    expect(texts(years, 'action')).toEqual(['2028 You help your mother every week, about 10 hours.']);

    const { run, s } = at(start70, ctx);
    step(run, s, 'care', undefined);
    const busy = freeHours(run, s, s.i);
    s.parents = {};
    expect(freeHours(run, s, s.i) - busy).toBeCloseTo(10, 6);
  });

  it('who has a job may stop working because of it, once', () => {
    const ctx = calm({ ...NEED, 'act.care.stopsWork': 100, 'jobFind.year': 0.1, 'jobFind.later': 0.1 });
    const years = live(start70, ctx, { 2026: 'care' }, 2028);
    expect(texts([years[1]]).slice(0, 2)).toEqual(['2027 You help your mother every week, about 30 hours.', '2027 You stop working because of the care for your mother, and look for no work while you give it.']);
    expect(years[1].view.work).toMatchObject({ status: 'out', pay: 0, chance: null });
    expect(texts(years, 'stoppedWork')).toHaveLength(1);
    expect(texts(live({ ...start70, work: 'retired', age: 66, parents: { mother: 90 } }, ctx, { 2026: 'care' }, 2028), 'stoppedWork')).toEqual([]);
  });

  it('paying costs the same share of city pay every month until they die', () => {
    const ctx = testContext('managed', { ...CALM, ...NEED, 'pay.growthPass': 100 });
    const years = live({ ...start70, savings: 90_000 }, ctx, { 2026: 'payCare' }, 2036);
    expect(care(years).slice(1).every((x) => x === 'paid')).toBe(true);
    const grown = (k: number) => ctx.world.gdpPerPerson[k] / ctx.world.gdpPerPerson[0];
    years.slice(1).forEach((r, k) => expect(r.view.money.helpPaid).toBeCloseTo(300 * grown(k + 1), 4));
    expect(texts([years[1]], 'action')).toEqual([expect.stringMatching(/^2027 You pay for daily help for your mother, about €\d+ a month\.$/)]);
    const { run, s } = at({ ...start70, savings: 90_000 }, ctx);
    const before = moneyOf(run, s, 0);
    step(run, s, 'payCare', undefined);
    const m = moneyOf(run, s, 0);
    expect(m.living - before.living).toBeCloseTo(300 * s.level, 4);
    s.parents = {};
    expect(moneyOf(run, s, 0).help).toBe(0);
  });

  it('someone for whom it costs nothing is told so', () => {
    expect(texts(live(start70, calm({ ...NEED, 'act.payCare.cost': 0 }), { 2026: 'payCare' }, 2027), 'action')).toEqual(['2027 You arrange daily help for your mother, and it costs you nothing.']);
  });

  it('is offered only for a living parent who needs it and is not helped that way yet, the mother first', () => {
    const why = (c: Partial<Character>, ctx: LifeContext, choices: Choices = {}, year = 2026) =>
      Object.fromEntries(optionsIn({ character: person(c), seed: 'x' }, ctx, choices, year).filter((o) => o.id === 'care' || o.id === 'payCare').map((o) => [o.id, o.possible || o.reason]));
    const nobody = 'This is for people with a living parent who needs help every day.';
    expect(why({}, calm(NEED))).toEqual({ care: nobody, payCare: nobody });
    expect(why({ parents: { mother: 70 } }, calm())).toEqual({ care: nobody, payCare: nobody });
    const both = { age: 45, savings: 90_000, parents: { mother: 70, father: 72 } };
    expect(why(both, calm(NEED))).toEqual({ care: true, payCare: true });
    expect(why(both, calm(NEED), { 2026: 'care' }, 2027)).toEqual({ care: true, payCare: true });
    expect(why(both, calm(NEED), { 2026: 'care', 2027: 'payCare' }, 2028)).toEqual({ care: true, payCare: true });
    expect(why(both, calm(NEED), { 2026: 'care', 2027: 'care' }, 2028)).toEqual({ care: 'You already help your mother and your father.', payCare: true });
    expect(why(start70, calm(NEED), { 2026: 'payCare' }, 2027)).toEqual({ care: true, payCare: 'You already pay for help for your mother.' });
    expect(why({ ...start70, pay: 300, savings: 0 }, calm({ ...NEED, 'act.payCare.cost': 600 })).payCare).toBe('It costs about €600 a month, more than your savings and what you have left in a year.');
    expect(why({ ...both, pay: 3000 }, calm({ ...NEED, 'act.abroad.job': 100 }), { 2026: 'abroad' }, 2027)).toEqual({ care: 'You live abroad now.', payCare: true });
  });

  it('ends when savings and what is left no longer pay for a year of it, and can be chosen again', () => {
    const ctx = calm({ ...NEED, 'act.payCare.cost': 900 });
    const years = live({ ...start70, savings: 30_000, pay: 900 }, ctx, { 2026: 'payCare' }, 2032);
    const at = years.findIndex((r) => r.events.some((e) => e.text === 'You can no longer pay for the daily help for your mother, and it ends.'));
    expect(at).toBeGreaterThan(1);
    expect(years[at].events.find((e) => e.kind === 'parentNeedsHelp')).toMatchObject({ turning: true, who: ['mother'] });
    expect(care(years).slice(1, at).every((x) => x === 'paid')).toBe(true);
    expect(care(years).slice(at).every((x) => x === 'none')).toBe(true);
    expect(years[at].view.money.savings).toBeGreaterThan(-12 * 900);
    // Said once, not again a year later as if nothing had been chosen.
    expect(texts(years, 'parentNeedsHelp')).toHaveLength(2);
    expect(care(live({ ...start70, savings: 30_000, pay: 900 }, ctx, { 2026: 'payCare', [2026 + at]: 'care' }, 2027 + at)).at(-1)).toBe('you');
  });

  it('can change from giving the help to paying for it, and back', () => {
    const ctx = calm(NEED);
    const years = live(start70, ctx, { 2026: 'care', 2027: 'payCare', 2028: 'care' }, 2029);
    const given = years.map((r) => r.view.people.find((p) => p.id === 'mother')?.needsHelp);
    expect(given).toEqual(['none', 'you', 'paid', 'you']);
    expect(years.map((r) => (r.view.money.helpPaid ?? 0) > 0)).toEqual([false, false, true, false]);
    expect(years[2].view.free).toBeGreaterThan(years[1].view.free);
    const said = texts(years, 'action');
    expect(said[1]).toMatch(/^2028 You pay for daily help for your mother, about €\d+ a month, and no longer give it yourself\.$/);
    expect(said[2]).toMatch(/^2029 You help your mother every week, about \d+ hours, and no longer pay for it\.$/);
  });

  it('helping ends with a move abroad, and is told', () => {
    const years = live({ ...start70, pay: 3000, savings: 20_000 }, calm({ ...NEED, 'act.abroad.job': 100 }), { 2026: 'care', 2028: 'abroad' }, 2030);
    expect(care(years)).toEqual(['none', 'you', 'you', 'none', 'none']);
    expect(texts([years[3]], 'parentNeedsHelp')).toEqual(['2029 You no longer help your mother, because you live abroad.']);
    expect(texts([years[4]], 'parentNeedsHelp')).toEqual([]);
  });

  it('both parents who die in one year are told in one sentence', () => {
    const years = live({ age: 45, parents: { mother: 70, father: 72 } }, calm({ 'death.woman70to79': 1000, 'death.man70to79': 1000 }), {}, 2027);
    expect(texts([years[1]], 'parentDied')).toEqual(['2027 Your mother and your father die in the same year.']);
    expect(years[1].view.people).toEqual([]);
    // Each reason says whose it is.
    const likely = live({ age: 45, parents: { mother: 70, father: 72 } }, calm({ ...NEED, 'death.woman70to79': 990, 'death.man70to79': 980 }), {}, 2027);
    const steps = likely[1].events.find((e) => e.kind === 'parentDied')?.why?.steps.map((x) => x.what);
    expect(steps).toEqual([expect.stringMatching(/^your mother needs /), expect.stringMatching(/^your father needs /)]);
  });
});
