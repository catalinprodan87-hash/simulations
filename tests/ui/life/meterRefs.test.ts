import { liveTo } from '../../../src/life/engine';
import { MATTERS, type Character, type Choices, type LifeView, type Ref } from '../../../src/life/types';
import { meterRefs, moneyRefs } from '../../../src/ui/life/meterRefs';
import { person, testContext } from '../../life/testNumbers';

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
