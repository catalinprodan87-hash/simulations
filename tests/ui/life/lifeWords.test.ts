import type { Hundred, LifeView, Matter } from '../../../src/life/types';
import { liveTo } from '../../../src/life/engine';
import { amongTheHundred, household, inShort, maintenancePaid, monthTable, otherIncome, placeAmong, sinceStart, whoYouAre, withAndWithout } from '../../../src/ui/life/lifeWords';
import { moneyRefs } from '../../../src/ui/life/meterRefs';
import { person, testContext } from '../../life/testNumbers';

const ctx = testContext('fractured');
const view = (over: Parameters<typeof person>[0] = {}, change: Partial<LifeView> = {}): LifeView => ({
  ...liveTo({ character: person(over), seed: 'w' }, ctx, {}, 2026)[0].view, ...change,
});
const money = (left: number): LifeView => {
  const v = view();
  return { ...v, money: { ...v.money, left } };
};

describe('where the money of a month comes from', () => {
  it('names the pay in Romania that own pay is compared with, only for someone abroad', () => {
    const median = { number: 'pay.countryAverage' };
    expect(moneyRefs([view({}, { abroad: true })], person()).refs).toContainEqual(median);
    expect(moneyRefs([view()], person()).refs).not.toContainEqual(median);
  });
});

describe('what is in a month besides pay', () => {
  const with_ = (parts: Partial<LifeView['money']>) => {
    const v = view();
    return { ...v, money: { ...v.money, ...parts } };
  };
  it('names the parts of "other income" that this person has, and no others', () => {
    expect(otherIncome(with_({}))).toBeUndefined();
    expect(otherIncome(with_({ side: 200 }))).toBe('Other income is your side business.');
    expect(otherIncome(with_({ parentsHelp: 90 }))).toBe('Other income is help from your parents.');
    expect(otherIncome(with_({ side: 200, maintenanceIn: 100, letting: 300 }))).toBe(
      'Other income is your side business, maintenance for your children and rent from your flat in Bucharest.',
    );
  });
  it('says when basic costs include maintenance that is paid', () => {
    expect(maintenancePaid(with_({}))).toBeUndefined();
    expect(maintenancePaid(with_({ maintenanceOut: 152 }))).toBe('Basic costs include about €150 of maintenance you pay for children who live elsewhere.');
  });
});

describe('who you are', () => {
  it('says age, work, home and household in one sentence', () => {
    expect(whoYouAre(view())).toBe('You are 35, work in an office, and rent a flat in Titan, where you live on your own.');
    expect(whoYouAre(view({ partner: true, partnerPay: 900, children: [3, 5], home: 'loan' }))).toBe(
      'You are 35, work in an office, and live in Titan with your partner and two children, in a flat you are paying off.',
    );
    expect(whoYouAre(view({ age: 20, work: 'student', lastWork: 'care', home: 'parents' }))).toBe('You are 20, studying, and live with your parents in Titan.');
  });

  it('counts one child as a child', () => expect(household(view({ children: [4] }))).toBe('with a child'));
});

describe('since 2026', () => {
  it('says the direction in words, and no change as no change', () => {
    expect(sinceStart('money', money(400), money(300))).toBe('€100 more than in 2026');
    expect(sinceStart('money', money(200), money(300))).toBe('€100 less than in 2026');
    expect(sinceStart('money', money(302), money(300))).toBe('As in 2026');
  });
});

describe('with and without your changes', () => {
  const said = (a: number, b: number) => withAndWithout('money', money(a), money(b), 40);
  it('says better, worse, about the same and the same', () => {
    expect(said(500, 300)).toBe('With your changes: €200 more left each month.');
    expect(said(300, 500)).toBe('With your changes: €200 less left each month.');
    expect(said(300, 320)).toBe('What is left each month is about the same with and without your changes.');
    expect(said(300, 300)).toBe('What is left each month is the same with and without your changes.');
  });

  it('health is yes or no', () => {
    const [ill, well] = [true, false].map((v) => view({}, { health: { ill: v } as LifeView['health'] }));
    expect(withAndWithout('health', ill, well, 1)).toBe('With your changes you are ill; without them you are not.');
    expect(withAndWithout('health', well, ill, 1)).toBe('With your changes you are not ill; without them you are.');
  });
});

describe('among the 100', () => {
  const hundred = (matter: Matter, scores: number[], died = 0, ill = 0) =>
    ({ died, scores: { [matter]: scores }, counts: { ill } }) as unknown as Hundred;

  it('counts a difference smaller than a little as a tie', () => {
    expect(placeAmong(100, [50, 60, 61, 100, 139, 140, 200], 40)).toEqual({ below: 2, same: 3, above: 2, of: 7 });
    expect(placeAmong(5, [5, 5, 4], 0)).toEqual({ below: 1, same: 2, above: 0, of: 3 });
  });

  it('names all three groups, of those still living', () => {
    const little = ctx.numbers['little.money'].mid;
    expect(amongTheHundred('money', money(300), hundred('money', [100, 300, 300 + little / 2, 900], 96), ctx).text).toBe(
      '1 of 4 has less left each month than you, 2 about the same, and 1 has more.',
    );
    expect(amongTheHundred('money', money(300), hundred('money', [300, 300], 98), ctx).text).toBe(
      'None of 2 have less left each month than you, 2 about the same, and none have more.',
    );
  });

  it('health reads as a count, and work leaves out who has none to compare', () => {
    expect(amongTheHundred('health', view(), hundred('health', [], 6, 31), ctx).text).toBe('31 of 94 have a long-lasting illness.');
    const retired = view({ age: 70, work: 'retired', pay: 500 });
    expect(amongTheHundred('work', retired, hundred('work', []), ctx)).toEqual({ text: 'This applies to none of the 100 in 2040.' });
    expect(amongTheHundred('work', retired, hundred('work', [90]), ctx).place).toBeUndefined();
  });
});

it('the money of a month adds up after rounding, in every year of many lives', () => {
  const people = [person(), person({ home: 'loan', partner: true, partnerPay: 800, children: [2] }), person({ home: 'parents', age: 22 }), person({ pay: 400, home: 'own' })];
  for (const character of people) {
    for (let k = 0; k < 10; k++) {
      for (const r of liveTo({ character, seed: `m${k}` }, ctx, { 2028: 'side', 2030: 'abroad' }, 2040)) {
        const m = monthTable(r.view);
        expect(m.income).toBe(m.own + m.partner + m.other);
        expect(m.income - m.home - m.energy - m.living).toBe(m.left);
        expect(m.living).toBeGreaterThanOrEqual(0);
        expect(Math.abs(m.left - r.view.money.left)).toBeLessThanOrEqual(2.5);
      }
    }
  }
});

it('has a short form of every matter', () => {
  expect(inShort('home', view({ home: 'own' }))).toBe('Owned');
  expect(inShort('money', money(-60))).toBe('€60 short');
  expect(inShort('money', money(-0.3))).toBe('€0 left');
});
