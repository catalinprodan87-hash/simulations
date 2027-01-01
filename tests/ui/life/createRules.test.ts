import { CHAPTERS, PAY_RANGES, QUESTIONS, SAVINGS_RANGES, START_OPTIONS, STEPS, answered, asked, atSchool, isOptional, partnerMayWork, questionCount, steps, toCharacter, withChildren, withHousehold, withPlace, withStart, withWork, withoutChapter, type Draft } from '../../../src/ui/life/questions';
import { FACTORS, START_LEVELS } from '../../../src/life/factors';
import { chancesMoved } from '../../../src/ui/life/ChapterPage';
import { realContext } from './realNumbers';
import { randomCharacter } from '../../../src/ui/life/randomCharacter';
import { homePayRanges, placeFacts } from '../../../src/ui/life/places';
import { PLACE_IDS, SECTOR_PEOPLE, type PlaceId } from '../../../src/life/numbers';
import { loanToday } from '../../../src/life/engine/money';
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

const ctx = realContext();
const ids = (d: Draft) => asked(d).map((q) => q.id);

describe('the list of questions', () => {
  it('is in one fixed order, in six chapters', () => {
    expect(CHAPTERS.map((c) => c.questions.map((q) => q.id))).toEqual([
      ['gender', 'age', 'place', 'home'],
      ['education', 'work', 'contract', 'tenure'],
      ['pay', 'savings', 'debts'],
      ['health', 'smoking', 'alcohol', 'sport', 'sleep', 'mood', 'lonely'],
      ['household', 'partnerAge', 'partnerPay', 'partnerEducation', 'partnerContract', 'partnerIll', 'together', 'married', 'closeness', 'children', 'school', 'parents'],
      ['childhood', 'help'],
    ]);
    expect(QUESTIONS).toHaveLength(34);
    expect(new Set(STEPS).size).toBe(40);
    expect(QUESTIONS.map((q) => q.id).filter((id) => !isOptional(id))).toEqual(['gender', 'age', 'place', 'home', 'work', 'pay', 'savings', 'household', 'partnerAge', 'partnerPay', 'children', 'leaveOut', 'matters']);
  });

  it('asks each part of `start`, and offers every level of its factor and no other', () => {
    for (const [id, levels] of Object.entries(START_LEVELS)) {
      if (id === 'school') continue;
      const offered = START_OPTIONS[id as keyof typeof START_OPTIONS].map((o) => o.value) as string[];
      expect([...offered].sort(), id).toEqual([...levels].sort());
    }
    // Every factor that is asked stands with its chapter, so that its page says what it moves.
    const told = CHAPTERS.flatMap((c) => c.factors);
    expect([...told].sort()).toEqual(Object.keys(FACTORS).filter((f) => f in START_LEVELS || f === 'tenure' || f === 'together' || f === 'debts').sort());
    for (const c of CHAPTERS) if (c.factors.length) expect(chancesMoved(c).length, c.id).toBeGreaterThan(0);
  });

  it('leaves out what does not apply', () => {
    const without = (...gone: string[]) => QUESTIONS.map((q) => q.id).filter((id) => !gone.includes(id));
    const job = ['contract', 'tenure'];
    const partner = ['partnerAge', 'partnerPay', 'partnerEducation', 'partnerContract', 'partnerIll', 'together', 'married', 'closeness'];
    const kids = ['children', 'school'];
    expect(ids({})).toEqual(without(...job, ...partner, ...kids));
    expect(ids({ work: 'office', partner: false, children: [] })).toEqual(without(...partner, ...kids));
    for (const work of ['student', 'retired', 'looking'] as const) expect(ids({ work, partner: false, children: [] })).toEqual(without(...job, ...partner, ...kids));
    expect(ids({ work: 'tech', partner: true, partnerPay: 1000, children: [] })).toEqual(without(...kids));
    expect(ids({ work: 'tech', partner: true, partnerPay: 0, children: [] })).toEqual(without('partnerContract', ...kids));
    expect(ids({ work: 'tech', partner: true, partnerPay: 650, children: [8] })).toEqual(without());
    expect(ids({ work: 'tech', partner: false, children: [4] })).toEqual(without(...partner, 'school'));
    expect(ids({ work: 'tech', partner: false, children: [], home: 'parents' })).toEqual(without('household', ...partner, ...kids));
  });

  it('a partner who may work: something comes in, below retirement age', () => {
    expect(partnerMayWork({ partner: true, partnerPay: 1000, partnerAge: 64 })).toBe(true);
    expect(partnerMayWork({ partner: true, partnerPay: 1000, partnerAge: 65 })).toBe(false);
    expect(partnerMayWork({ partner: true, partnerPay: 1000, age: 70 })).toBe(false);
    expect(partnerMayWork({ partner: true, partnerPay: 0, partnerAge: 40 })).toBe(false);
    expect([5, 6, 18, 19].map(atSchool)).toEqual([false, true, true, false]);
  });

  it('a skipped chapter keeps what the game needs, and its count says how many questions there can be', () => {
    const d = withoutChapter({ work: 'office', partner: true, children: [8] }, 'people');
    expect(steps(d).filter((id) => CHAPTERS[4].questions.some((q) => q.id === id))).toEqual(['household', 'partnerAge', 'partnerPay', 'children']);
    const count = (draft: Draft) => CHAPTERS.map((c) => Object.values(questionCount(draft, c)).join('-'));
    expect(count({})).toEqual(['4-4', '2-4', '3-3', '7-7', '2-12', '2-2']);
    expect(count({ home: 'parents', partner: false, children: [], work: 'trades' })).toEqual(['4-4', '4-4', '3-3', '7-7', '1-1', '2-2']);
  });

  it('stores the middle of each range', () => {
    expect(PAY_RANGES.map((r) => r.value)).toEqual([0, 400, 650, 1000, 1500, 2300, 3650, 5500]);
    expect(SAVINGS_RANGES.map((r) => r.value)).toEqual([0, 1000, 6000, 20000, 55000, 120000]);
  });
});

const done: Draft = {
  gender: 'woman', age: 40, work: 'office', pay: 1500, partner: false, partnerPay: 2300, children: [], place: 'titan', home: 'rent', savings: 1000,
  parents: undefined, matters: ['money'],
};

describe('what an earlier answer does to the later ones', () => {
  const start = { education: 'high', contract: 'permanent', tenure: 4, partnerEducation: 'low', partnerContract: 'self', partnerIll: true, together: 5, married: 'yes', closeness: 'close', school: ['well', null] } as const;
  const full: Draft = { ...done, partner: true, children: [8, 3], start: { ...start, school: [...start.school] } };

  it('another job keeps the contract, no job drops it', () => {
    expect(withWork(full, 'tech').start).toMatchObject({ contract: 'permanent', tenure: 4 });
    expect(Object.keys(withWork(full, 'retired').start!)).not.toEqual(expect.arrayContaining(['contract']));
    expect(withWork(full, 'retired').start).toMatchObject({ education: 'high', closeness: 'close' });
  });

  it('a partner who is gone takes their answers along, and children theirs', () => {
    expect(withHousehold(full, 'children').start).toEqual({ education: 'high', contract: 'permanent', tenure: 4, school: ['well', null] });
    expect(withHousehold(full, 'partner').start).toMatchObject({ partnerIll: true, together: 5 });
    expect(withHousehold(full, 'partner').start).not.toHaveProperty('school');
    expect(withHousehold(full, 'partnerChildren').start).toEqual(full.start);
    expect(withHousehold({ ...full, start: undefined, skipped: ['married', 'smoking'] }, 'alone').skipped).toEqual(['smoking']);
  });

  it('school belongs to a child of school age', () => {
    expect(withChildren(full, [{ age: 19, school: 'well' }, { age: 6, school: 'badly' }]).start!.school).toEqual([null, 'badly']);
    expect(withChildren(full, [{ age: 19, school: 'well' }]).start).not.toHaveProperty('school');
    expect('children' in withChildren(full, [])).toBe(false);
  });

  it('only what applies reaches the character', () => {
    const c = toCharacter({ ...full, work: 'retired', partnerPay: 0, partnerAge: 40, children: [8, 3] })!;
    expect(c.start).toEqual({ education: 'high', partnerEducation: 'low', partnerIll: true, together: 5, married: 'yes', closeness: 'close', school: ['well', null] });
    expect('start' in toCharacter(withStart(done, 'smoking', undefined))!).toBe(false);
    for (const key of ['skipped', 'left', 'editing']) expect(key in toCharacter({ ...done, skipped: ['smoking'], left: ['past'], editing: 'age' })!).toBe(false);
    // Years that cannot be are asked again.
    expect(toCharacter({ ...done, start: { tenure: 25 } })).toBeNull();
    expect(toCharacter({ ...done, start: { tenure: 24 } })).toMatchObject({ start: { tenure: 24 } });
  });
});

describe('the six neighbourhoods', () => {
  it('stand with their sector, the way there and their own numbers', () => {
    const facts = placeFacts(ctx);
    expect(facts.map((f) => `${f.name}: ${f.where}`)).toEqual([
      'Aviației: Sector 1, metro M2', 'Obor: Sector 2, metro M1', 'Titan: Sector 3, metro M1', 'Berceni: Sector 4, metro M2',
      'Rahova: Sector 5, trams, no metro', 'Drumul Taberei: Sector 6, metro M5',
    ]);
    // From the data: change it there and the words follow.
    const { numbers, world } = ctx;
    facts.forEach((f) => {
      expect(f.price).toBe(`€${(Math.round(numbers[`price.${f.id}`].mid / 1000) * 1000).toLocaleString('en-GB')}`);
      expect(parseInt(f.trip)).toBe(Math.round(world.commuteMinutes[0] + numbers[`commute.${f.id}`].mid));
    });
    const dearer = placeFacts({ ...ctx, numbers: { ...numbers, 'rent.rahova': { ...numbers['rent.rahova'], mid: 200 } } });
    expect(dearer[4].rent).not.toBe(facts[4].rent);
  });

  it('are never called good, bad, cheap or posh, and only Aviației has a word about its flats', () => {
    const facts = placeFacts(ctx);
    expect(JSON.stringify(facts)).not.toMatch(/good|bad|cheap|posh|expensive|quiet|safe|popular/i);
    expect(facts.filter((f) => f.note).map((f) => f.id)).toEqual(['aviatiei']);
  });

  it('say a longer, a shorter and an equal trip against the city', () => {
    const at = (mid: number) => placeFacts({ ...ctx, numbers: { ...ctx.numbers, 'commute.obor': { ...ctx.numbers['commute.obor'], mid } } })[1].trip;
    expect([at(-5), at(0), at(4)]).toEqual(['32 minutes, 5 less than the city average', '37 minutes, the city average', '41 minutes, 4 more than the city average']);
  });

  it('have ranges for a rent around the usual one there', () => {
    expect(homePayRanges(ctx, 'titan').map((r) => r.label)).toEqual(['Under €250', '€250 to €400', '€400 to €550', '€550 to €750', '€750 to €1,000', 'Over €1,000']);
    expect(homePayRanges(ctx, 'titan').map((r) => r.value)).toEqual([200, 325, 475, 650, 875, 1250]);
    for (const p of PLACE_IDS) {
      const [ranges, usual] = [homePayRanges(ctx, p), (ctx.world.rent[0] * ctx.numbers[`rent.${p}`].mid) / 100];
      const values = ranges.map((r) => r.value);
      expect([...values].sort((a, b) => a - b)).toEqual(values);
      expect(values[1]).toBeLessThan(usual);
      expect(values[3]).toBeGreaterThan(usual);
      // Today's usual loan payment is not at either end.
      const loan = loanToday({ ctx, n: (id: 'loan.rate') => ctx.numbers[id].mid } as never, ctx.numbers[`price.${p}`].mid, 40).payment;
      expect(loan, p).toBeGreaterThan(Number(ranges[0].label.replace(/\D/g, '')));
      expect(loan, p).toBeLessThan(Number(ranges[5].label.replace(/\D/g, '')));
    }
  });

  it('a change of neighbourhood keeps the home, and an amount only when its range is there too', () => {
    const ranges = (p: PlaceId) => homePayRanges(ctx, p);
    const rent: Draft = { ...done, homePay: 475 };
    expect(withPlace(rent, 'titan', ranges)).toEqual(rent);
    const moved = withPlace(rent, 'aviatiei', ranges);
    expect(moved.place).toBe('aviatiei');
    expect('home' in moved || 'homePay' in moved).toBe(false);
    expect(asked(moved).map((q) => q.id)).toContain('home');
    expect(withPlace({ ...done, home: 'parents' }, 'obor', ranges)).toMatchObject({ place: 'obor', home: 'parents' });
    expect(withPlace(done, 'obor', ranges)).toMatchObject({ place: 'obor', home: 'rent' });
    const same = () => ranges('titan');
    expect(withPlace(rent, 'obor', same)).toMatchObject({ place: 'obor', home: 'rent', homePay: 475 });
  });
});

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
    expect('parents' in c).toBe(false);
    expect('lastWork' in c).toBe(false);
  });

  it('keeps the partner’s age when given, and asks again for a partner who came in later', () => {
    const two = { ...done, partner: true, partnerPay: 1000 };
    expect(toCharacter({ ...two, partnerAge: 38 })).toMatchObject({ partnerAge: 38 });
    expect('partnerAge' in toCharacter({ ...two, partnerAgeUnknown: true })!).toBe(false);
    expect('partnerAge' in toCharacter({ ...done, partnerAge: 38 })!).toBe(false);
    expect(toCharacter({ ...two, partnerAge: 17 })).toBeNull();
    const came = withHousehold(done, 'partner');
    expect(answered(came, 'partnerAge')).toBe(false);
    expect(answered({ ...came, partnerAgeUnknown: true }, 'partnerAge')).toBe(true);
    expect('partnerAge' in withHousehold({ ...two, partnerAge: 38 }, 'alone')).toBe(false);
  });

  it('keeps each parent as said, with an age that fits the reader’s own', () => {
    expect(toCharacter({ ...done, parents: { mother: 66, father: 'unknown' } })).toMatchObject({ parents: { mother: 66, father: 'unknown' } });
    expect(toCharacter({ ...done, parents: {} })).toMatchObject({ parents: {} });
    expect(toCharacter({ ...done, parents: { mother: 53 } })).toBeNull();
    expect(toCharacter({ ...done, parents: { mother: 106 } })).toBeNull();
    expect(toCharacter({ ...done, home: 'parents', parents: { father: 'unknown' } })).not.toBeNull();
  });

  it('gives nothing while an answer is missing or no longer fits', () => {
    expect(toCharacter({ ...done, matters: [] })).toBeNull();
    expect(toCharacter({ ...done, work: 'looking' })).toBeNull();
    expect(toCharacter({ ...done, work: 'student' })).toBeNull();
    expect(toCharacter({ ...done, age: 20, children: [7] })).toBeNull();
    expect(toCharacter({ ...done, home: 'parents', parents: {} })).toBeNull();
    expect(toCharacter({ ...done, home: undefined })).toBeNull();
    expect(toCharacter({ ...done, place: undefined })).toBeNull();
  });
});

function check(c: Character) {
  expect(PLACE_IDS).toContain(c.place);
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
  expect(c.parents).toBeDefined();
  expect(Object.values(c.parents!).every((p) => p === 'unknown')).toBe(true);
  expect(typeof c.ill).toBe('boolean');
  if (c.home === 'rent' || c.home === 'loan') {
    const ranges = homePayRanges(ctx, c.place).map((r) => r.value);
    expect(ranges).toContain(c.homePay);
    // never more than comes into the home, apart from the smallest range
    expect(c.homePay!).toBeLessThanOrEqual(Math.max(ranges[0], c.pay + c.partnerPay));
  } else expect('homePay' in c).toBe(false);
  if (c.age >= 80) expect(c.parents).toEqual({});
  if (c.home === 'parents') {
    expect(c.age).toBeLessThanOrEqual(34);
    expect(c.partner).toBe(false);
    expect(c.children).toEqual([]);
    expect(Object.keys(c.parents!).length).toBeGreaterThan(0);
  }
  expect(c.matters.length).toBeGreaterThanOrEqual(1);
  expect(c.matters.length).toBeLessThanOrEqual(5);
  expect(new Set(c.matters).size).toBe(c.matters.length);
  for (const m of c.matters) expect(MATTERS).toContain(m);
  // Every question about them has an answer; tenure and years together are possible at their age.
  for (const { id } of asked(c)) if (isOptional(id)) expect(answered({ ...c, matters: undefined }, id), id).toBe(true);
  // the same rules as for a person who answers the questions
  expect(toCharacter(c)).toEqual(c);
}

describe('randomCharacter', () => {
  it('makes 500 people who satisfy the rules, and different ones', () => {
    const random = seeded(7);
    const people = Array.from({ length: 500 }, () => randomCharacter(ctx, random));
    people.forEach(check);
    expect(new Set(people.map((p) => p.work)).size).toBe(WORKS.length);
    expect(people.some((p) => p.partner && p.children.length > 0)).toBe(true);
    expect(people.some((p) => p.home === 'parents')).toBe(true);
    expect(people.some((p) => p.pay === 0)).toBe(true);
  });

  it('gives each neighbourhood the chance its sector has in the census', () => {
    const random = seeded(3);
    const people = Array.from({ length: 6000 }, () => randomCharacter(ctx, random));
    for (const p of PLACE_IDS) {
      const there = people.filter((c) => c.place === p);
      const all = PLACE_IDS.reduce((sum, q) => sum + SECTOR_PEOPLE[q], 0);
      expect(Math.abs(there.length / people.length - SECTOR_PEOPLE[p] / all)).toBeLessThan(0.02);
    }
  });

  it('draws illness by age', () => {
    const random = seeded(11);
    const people = Array.from({ length: 4000 }, () => randomCharacter(ctx, random));
    const share = (from: number, to: number) => {
      const group = people.filter((p) => p.age >= from && p.age <= to);
      return group.filter((p) => p.ill).length / group.length;
    };
    // As the model has it for Romania's cities today: about 1% at 18, 2.5% at 34, 67% at 75 and 85% at 90.
    expect(share(18, 34)).toBeGreaterThan(0.005);
    expect(share(18, 34)).toBeLessThan(0.04);
    expect(share(75, 90)).toBeGreaterThan(0.71);
    expect(share(75, 90)).toBeLessThan(0.83);
  });

  it('holds at both ends of the random numbers', () => {
    check(randomCharacter(ctx, () => 0));
    check(randomCharacter(ctx, () => 0.999999999));
  });
});
