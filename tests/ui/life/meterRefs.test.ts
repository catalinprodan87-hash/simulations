import { liveTo } from '../../../src/life/engine';
import { MATTERS, type ActionId, type Character, type Choices, type LifeView, type Ref } from '../../../src/life/types';
import { lastYearRefs, meterRefs, moneyRefs, monthRefs } from '../../../src/ui/life/meterRefs';
import { CALM, person, testContext } from '../../life/testNumbers';

const ctx = testContext('managed');
const live = (character: Character, year = 2026, choices: Choices = {}, seed = 'r') => liveTo({ character, seed }, ctx, choices, year).map((r) => r.view);
const ids = (refs: Ref[]) => refs.map((r) => ('number' in r ? r.number : r.indicator));

describe('housing', () => {
  it('names the usual rent only when the reader did not give their own', () => {
    const usual = moneyRefs(live(person()), person());
    expect(ids(usual.refs)).toContain('rent.titan');
    expect(usual.lines).toEqual([]);

    const told = person({ homePay: 450 });
    for (const { refs, lines } of [moneyRefs(live(told, 2030), told), meterRefs('home', live(told, 2030), told)]) {
      expect(ids(refs)).not.toContain('rent.titan');
      expect(ids(refs)).toContain('avgRentEur');
      expect(lines).toEqual(['Your rent is your own answer: about €450 a month in 2026. It moves with rents in the city.']);
    }
  });

  it('a loan payment they gave stands in place of the typical debt', () => {
    const told = person({ home: 'loan', homePay: 400 });
    const mine = meterRefs('home', live(told), told);
    expect(ids(mine.refs)).not.toContain('loan.leftToday');
    expect(ids(mine.refs)).toContain('loan.yearsLeft');
    expect(mine.lines[0]).toMatch(/^Your loan payment is your own answer: about €400 a month in 2026\./);
    const unsaid = person({ home: 'loan' });
    expect(ids(meterRefs('home', live(unsaid), unsaid).refs)).toEqual(expect.arrayContaining(['loan.leftToday', 'loan.yearsLeft']));
  });

  it('their own rent ends with a move abroad', () => {
    const told = person({ homePay: 450, savings: 50000 });
    const lived = live(told, 2027, { 2026: 'abroad' });
    expect(lived[1].abroad).toBe(true);
    const { refs, lines } = moneyRefs(lived, told);
    expect(lines).toEqual([]);
    expect(ids(refs)).toContain('act.abroad.rent');
  });
});

it('a cheaper flat is named also when the flat before it was not the first one', () => {
  const owner = person({ home: 'own' });
  const calm = testContext('managed', CALM);
  const lived = (choices: Choices) => liveTo({ character: owner, seed: 'r' }, calm, choices, 2030).map((r) => r.view);
  expect(ids(moneyRefs(lived({ 2026: 'sell' }), owner).refs)).not.toContain('act.smaller.rent');
  expect(ids(moneyRefs(lived({ 2026: 'sell', 2028: 'smaller' }), owner).refs)).toContain('act.smaller.rent');
});

describe('housing after a move', () => {
  const calm = testContext('managed', CALM);
  const moved = (character: Character, choices: Choices, year = 2032) => liveTo({ character, seed: 'r' }, calm, choices, year).map((r) => r.view);

  it('a rent they told us moved along in proportion, and says so with both numbers', () => {
    const told = person({ homePay: 450, savings: 60_000 });
    const { refs, lines } = moneyRefs(moved(told, { 2026: 'move-obor' }), told);
    expect(lines).toEqual([
      'Your rent starts from your own answer: about €450 a month in 2026, in Titan. For Obor it is changed in proportion to the usual rents in Titan and Obor. It moves with rents in the city.',
    ]);
    expect(ids(refs)).toEqual(expect.arrayContaining(['rent.titan', 'rent.obor', 'avgRentEur']));
  });

  it('moved back, it is their own answer again', () => {
    const told = person({ homePay: 450, savings: 60_000 });
    const { refs, lines } = moneyRefs(moved(told, { 2026: 'move-obor', 2029: 'move-titan' }), told);
    expect(lines).toEqual(['Your rent is your own answer: about €450 a month in 2026. It moves with rents in the city.']);
    expect(ids(refs)).not.toContain('rent.obor');
  });

  it('an unsaid rent is the usual one of the new place', () => {
    const c = person({ savings: 60_000 });
    const { refs, lines } = moneyRefs(moved(c, { 2026: 'move-obor' }), c);
    expect(lines).toEqual([]);
    expect(ids(refs)).toContain('rent.obor');
    expect(ids(refs)).not.toContain('rent.titan');
  });

  it('an owner who moves has a new loan, not the one they told us about', () => {
    const told = person({ home: 'loan', homePay: 300, pay: 3000, savings: 60_000 });
    const lived = moved(told, { 2026: 'move-aviatiei' }, 2028);
    expect(lived[2].home).toMatchObject({ tenure: 'loan', place: 'aviatiei' });
    const { refs, lines } = moneyRefs(lived, told);
    expect(lines).toEqual(['The payment you told us, about €300 a month in 2026, was for your loan of that time. This is a new one, from when you bought your flat in Aviației.']);
    expect(ids(refs)).toEqual(expect.arrayContaining(['price.aviatiei', 'price.titan', 'home.sellFees', 'loan.deposit', 'loan.years', 'loan.rate']));
    expect(ids(refs)).not.toContain('loan.yearsLeft');
  });

  it('the trip to work is that of the neighbourhood, and nobody has one abroad', () => {
    const c = person({ savings: 60_000 });
    expect(ids(meterRefs('time', moved(c, { 2026: 'move-obor' }), c).refs)).toContain('commute.obor');
    expect(ids(meterRefs('time', moved(c, {}), c).refs)).toContain('commute.titan');
    expect(ids(meterRefs('time', moved(c, { 2026: 'abroad' }), c).refs).filter((r) => r.startsWith('commute.'))).toEqual([]);
  });
});

describe('pensions from abroad', () => {
  const old = person({ age: 60, savings: 50_000 });
  // Everyone finds work there, so there are years that count.
  const works = testContext('managed', { ...CALM, 'act.abroad.job': 100 });
  const lived = liveTo({ character: old, seed: 'r' }, works, { 2026: 'abroad' }, 2040).map((r) => r.view);

  it('name their numbers once they are paid, and not before', () => {
    const before = lived.filter((v) => v.work.status !== 'retired');
    expect(before.at(-1)!.abroad).toBe(true);
    expect(ids(moneyRefs(before, old).refs)).not.toContain('pay.pensionYearAbroad');
    const { refs, lines } = moneyRefs(lived, old);
    expect(lived.at(-1)!.work.status).toBe('retired');
    expect(ids(refs)).toEqual(expect.arrayContaining(['pay.pensionShare', 'pay.pensionYears', 'pay.pensionYearAbroad']));
    expect(lines.join(' ')).toMatch(/a month of your pension comes from work abroad\. That part is paid from retirement age on/);
  });

  it('someone stopped by an illness has a pension, and waits for the part from abroad', () => {
    const at = lived.findIndex((v) => v.work.status === 'retired');
    const last = lived[at - 1];
    const stopped: LifeView = { ...last, work: { ...last.work, status: 'out', lossRisk: null, chance: 0 } };
    const { refs, lines } = moneyRefs([...lived.slice(0, at - 1), stopped], old);
    expect(ids(refs)).toEqual(expect.arrayContaining(['pay.pensionShare', 'pay.pensionYears']));
    expect(ids(refs)).not.toContain('pay.benefit');
    expect(lines).toContain('You also worked abroad. That part of your pension is paid from retirement age on, so it is not in this money yet.');
  });
});

describe('work', () => {
  it('a graduate without work looks for a first job, anyone else for a new one', () => {
    const out = (v: LifeView): LifeView => ({ ...v, work: { ...v.work, status: 'out', lossRisk: null, chance: 60 } });
    const student = person({ age: 23, work: 'student', lastWork: 'care' });
    const [now] = live(student);
    expect(ids(meterRefs('work', [now, out(now)], student).refs)).toContain('jobFind.firstJob');
    const [before] = live(person());
    const lost = ids(meterRefs('work', [before, out(before)], person()).refs);
    expect(lost).toContain('jobFind.year');
    expect(lost).not.toContain('jobFind.firstJob');
  });
});

it('says what was answered about health, and that nothing is assumed without an answer', () => {
  const ill = person({ ill: true });
  expect(meterRefs('health', live(ill), ill)).toEqual({ refs: [], lines: [expect.stringMatching(/^You told us/)] });
  expect(meterRefs('health', live(person()), person()).lines[0]).toMatch(/none is assumed/);
  const well = person({ ill: false });
  expect(meterRefs('health', live(well), well).lines).toEqual([]);
});

it('every meter of every life can be traced, to numbers that exist', () => {
  const people = [person(), person({ age: 20, work: 'student', home: 'parents' }), person({ age: 70, work: 'retired', home: 'own' }), person({ home: 'loan', partner: true, partnerPay: 900, children: [3, 9] })];
  for (const c of people) {
    const lived = live(c, 2040, { 2027: 'side', 2029: 'abroad' });
    for (let y = 1; y <= lived.length; y++) {
      for (const m of MATTERS) {
        const { refs } = meterRefs(m, lived.slice(0, y), c);
        expect(refs.length).toBeGreaterThan(0);
        for (const r of refs) if ('number' in r) expect(ctx.numbers[r.number], r.number).toBeDefined();
      }
    }
  }
});

it('several changes in a year: each one counts, also one that was not the first', () => {
  const c = person({ home: 'own', savings: 60_000 });
  const records = (ids: readonly ActionId[]) => liveTo({ character: c, seed: 'several' }, ctx, { 2026: ids }, 2027);
  const both = records(['check', 'insulate']);
  expect(both[1].also).toEqual([{ id: 'insulate', result: 'worked' }]);
  expect(ids(monthRefs(both, c).refs)).toContain('act.insulate.energy');
  expect(ids(lastYearRefs(both, c).refs)).toEqual(expect.arrayContaining(['act.check.cost', 'act.insulate.cost']));
  // A wedding is paid too.
  const couple = person({ partner: true, partnerPay: 900, savings: 60_000 });
  const wed = liveTo({ character: couple, seed: 'several' }, ctx, { 2026: ['check', 'marry'] }, 2027);
  if (wed[1].also?.[0].result === 'worked') expect(ids(lastYearRefs(wed, couple).refs)).toEqual(expect.arrayContaining(['act.check.cost', 'wedding.cost']));
});
