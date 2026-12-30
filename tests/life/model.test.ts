// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { FUTURE_IDS } from '../../src/data/schema';
import { actionCosts, actionTitle, actionWhy, optionsIn } from '../../src/life/actions';
import { hundred, liveTo, tryAction } from '../../src/life/engine';
import { luck } from '../../src/life/luck';
import { describe as inWords, score } from '../../src/life/meters';
import { ACTION_IDS, LIFE_NUMBER_IDS, moveId, type ActionId, type LifeNumberId } from '../../src/life/numbers';
import { MATTERS, type Character, type Choices, type LifeContext, type LifeEvent, type LifeView, type Matter } from '../../src/life/types';
import { WORLD_INDICATORS } from '../../src/life/world';
import { CALM, flatContext, person, testContext } from './testNumbers';

const contexts = Object.fromEntries(FUTURE_IDS.map((f) => [f, testContext(f)])) as Record<(typeof FUTURE_IDS)[number], LifeContext>;
const seeds = (n: number, name = 's') => Array.from({ length: n }, (_, k) => `${name}${k}`);
const last = <T,>(a: T[]) => a[a.length - 1];
const kinds = (events: LifeEvent[]) => events.map((e) => e.kind);

describe('luck and choices', () => {
  const life = { character: person({ age: 27, partner: true, partnerPay: 800, savings: 30000 }), seed: 'one' };
  it('the same seed gives the same life, and a different one can end differently', () => {
    const ends = seeds(20).map((seed) => JSON.stringify(liveTo({ ...life, seed }, contexts.managed, {}, 2040)));
    expect(JSON.stringify(liveTo({ ...life, seed: 's3' }, contexts.managed, {}, 2040))).toBe(ends[3]);
    expect(new Set(ends).size).toBe(20);
  });

  it('gives one record a year; asking for fewer years gives the same first years', () => {
    const all = liveTo(life, contexts.fractured, {}, 2040);
    expect(all.map((r) => r.view.year)).toEqual(Array.from({ length: 15 }, (_, i) => 2026 + i));
    expect(liveTo(life, contexts.fractured, {}, 2033)).toEqual(all.slice(0, 8));
    expect(all[0].events).toEqual([]);
    all.slice(1).forEach((r) => expect(r.events.length).toBeGreaterThan(0));
  });

  it('a choice changes nothing up to its own year, and its result is in the next one', () => {
    for (const id of ACTION_IDS) {
      const without = liveTo(life, contexts.managed, {}, 2040);
      const withIt = liveTo(life, contexts.managed, { 2030: id }, 2040);
      expect(withIt.slice(0, 5)).toEqual(without.slice(0, 5));
      expect(withIt[5].action?.id).toBe(id);
      expect(liveTo(life, contexts.managed, { 2030: id }, 2030)).toEqual(without.slice(0, 5));
    }
  });

  it('a choice does not change the luck of anything else', () => {
    const calm = (choices: Choices, seed: string) =>
      liveTo({ ...life, seed }, contexts.managed, choices, 2040).flatMap((r) => r.events.filter((e) => ['separated', 'partnerDied', 'ill'].includes(e.kind)).map((e) => `${r.view.year} ${e.kind}`));
    seeds(60).forEach((seed) => expect(calm({ 2027: 'course', 2029: 'hobby' }, seed)).toEqual(calm({}, seed)));
  });

  it('another future keeps the luck: what does not depend on the city happens in the same year', () => {
    const c = person({ age: 45, partner: true, partnerPay: 800, parents: { mother: 'unknown', father: 'unknown' } });
    const fate = (f: (typeof FUTURE_IDS)[number], seed: string) =>
      liveTo({ character: c, seed }, contexts[f], {}, 2040).flatMap((r) => r.events.filter((e) => ['separated', 'metPartner', 'parentDied', 'partnerDied'].includes(e.kind)).map((e) => `${r.view.year} ${e.kind}`));
    seeds(60).forEach((seed) => {
      expect(fate('fractured', seed)).toEqual(fate('managed', seed));
      expect(fate('ai-boom', seed)).toEqual(fate('managed', seed));
    });
  });
});

describe('money and home', () => {
  const one = (c: Partial<Character>, ctx: LifeContext, choices: Choices = {}, year = 2040) => liveTo({ character: person(c), seed: 'x' }, ctx, choices, year);

  it('left is income less home, energy and living, and only part of it is saved', () => {
    const ctx = flatContext(CALM);
    const [first, second] = one({ pay: 2000, savings: 1000 }, ctx);
    const m = first.view.money;
    expect(m.left).toBeCloseTo(m.income - m.home - m.energy - m.living, 6);
    expect(m.left).toBeGreaterThan(0);
    expect(second.view.money.savings).toBeCloseTo(1000 + 12 * 0.5 * m.left, 4);
  });

  it('a shortfall takes savings in full, then people live on less, then they owe no more than a lender gives', () => {
    const ctx = flatContext({ ...CALM, 'loan.debtRate': 10 });
    const years = one({ pay: 500, savings: 9000 }, ctx);
    const { left } = years[0].view.money;
    expect(left).toBeLessThan(0);
    expect(years[1].view.money.savings).toBeCloseTo(9000 + 12 * left, 4);
    const limit = 6 * 500;
    years.forEach((r) => expect(r.view.money.savings).toBeGreaterThanOrEqual(-limit - 0.01));
    const told = years.flatMap((r) => r.events.filter((e) => e.kind === 'debt'));
    expect(told.length).toBeGreaterThan(0);
    expect(told.length).toBeLessThan(4);
  });

  it('a home loan shrinks every year in 2026 euros and ends with the home owned', () => {
    const years = one({ age: 40, home: 'loan', pay: 2500 }, flatContext({ ...CALM, 'loan.leftToday': 20, 'loan.yearsLeft': 10 }));
    const owned = years.map((r) => r.view.home.owned);
    owned.slice(1).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(owned[i]));
    expect(owned[0]).toBeCloseTo(80, -1);
    expect(last(years).view.home.tenure).toBe('own');
    expect(years.filter((r) => kinds(r.events).includes('loanPaid'))).toHaveLength(1);
    expect(last(years).view.home.cost).toBeCloseTo(flatContext().numbers['cost.ownHome'].mid, 4);
  });

  it('someone who lives with their parents leaves for a rented flat when a partner comes', () => {
    const c = { age: 25, home: 'parents', pay: 900 } as const;
    const years = one(c, flatContext({ ...CALM, 'ordinary.partnerUnder40': 100 }));
    expect(years[0].view.home.tenure).toBe('parents');
    expect(years[1].view.home.tenure).toBe('rent');
    expect(years[1].events.find((e) => e.kind === 'metPartner')?.text).toMatch(/^You meet someone and move in together in a rented flat; /);
  });

  it('parents pay what a student who lives with them is short of; a student who rents carries the shortage', () => {
    const c = { age: 20, work: 'student', pay: 100, savings: 0 } as const;
    const home = one({ ...c, home: 'parents' }, flatContext(CALM)).filter((r) => r.view.work.status === 'student');
    expect(home.length).toBeGreaterThan(2);
    home.forEach((r) => expect(r.view.money).toMatchObject({ left: 0, savings: 0 }));
    expect(one({ ...c, home: 'rent' }, flatContext(CALM))[0].view.money.left).toBeLessThan(0);
    // What someone earns above the costs stays theirs.
    expect(one({ ...c, home: 'parents', pay: 900 }, flatContext(CALM))[0].view.money.left).toBeGreaterThan(0);
  });

  it('buying needs the deposit, an affordable payment and an age that allows a loan; the reason names the amount', () => {
    const reason = (c: Partial<Character>) => optionsIn({ character: person(c), seed: 'x' }, contexts.managed, {}, 2026).find((o) => o.id === 'buy')!;
    expect(reason({ savings: 3000, pay: 3000 })).toEqual({ id: 'buy', possible: false, reason: expect.stringMatching(/^You need about €18,900 of your own for the deposit and fees, €15,900 more than you have saved\.$/), saving: 'In the middle, 35% of what is left each month is saved, and the rest counts as spent on other things.', reasonRefs: expect.arrayContaining([{ number: 'price.titan' }, { number: 'loan.deposit' }, { number: 'home.buyFees' }, { number: 'cost.savedShare' }]) });
    // Nothing left each month: there is nothing to explain.
    expect(reason({ savings: 100, pay: 400 })).not.toHaveProperty('saving');
    expect(reason({ savings: 25000, pay: 700 }).reason).toMatch(/On your income a bank lends about €/);
    expect(reason({ savings: 25000, pay: 3000, age: 72 }).reason).toMatch(/paid back by age 70/);
    expect(reason({ savings: 25000, pay: 3000 })).toEqual({ id: 'buy', possible: true });
    const bought = one({ savings: 25000, pay: 3000 }, flatContext(CALM), { 2026: 'buy' });
    const share = (100 * (bought[1].view.home.cost - flatContext().numbers['cost.ownHome'].mid)) / 3000;
    expect(share).toBeLessThanOrEqual(40);
    expect(bought[1].view.home).toMatchObject({ tenure: 'loan', spot: 'bought' });
    expect(bought[1].view.money.oneOff).toBeCloseTo(102000 * 0.035, 0);
    const cash = one({ savings: 200000, age: 72, work: 'retired' }, flatContext(CALM), { 2026: 'buy' });
    expect(cash[1].view.home).toMatchObject({ tenure: 'own', owned: 100 });
  });

  it('selling pays out the price less the loan and the costs, and rent starts', () => {
    const ctx = flatContext(CALM);
    const [before, after] = one({ home: 'own', pay: 2500, savings: 0 }, ctx, { 2026: 'sell' }, 2027);
    expect(after.view.home).toMatchObject({ tenure: 'rent', owned: 0 });
    expect(after.view.money.savings - before.view.money.savings).toBeGreaterThan(95000);
    expect(after.view.home.cost).toBeCloseTo(593 * 0.82, 0);
  });

  it('after a separation the income and half of a shared home go', () => {
    const ctx = flatContext({ ...CALM, 'separation.under40': 100 });
    const c = { partner: true, partnerPay: 1000, children: [4, 8], home: 'own' as const, savings: 1000 };
    const [, after] = one(c, ctx, {}, 2027);
    expect(kinds(after.events)).toContain('separated');
    expect(after.view.household).toMatchObject({ partner: false, partnerPay: 0 });
    expect(after.view.home.tenure).toBe('rent');
    expect(after.view.money.savings).toBeGreaterThan(50000);
    const [, rich] = one({ ...c, savings: 200000 }, ctx, {}, 2027);
    expect(rich.view.home.tenure).toBe('own');
    expect(rich.view.money.savings).toBeLessThan(150000);
    // A parent living apart pays; one living with the children is paid.
    const apart = one({ ...c, gender: 'man' }, { ...ctx, numbers: { ...ctx.numbers, 'separation.childrenStayWoman': { ...ctx.numbers['separation.childrenStayWoman'], mid: 100 } } }, {}, 2027)[1].view;
    expect(apart.household.children).toEqual([]);
    expect(apart.money.living).toBeCloseTo(420 + 0.33 * apart.work.pay, 1);
  });

  it('pay changes with a birth, for each birth', () => {
    const ctx = flatContext({ ...CALM, 'conceive.30to34': 100, 'child.payWoman': -10 });
    const years = one({ age: 30, partner: true, partnerPay: 900, pay: 2000 }, ctx, { 2026: 'child', 2028: 'child' }, 2030);
    expect(years.map((r) => Math.round(r.view.work.pay))).toEqual([2000, 1800, 1800, 1620, 1620]);
    expect(years[3].view.household.children).toEqual([2, 0]);
  });
});

describe('a working life', () => {
  it('a student finishes, someone at the legal age retires, and work no longer applies to them', () => {
    const student = liveTo({ character: person({ age: 20, work: 'student', pay: 300 }), seed: 'a' }, contexts.managed, {}, 2040);
    expect(student[2].view.work.status).toBe('student');
    expect(student[3].view.work.status).not.toBe('student');
    expect(kinds(student[3].events)).toContain('firstJob');
    expect(score('work', student[0].view)).toBeNull();
    const old = liveTo({ character: person({ age: 60, gender: 'man' }), seed: 'a' }, flatContext(CALM), {}, 2040);
    expect(old[4].view.work.status).toBe('working');
    expect(old[5].view.work.status).toBe('retired');
    expect(old[5].view.work.pay).toBeCloseTo(0.45 * 1200, 4);
    expect(score('work', old[5].view)).toBeNull();
  });

  it('a first job starts at starting pay, and pay grows with experience at each age', () => {
    const ctx = flatContext({ ...CALM, 'jobFind.year': 99.9, 'jobFind.payChange': 0, 'pay.tech': 2000, 'pay.womenGap': 0, 'pay.starter': -25, 'pay.growthUnder30': 4, 'pay.growth30to44': 1, 'pay.growth45plus': -1 });
    const student = liveTo({ character: person({ age: 22, work: 'student', lastWork: 'tech', pay: 300 }), seed: 'a' }, ctx, {}, 2040);
    const first = student.findIndex((r) => r.view.work.status === 'working');
    expect(student[first].view.work).toMatchObject({ kind: 'tech' });
    expect(student[first].view.work.pay).toBeCloseTo(1500, 4);
    student.slice(first + 1).forEach((r, k) => {
      const before = student[first + k].view;
      expect(r.view.work.pay / before.work.pay).toBeCloseTo(before.age < 30 ? 1.04 : 1.01, 8);
    });
    const couple = liveTo({ character: person({ age: 50, partner: true, partnerPay: 1000 }), seed: 'a' }, ctx, {}, 2027);
    expect(couple[1].view.work.pay).toBeCloseTo(1200 * 0.99, 6);
    expect(couple[1].view.household.partnerPay).toBeCloseTo(990, 6);
  });

  it('in a year without a raise, the pensions of both partners lose the inflation, whatever the reader chose', () => {
    const c = person({ age: 72, work: 'retired', pay: 500, partner: true, partnerPay: 400, savings: 20000 });
    const ctx = testContext('managed', { ...CALM, 'pay.growthPass': 60, 'pay.pensionGrowthPass': 50, 'pay.pensionFrozen': 30, 'cost.inflation': 4 });
    let frozen = 0;
    for (const seed of seeds(300)) {
      const years = liveTo({ character: c, seed }, ctx, {}, 2040);
      const other = liveTo({ character: c, seed }, ctx, { 2026: 'check', 2028: 'hobby' }, 2040);
      years.slice(1).forEach((r, k) => {
        const before = years[k].view;
        const event = r.events.find((e) => e.kind === 'pensionFrozen');
        if (event) frozen++;
        const ratio = r.view.work.pay / before.work.pay;
        if (event) must(Math.abs(ratio - 1 / 1.04) < 1e-9 && !event.turning, 'frozen', r.view);
        else must(ratio >= 1, 'raised', r.view);
        must(Math.abs(r.view.household.partnerPay / before.household.partnerPay - ratio) < 1e-9, 'partner', r.view);
        must(other[k + 1].view.work.pay === r.view.work.pay, 'same years with a choice', r.view);
      });
    }
    // 13 of the 14 years: the rise of 2027 is already law.
    expect(Math.abs(frozen / 3900 - 0.3)).toBeLessThan(4 * Math.sqrt((0.3 * 0.7) / 3900));
    const working = liveTo({ character: person(), seed: 'a' }, testContext('managed', { 'pay.pensionFrozen': 100 }), {}, 2030);
    expect(working.flatMap((r) => kinds(r.events))).not.toContain('pensionFrozen');
  });

  it('hours free from losing work do not bring friends closer, hours free from retiring do', () => {
    const friends = (c: Partial<Character>, over: Parameters<typeof flatContext>[0]) =>
      liveTo({ character: person(c), seed: 'a' }, flatContext({ ...CALM, ...over }), {}, 2027).map((r) => [r.view.free, r.view.levels.friends]);
    const [[freeA, a], [freeB, b]] = friends({ age: 40 }, { 'jobLoss.base': 98, 'jobFind.year': 0 });
    expect(freeB).toBeGreaterThan(freeA + 30);
    expect(b).toBeCloseTo(a, 6);
    const stopped = friends({ age: 40 }, { 'illness.30to44': 98, 'illness.stopWork': 100 });
    expect(stopped[1][1]).toBeCloseTo(stopped[0][1], 6);
    const retired = friends({ age: 64, gender: 'man' }, {});
    expect(retired[1][1]).toBeGreaterThan(retired[0][1] + 5);
    const found = friends({ age: 40, work: 'looking', lastWork: 'office' }, { 'jobFind.year': 99.9 });
    expect(found[1][1]).toBeCloseTo(found[0][1], 6);
  });

  it('an illness can end it, and it does not come back', () => {
    const ctx = flatContext({ ...CALM, 'illness.30to44': 100, 'illness.stopWork': 100 });
    const years = liveTo({ character: person(), seed: 'a' }, ctx, {}, 2040);
    // The month goes short with it.
    expect(kinds(years[1].events)).toEqual(['ill', 'stoppedWork', 'balance']);
    years.slice(1).forEach((r) => expect([r.view.work.status, score('work', r.view)]).toEqual(['out', 0]));
  });

  it('an action that did not work says so and still costs its time and money', () => {
    const ctx = flatContext({ ...CALM, 'act.course.finish': 0 });
    const life = { character: person(), seed: 'a' };
    const [before, year, after] = liveTo(life, ctx, { 2026: 'course' }, 2028);
    expect(year.action).toEqual({ id: 'course', result: 'failed' });
    expect(year.view.money.oneOff).toBe(900);
    expect(year.view.free).toBeCloseTo(before.view.free - 6, 6);
    expect(after.view.free).toBeCloseTo(before.view.free, 6);
    expect(after.view.levels.learning).toBe(before.view.levels.learning);
  });

  it('a club, sport, a hobby and family evenings use free time and never make it less; without enough of it they are not possible', () => {
    const ctx = flatContext({ ...CALM, 'act.club.keepsUp': 100, 'act.sport.keepsUp': 100, 'act.hobby.keepsUp': 100, 'act.together.keepsUp': 100 });
    for (const id of ['club', 'sport', 'hobby', 'together'] as const) {
      const years = liveTo({ character: person(), seed: 'a' }, ctx, { 2026: id }, 2028);
      expect(years[1].action!.result).toBe('worked');
      expect(years.map((r) => r.view.free)).toEqual(Array(3).fill(years[0].view.free));
      const busy = { ...ctx, numbers: { ...ctx.numbers, 'time.personal': { ...ctx.numbers['time.personal'], mid: 101 } } };
      const option = optionsIn({ character: person(), seed: 'a' }, busy, {}, 2026).find((o) => o.id === id)!;
      expect(option.reason).toMatch(/^It takes about \d.* hours a week, and you have \d.* free\.$/);
    }
  });

  it('a club ends, and says so, when no free time is left for it', () => {
    const ctx = flatContext({ ...CALM, 'act.club.keepsUp': 100, 'conceive.35to39': 100, 'child.hoursWoman': 40 });
    const years = liveTo({ character: person({ partner: true, partnerPay: 900 }), seed: 'a' }, ctx, { 2026: 'club', 2027: 'child' }, 2028);
    expect(years[2].view.free).toBeLessThan(2.5);
    expect(years[2].events.map((e) => e.text)).toContainEqual(expect.stringMatching(/^You stop going to the club/));
  });

  it('doing the same again renews its gain and never adds up', () => {
    const ctx = flatContext({ ...CALM, 'act.hobby.learning': 6, 'act.hobby.keepsUp': 100, 'act.hobby.cost': 0 });
    const all = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [2026 + i, 'hobby'])) as Choices;
    const years = liveTo({ character: person(), seed: 'a' }, ctx, all, 2040);
    years.slice(1).forEach((r) => expect(r.view.levels.learning).toBeCloseTo(46, 6));
  });

  it('going abroad and coming back brings pay back to where it was', () => {
    const ctx = flatContext({ ...CALM, 'act.abroad.job': 100, 'jobFind.year': 99.9, 'act.back.pay': 0 });
    const years = liveTo({ character: person({ savings: 20000 }), seed: 'a' }, ctx, { 2026: 'abroad', 2030: 'back' }, 2032);
    expect(years[1].view.abroad).toBe(true);
    expect(years[1].view.work.pay).toBeGreaterThan(1200);
    expect(years[5].view.abroad).toBe(false);
    expect(last(years).view.work.pay).toBeCloseTo(1200, 4);
  });
});

describe('an action over 100 lives', () => {
  const life = { character: person({ matters: ['money', 'time', 'learning'], savings: 20000 }), seed: 'z' };
  it('tallies 100 as changed little when its numbers are neutral', () => {
    const ctx = testContext('managed', { 'act.course.cost': 0, 'act.course.hours': 0, 'act.course.pay': 0, 'act.course.jobLoss': 0, 'act.course.learning': 0 });
    expect(tryAction(life, ctx, {}, 2028, 'course').tally).toEqual({ helped: 0, little: 100, hurt: 0 });
  });

  it('tallies a harmful effect as hurt and a useful one as helped', () => {
    const bad = testContext('managed', { 'act.side.hours': 15, 'act.side.closes': 0 });
    expect(tryAction({ ...life, character: { ...life.character, matters: ['time'] } }, bad, {}, 2028, 'side').tally.hurt).toBeGreaterThan(95);
    const good = testContext('managed', { 'act.hobby.learning': 60, 'act.hobby.keepsUp': 100, 'level.fade': 0 });
    const { tally, byMatter } = tryAction({ ...life, character: { ...life.character, matters: ['learning', 'time'] } }, good, {}, 2028, 'hobby');
    expect(tally.helped).toBeGreaterThan(95);
    expect(byMatter.time!.little).toBe(100);
  });

  it('every tally adds up to 100, and work is left out for someone retired', () => {
    for (const id of ACTION_IDS) {
      const { tally, byMatter } = tryAction(life, contexts.fractured, { 2027: 'buy' }, 2030, id);
      [tally, ...Object.values(byMatter)].forEach((t) => expect(t.helped + t.little + t.hurt).toBe(100));
    }
    const retired = { character: person({ age: 70, work: 'retired', matters: ['work', 'time'] }), seed: 'z' };
    expect(Object.keys(tryAction(retired, contexts.managed, {}, 2028, 'hobby').byMatter)).toEqual(['time']);
  });

  it('measures the average change in units of the smallest change that counts, over what matters', () => {
    // Nothing but the arithmetic: a budget takes 10% off basic costs of 400 in every life and is kept by all.
    const calm = flatContext({ ...CALM, 'act.save.keepsUp': 100, 'act.save.cut': -10, 'cost.adult': 400, 'little.money': 20, 'jobFind.year': 100, 'ordinary.buy': 0, 'ordinary.jobChange': 0, 'ordinary.abroadUnder40': 0, 'ordinary.abroadOver40': 0, 'ordinary.abroadOver60': 0, 'ordinary.course': 0 });
    const of = (matters: Matter[]) => tryAction({ character: person({ age: 45, matters }), seed: 'z' }, calm, {}, 2026, 'save');
    expect(of(['money']).change).toBeCloseTo(40 / 20, 8);
    expect(of(['money', 'learning']).change).toBeCloseTo(40 / 20 / 2, 8);
    expect(tryAction(life, contexts.managed, {}, 2040, 'raise').change).toBe(0);
  });

  it('says how much more or less they own in 2040: savings and the home together, less what is owed on it', () => {
    // Nothing happens but the change itself, and everything left over is spent, so what they own can be worked out by hand.
    const still = { ...CALM, 'cost.savedShare': 0, 'jobFind.year': 100, 'ordinary.buy': 0, 'ordinary.jobChange': 0, 'ordinary.abroadUnder40': 0, 'ordinary.abroadOver40': 0, 'ordinary.abroadOver60': 0, 'ordinary.course': 0 };
    const ctx = flatContext(still);
    const mid = (id: LifeNumberId) => ctx.numbers[id].mid;
    const of = (over: Partial<Character>, id: ActionId) => tryAction({ character: person({ age: 45, pay: 2500, savings: 90_000, ...over }), seed: 'z' }, ctx, {}, 2028, id).wealth;
    const near = (got: number, exact: number) => expect(Math.abs(got - exact), `${got} for ${exact}`).toBeLessThanOrEqual(500);
    const price = mid('price.titan');
    // Whoever sells has the money in place of the flat: they are poorer by the fees, not richer by the price.
    near(of({ home: 'own' }, 'sell'), (-price * mid('home.sellFees')) / 100);
    // A move swaps one flat for another: poorer by the fees of both, whatever the new one costs.
    for (const to of ['rahova', 'obor'] as const) near(of({ home: 'own' }, moveId(to)), -(price * mid('home.sellFees') + mid(`price.${to}`) * mid('home.buyFees')) / 100);
    // Buying at once: the deposit is not lost, and what is paid off since counts as theirs.
    const [{ view }] = liveTo({ character: person({ age: 45, pay: 2500, savings: 90_000 }), seed: 'z' }, ctx, { 2028: 'buy' }, 2040).slice(-1);
    expect(view.home.owned).toBeGreaterThan(0);
    near(of({}, 'buy'), view.money.savings + view.home.worth! - (view.home.owed ?? 0) - 90_000);
    // Without a home it is savings alone, and nobody gains what they do not have.
    expect(tryAction({ character: person({ savings: 40_000 }), seed: 'z' }, ctx, {}, 2026, 'insulate').wealth).toBe(0);
    const costly = testContext('managed', { 'act.check.cost': 5000, 'act.check.illness': 0 });
    expect(tryAction({ character: person({ savings: 20000 }), seed: 'z' }, costly, {}, 2028, 'check').wealth).toBeLessThan(0);
  });

  it('is the same whether or not another action was tried before it', () => {
    const fresh = tryAction({ ...life }, contexts.managed, {}, 2029, 'raise');
    tryAction(life, contexts.managed, {}, 2029, 'club');
    tryAction(life, contexts.fractured, {}, 2029, 'raise');
    expect(tryAction(life, contexts.managed, {}, 2029, 'raise')).toEqual(fresh);
  });
});

describe('dropped actions', () => {
  it('are not offered, are not possible when replayed, and their numbers may be missing', () => {
    for (const id of ACTION_IDS) {
      const ctx = testContext('ai-boom', {}, [id]);
      LIFE_NUMBER_IDS.filter((n) => n.startsWith(`act.${id}.`)).forEach((n) => delete (ctx.numbers as Record<string, unknown>)[n]);
      const life = { character: person({ savings: 40000, age: 24 }), seed: 'd' };
      expect(optionsIn(life, ctx, {}, 2026).some((o) => o.id === id)).toBe(false);
      const [, year] = liveTo(life, ctx, { 2026: id }, 2027);
      expect(year.action).toEqual({ id, result: 'notPossible' });
      expect(hundred(life.character, ctx).scores.money.every(Number.isFinite)).toBe(true);
      ACTION_IDS.filter((a) => a !== id).forEach((a) => tryAction(life, ctx, {}, 2026, a));
    }
  }, 30_000);
});

const EDGES: Character[] = [
  person({ age: 18, work: 'student', pay: 0, savings: 0, home: 'parents', parents: { mother: 'unknown', father: 'unknown' } }),
  person({ age: 90, work: 'retired', pay: 400, partner: true, partnerPay: 350, home: 'loan', parents: { mother: 'unknown', father: 'unknown' }, savings: 0 }),
  person({ age: 90, work: 'looking', pay: 0, savings: 0, gender: 'man' }),
  person({ age: 68, work: 'retired', pay: 450, home: 'loan', savings: 500 }),
  person({ age: 36, partner: true, partnerPay: 700, children: [0, 2, 4, 7, 11], home: 'rent' }),
  person({ age: 48, gender: 'other', children: [25, 19, 18, 17, 0], home: 'own', partner: true }),
  person({ age: 30, pay: 0, savings: 0, partner: true, partnerPay: 0, children: [1], home: 'rent' }),
  person({ age: 44, work: 'looking', lastWork: 'tech', pay: 0, savings: 0, home: 'loan', children: [3] }),
  person({ age: 75, work: 'tech', pay: 4000, savings: 300000, home: 'parents', parents: { mother: 'unknown' } }),
  person({ age: 70, work: 'student', pay: 300, home: 'rent' }),
  person({ age: 25, partner: true, partnerPay: 5000, pay: 9000, savings: 500000, home: 'own' }),
];
const BANNED = /unfortunately|luckily|sadly|happily|finally|at last|sorry|congrat|hope|should|!|\bNaN\b|undefined|null|Infinity|€-|-€| {2}|€0\b/i;
const REFS = new Set<string>(LIFE_NUMBER_IDS);
const INDICATORS = new Set(Object.values(WORLD_INDICATORS).map(([id, level]) => `${id} ${level}`));

/** Thousands of years are checked: a plain throw is much faster than an assertion for each. */
const must = (ok: boolean, what: string, at: unknown) => {
  if (!ok) throw new Error(`${what}: ${JSON.stringify(at)}`);
};

function checkView(v: LifeView) {
  const walk = (x: unknown): boolean => (typeof x === 'number' ? Number.isFinite(x) : x && typeof x === 'object' ? Object.values(x).every(walk) : true);
  must(walk(v), 'a number that is none', v);
  must(v.free >= 0 && v.free < 168, 'free time', v);
  must(v.home.owned >= 0 && v.home.owned <= 100 && v.home.share >= 0, 'home', v);
  must(v.money.income >= 0 && v.money.home >= 0 && v.money.energy >= 0 && v.money.living >= 0, 'money', v);
  must(Object.values(v.levels).every((l) => l >= 0 && l <= 100), 'levels', v);
  must(JSON.stringify(v.household.children.slice().sort()) === JSON.stringify(v.people.filter((p) => p.role === 'child' && p.lives === 'withYou').map((p) => p.age).sort()), 'children', v);
  must(v.household.partner || v.household.partnerPay === 0, 'partner', v);
  must((v.work.lossRisk === null) === (v.work.status !== 'working'), 'risk', v);
  for (const m of MATTERS) {
    const s = score(m, v);
    must(s === null || Number.isFinite(s), `score of ${m}`, v);
    const words = inWords(m, v);
    must(!/NaN|undefined|Infinity/.test(`${words.main} ${words.detail ?? ''}`), `words of ${m}`, words);
  }
}

function checkEvents(events: LifeEvent[], before: LifeView, after: LifeView, c: Character) {
  const k = kinds(events);
  const has = (x: LifeEvent['kind']) => k.includes(x);
  for (const e of events) {
    must(!BANNED.test(e.text), 'wording', e.text);
    // One sentence: a capital letter, one full stop at the end.
    must(/^[A-Z][^!?]*\.$/.test(e.text) && !/\. /.test(e.text), 'one sentence', e.text);
    must(e.refs.every((r) => ('number' in r ? REFS.has(r.number) : INDICATORS.has(`${r.indicator} ${r.level}`))), 'refs', e);
  }
  must(!has('quiet') || k.length === 1, 'a quiet year with news', k);
  must(!has('income') || k.some((x) => x !== 'income'), 'an income sentence on its own', k);
  for (const x of ['separated', 'partnerDied', 'partnerJobLost', 'partnerRetired'] as const) must(!has(x) || before.household.partner, x, before);
  must(!has('metPartner') || !before.household.partner, 'met a partner', before);
  must(!has('separated') || !has('partnerDied'), 'separated and widowed', k);
  must(!has('jobLost') || before.work.status === 'working', 'lost a job', before);
  // Who stops working because of the care looks for work from the start of that year.
  must(!has('stillOut') || before.work.status === 'out' || before.abroad !== after.abroad || has('stoppedWork'), 'still out', before);
  must(!has('rentJump') || after.home.tenure === 'rent', 'rent', after);
  must(!has('childBorn') || before.household.motherAge! < 45, 'birth', before);
  must(!has('parentDied') || Object.keys(c.parents ?? {}).length > 0, 'parent', c);
}

describe('people at the edges', () => {
  it('200 seeds in 3 futures, with random choices: no impossible number, event or sentence', () => {
    for (const [e, c] of EDGES.entries()) {
      for (const seed of seeds(200, `edge${e}-`)) {
        const choices: Choices = {};
        for (let y = 2026; y < 2040; y++) {
          const u = luck(seed, 'choice', y);
          if (u < 0.7) choices[y] = ACTION_IDS[Math.floor((u / 0.7) * ACTION_IDS.length)] as ActionId;
        }
        for (const f of FUTURE_IDS) {
          const years = liveTo({ character: c, seed }, contexts[f], choices, 2040);
          years.forEach((r, i) => {
            checkView(r.view);
            expect(r.view.alive).toBe(true);
            if (i > 0) checkEvents(r.events, years[i - 1].view, r.view, c);
          });
          const parents = years.flatMap((r) => kinds(r.events)).filter((k) => k === 'parentDied').length;
          expect(parents).toBeLessThanOrEqual(Object.keys(c.parents ?? {}).length);
        }
      }
    }
  }, 120_000);

  it('every option has a reason when not possible, and every action has a title, a cost and a why', () => {
    for (const c of EDGES) {
      const life = { character: c, seed: 'e' };
      for (const year of [2026, 2033, 2039]) {
        const view = last(liveTo(life, contexts.fractured, {}, year)).view;
        for (const o of optionsIn(life, contexts.fractured, {}, year)) {
          expect(o.reason === undefined).toBe(o.possible);
          if (o.reason) expect(o.reason).toMatch(/^[A-Z].*\.$/);
          for (const { text, refs } of [actionCosts(o.id, view, contexts.fractured), actionWhy(o.id, view, contexts.fractured, year)]) {
            expect(text).toMatch(/^.+\.$/);
            expect(text).not.toMatch(/NaN|undefined|Infinity|should|!/);
            expect(refs.length).toBeGreaterThan(0);
          }
          expect(actionTitle(o.id, view).length).toBeGreaterThan(5);
        }
      }
      for (const f of FUTURE_IDS) {
        const h = hundred(c, contexts[f]);
        MATTERS.forEach((m) => {
          expect(h.scores[m].length).toBeLessThanOrEqual(100 - h.died);
          expect(h.scores[m].every(Number.isFinite)).toBe(true);
          expect([...h.scores[m]].sort((a, b) => a - b)).toEqual(h.scores[m]);
        });
      }
    }
  }, 60_000);
});

describe('speed', () => {
  it('100 lives in under 300 ms, and every action of one person in under 1.5 s', () => {
    const c = person({ partner: true, partnerPay: 900, children: [3], matters: ['money', 'work', 'time', 'health', 'family'], savings: 30000 });
    hundred(c, contexts.managed);
    let t = performance.now();
    hundred(c, contexts['ai-boom']);
    expect(performance.now() - t).toBeLessThan(300);
    t = performance.now();
    ACTION_IDS.forEach((id) => tryAction({ character: c, seed: 'fast' }, contexts.managed, {}, 2026, id));
    expect(performance.now() - t).toBeLessThan(1500);
  });
});
