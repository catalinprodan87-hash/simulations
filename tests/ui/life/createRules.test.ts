import { HOME_PAY_RANGES, PAY_RANGES, QUESTIONS, SAVINGS_RANGES, asked, toCharacter, type Draft } from '../../../src/ui/life/questions';
import { randomCharacter } from '../../../src/ui/life/randomCharacter';
import { GENDERS, MATTERS, WORKS, WORK_KINDS, type Character } from '../../../src/life/types';

/** A small seeded generator (mulberry32), so a failure can be repeated. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ids = (d: Draft) => asked(d).map((q) => q.id);

describe('the list of questions', () => {
  it('is in one fixed order', () => {
    expect(QUESTIONS.map((q) => q.id)).toEqual([
      'gender', 'age', 'work', 'pay', 'household', 'partnerPay', 'children', 'home', 'savings', 'health', 'parents', 'matters',
    ]);
  });

  it('leaves out what does not apply', () => {
    const without = (...gone: string[]) => QUESTIONS.map((q) => q.id).filter((id) => !gone.includes(id));
    expect(ids({})).toEqual(without('partnerPay', 'children'));
    expect(ids({ partner: false, children: [] })).toEqual(without('partnerPay', 'children'));
    expect(ids({ partner: true, children: [] })).toEqual(without('children'));
    expect(ids({ partner: true })).toEqual(without());
    expect(ids({ partner: false, children: [4] })).toEqual(without('partnerPay'));
    expect(ids({ partner: false, children: [], home: 'parents' })).toEqual(without('partnerPay', 'children', 'home'));
  });

  it('stores the middle of each range', () => {
    expect(HOME_PAY_RANGES.map((r) => r.value)).toEqual([200, 325, 475, 650, 875, 1250]);
    expect(PAY_RANGES.map((r) => r.value)).toEqual([0, 400, 650, 1000, 1500, 2300, 3650, 5500]);
    expect(SAVINGS_RANGES.map((r) => r.value)).toEqual([0, 1000, 6000, 20000, 55000, 120000]);
  });
});

const done: Draft = {
  gender: 'woman', age: 40, work: 'office', pay: 1500, partner: false, partnerPay: 2300, children: [], home: 'rent', savings: 1000,
  parentsAlive: undefined, matters: ['money'],
};

describe('toCharacter', () => {
  it('keeps rent and health only when said, and rent only where there is one', () => {
    expect(toCharacter({ ...done, homePay: 475, ill: true })).toMatchObject({ homePay: 475, ill: true });
    expect('homePay' in toCharacter({ ...done, home: 'own', homePay: 475 })!).toBe(false);
    expect('ill' in toCharacter({ ...done, ill: undefined })!).toBe(false);
  });

  it('leaves out what was not said and drops stale partner pay', () => {
    const c = toCharacter(done)!;
    expect(c).toEqual({
      gender: 'woman', age: 40, work: 'office', pay: 1500, partner: false, partnerPay: 0, children: [], place: 'titan', home: 'rent',
      savings: 1000, matters: ['money'],
    });
    expect('parentsAlive' in c).toBe(false);
    expect('lastWork' in c).toBe(false);
  });

  it('gives nothing while an answer is missing or no longer fits', () => {
    expect(toCharacter({ ...done, matters: [] })).toBeNull();
    expect(toCharacter({ ...done, work: 'looking' })).toBeNull();
    expect(toCharacter({ ...done, work: 'student' })).toBeNull();
    expect(toCharacter({ ...done, age: 20, children: [7] })).toBeNull();
    expect(toCharacter({ ...done, home: 'parents', parentsAlive: 0 })).toBeNull();
    expect(toCharacter({ ...done, home: undefined })).toBeNull();
  });
});

function check(c: Character) {
  expect(GENDERS).toContain(c.gender);
  expect(Number.isInteger(c.age) && c.age >= 18 && c.age <= 90).toBe(true);
  expect(WORKS).toContain(c.work);
  if (c.work === 'looking' || c.work === 'student') expect(WORK_KINDS).toContain(c.lastWork);
  else expect('lastWork' in c).toBe(false);
  if (c.work === 'student') expect(c.age).toBeLessThanOrEqual(27);
  if (c.work === 'retired') expect(c.age).toBeGreaterThanOrEqual(60);
  if (c.age >= 70) expect(c.work).toBe('retired');
  expect(PAY_RANGES.map((r) => r.value)).toContain(c.pay);
  if (c.pay === 0) expect(['looking', 'student']).toContain(c.work);
  if (c.partner) expect(PAY_RANGES.map((r) => r.value)).toContain(c.partnerPay);
  else expect(c.partnerPay).toBe(0);
  expect(c.children.length).toBeLessThanOrEqual(5);
  for (const k of c.children) {
    expect(Number.isInteger(k) && k >= 0 && k <= 25).toBe(true);
    expect(c.age - k).toBeGreaterThanOrEqual(18);
    expect(c.age - k).toBeLessThanOrEqual(50);
  }
  expect(SAVINGS_RANGES.map((r) => r.value)).toContain(c.savings);
  expect([0, 1, 2]).toContain(c.parentsAlive);
  expect(typeof c.ill).toBe('boolean');
  if (c.home === 'rent' || c.home === 'loan') {
    expect(HOME_PAY_RANGES.map((r) => r.value)).toContain(c.homePay);
    // never more than comes into the home, apart from the smallest range
    expect(c.homePay!).toBeLessThanOrEqual(Math.max(HOME_PAY_RANGES[0].value, c.pay + c.partnerPay));
  } else expect('homePay' in c).toBe(false);
  if (c.age >= 80) expect(c.parentsAlive).toBe(0);
  if (c.home === 'parents') {
    expect(c.age).toBeLessThanOrEqual(34);
    expect(c.partner).toBe(false);
    expect(c.children).toEqual([]);
    expect(c.parentsAlive).toBeGreaterThan(0);
  }
  expect(c.matters.length).toBeGreaterThanOrEqual(1);
  expect(c.matters.length).toBeLessThanOrEqual(5);
  expect(new Set(c.matters).size).toBe(c.matters.length);
  for (const m of c.matters) expect(MATTERS).toContain(m);
  // the same rules as for a person who answers the questions
  expect(toCharacter(c)).toEqual(c);
}

describe('randomCharacter', () => {
  it('makes 500 people who satisfy the rules, and different ones', () => {
    const random = seeded(7);
    const people = Array.from({ length: 500 }, () => randomCharacter(random));
    people.forEach(check);
    expect(new Set(people.map((p) => p.work)).size).toBe(WORKS.length);
    expect(people.some((p) => p.partner && p.children.length > 0)).toBe(true);
    expect(people.some((p) => p.home === 'parents')).toBe(true);
    expect(people.some((p) => p.pay === 0)).toBe(true);
  });

  it('draws illness by age', () => {
    const random = seeded(11);
    const people = Array.from({ length: 4000 }, () => randomCharacter(random));
    const share = (from: number, to: number) => {
      const group = people.filter((p) => p.age >= from && p.age <= to);
      return group.filter((p) => p.ill).length / group.length;
    };
    expect(share(18, 34)).toBeGreaterThan(0.015);
    expect(share(18, 34)).toBeLessThan(0.075);
    expect(share(75, 90)).toBeGreaterThan(0.71);
    expect(share(75, 90)).toBeLessThan(0.83);
  });

  it('holds at both ends of the random numbers', () => {
    check(randomCharacter(() => 0));
    check(randomCharacter(() => 0.999999999));
  });
});
