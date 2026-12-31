import type { Character, Choices, Hundred, LifeView, Matter } from '../../../src/life/types';
import { liveTo } from '../../../src/life/engine';
import { FIRST_YEAR } from '../../../src/data/schema';
import { ACTION_IDS, PLACE_IDS, PLACE_NAMES, type ActionId } from '../../../src/life/numbers';
import { livesIn } from '../../../src/ui/life/places';
import { amongTheHundred, homeWithout, household, inShort, inTheHome, monthTable, otherIncome, pensionsFromAbroad, placeAmong, resultWords, sinceStart, whereItGoes, whoYouAre, withAndWithout } from '../../../src/ui/life/lifeWords';
import { moneyRefs } from '../../../src/ui/life/meterRefs';
import { describe as describeMatter } from '../../../src/life/meters';
import { CALM, flatContext, person, testContext } from '../../life/testNumbers';

const ctx = testContext('fractured');
const view = (over: Parameters<typeof person>[0] = {}, change: Partial<LifeView> = {}): LifeView => ({
  ...liveTo({ character: person(over), seed: 'w' }, ctx, {}, 2026)[0].view, ...change,
});
const money = (left: number): LifeView => {
  const v = view();
  return { ...v, money: { ...v.money, left } };
};

describe('what became of a change', () => {
  it('"It worked" is said of what can fail, "Done" of what cannot', () => {
    const [failed, worked] = [new Set<ActionId>(), new Set<ActionId>()];
    const lives = [
      person({ place: 'obor', savings: 60_000, partner: true, partnerPay: 900, parents: { mother: 88, father: 90 } }), person({ home: 'own', savings: 60_000, partner: true, partnerPay: 900, parents: { mother: 88 } }),
      person({ age: 22, home: 'parents', pay: 2500, savings: 20_000 }),
    ];
    for (const character of lives) {
      for (const id of ACTION_IDS) {
        for (let k = 0; k < 40; k++) {
          const choices: Choices = id === 'back' ? { 2026: 'abroad', 2028: 'back' } : { 2028: id };
          const a = liveTo({ character, seed: `r${k}` }, ctx, choices, 2029)[3].action!;
          if (a.result === 'failed') failed.add(id);
          if (a.result === 'worked') worked.add(id);
        }
      }
    }
    expect(ACTION_IDS.filter((id) => !worked.has(id))).toEqual([]);
    // Paying for help begins or does not, by the bill and not by a chance: where it begins it is done.
    for (const id of worked) expect(resultWords({ id, result: 'worked' }), id).toBe(failed.has(id) && id !== 'payCare' ? 'It worked' : 'Done');
    expect(resultWords({ id: 'raise', result: 'failed' })).toBe('It did not work');
    expect(resultWords({ id: 'check', result: 'notPossible' })).toBe('Not possible');
  });
});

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
      'Other income is your side business, maintenance for your children and rent from your flat in Titan.',
    );
  });
  it('takes children, studies, paid help and maintenance out of the rest of basic costs, once each', () => {
    const plain = monthTable(with_({}));
    expect(plain.inside).toEqual({ children: 0, study: 0, help: 0, maintenance: 0 });
    expect(plain.rest).toBe(plain.living);
    const m = monthTable(with_({ childrenCost: -52, studyCost: 101, helpPaid: 449, maintenanceOut: 152 }));
    expect(m.inside).toEqual({ children: -50, study: 100, help: 450, maintenance: 150 });
    expect(m.rest).toBe(m.living - (-50 + 100 + 450 + 150));
    expect(m.living).toBe(plain.living);
  });
});

describe('what becomes of the money left', () => {
  const goes = (left: number, saves: LifeView['money']['saves']) => {
    const v = view();
    return whereItGoes({ ...v, money: { ...v.money, left, saves } });
  };
  const own = (share: number, back = 0) => ({ share, known: true, back });
  it('says what is saved and what counts as spent, and the two add up', () => {
    expect(goes(510, own(6))).toBe('Of this, about €30 is saved and €480 counts as spent on other things.');
    expect(goes(1500, own(20))).toBe('Of this, about €300 is saved and €1,200 counts as spent on other things.');
    expect(goes(510, own(0))).toBe('Of this, nothing is saved and all of it counts as spent on other things.');
    expect(goes(30, own(6))).toBe('Of this, less than €5 is saved and the rest counts as spent on other things.');
    expect(goes(500, own(100))).toBe('Of this, about €500 is saved.');
  });
  it('a debt is paid back first', () => {
    expect(goes(510, own(10, 200))).toBe('Of this, about €200 pays back what you owe, about €30 is saved and €280 counts as spent on other things.');
    expect(goes(510, own(10, 510))).toBe('Of this, about €510 pays back what you owe.');
    expect(goes(510, own(0, 200))).toBe('Of this, about €200 pays back what you owe, nothing is saved and €310 counts as spent on other things.');
  });
  it('is the usual share until a year has shown the own one, and nothing when nothing is left', () => {
    expect(goes(510, { share: 6, known: false, back: 0 })).toBe(
      'Of this, about €30 is saved and €480 counts as spent on other things. This uses the share in the middle, 6%; your own shows after the first year.',
    );
    expect(goes(0, own(6))).toBeUndefined();
    expect(goes(-200, own(6))).toBeUndefined();
  });
  it('is what the savings of the next year grow by', () => {
    const flat = flatContext({ ...CALM, 'savings.realReturn': 0 });
    flat.numbers['cost.savedShare'] = { ...flat.numbers['cost.savedShare'], low: 0, mid: 6, high: 22 };
    const shares = new Set<number>();
    for (const seed of ['a', 'b', 'c', 'd']) {
      const years = liveTo({ character: person({ pay: 2500, savings: 1000 }), seed }, flat, {}, 2030);
      expect(years[0].view.money.saves.known).toBe(false);
      years.slice(1).forEach(({ view: v }, k) => {
        const { left, savings, saves } = v.money;
        expect(saves.known).toBe(true);
        shares.add(saves.share);
        expect(savings - years[k].view.money.savings).toBeCloseTo((12 * left * saves.share) / 100, 0);
      });
    }
    // Each life has its own.
    expect(shares.size).toBe(4);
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

  it('the difference in free hours is the one between the two numbers shown, with halves below ten', () => {
    const free = (h: number) => ({ ...money(0), free: h });
    expect(sinceStart('time', free(8.5), free(12.2))).toBe('3.5 hours fewer than in 2026');
    expect(sinceStart('time', free(13), free(12.2))).toBe('1 hour more than in 2026');
    expect(sinceStart('time', free(12.4), free(12.2))).toBe('As in 2026');
  });

  it('the difference in money is the one between the two amounts shown', () => {
    expect([describeMatter('money', money(2341)).main, describeMatter('money', money(1322)).main]).toEqual(['About €2,300 left each month', 'About €1,320 left each month']);
    expect(sinceStart('money', money(2341), money(1322))).toBe('€980 more than in 2026');
    expect(sinceStart('money', money(-503), money(548))).toBe('€1,050 less than in 2026');
  });
});

describe('where you live', () => {
  const calm = testContext('managed', CALM);
  const live = (over: Partial<Character>, choices: Choices, until = 2032) =>
    liveTo({ character: person({ savings: 90_000, matters: ['home'], ...over }), seed: 'p' }, calm, choices, until).map((r) => r.view);
  const at = (views: LifeView[], y: number) => views[y - FIRST_YEAR];
  /** The neighbourhoods named in a sentence. */
  const named = (text: string) => PLACE_IDS.filter((p) => text.includes(PLACE_NAMES[p]));

  it('is the neighbourhood of each year, also after moving away and back', () => {
    const v = live({ homePay: 400 }, { 2026: 'move-obor', 2030: 'move-titan' });
    expect(whoYouAre(at(v, 2026))).toContain('rent a flat in Titan');
    expect(whoYouAre(at(v, 2028))).toContain('rent a flat in Obor');
    expect(whoYouAre(at(v, 2031))).toContain('rent a flat in Titan');
    expect(sinceStart('home', at(v, 2028), v[0])).toBe('In 2026 in Titan');
    expect(sinceStart('home', at(v, 2031), v[0])).toBe('As in 2026');
  });

  it('is western Europe abroad, with the flat they own named by its neighbourhood', () => {
    const owner = at(live({ home: 'own', place: 'obor' }, { 2026: 'abroad' }), 2028);
    expect(owner.abroad).toBe(true);
    expect(livesIn(owner)).toBe('western Europe');
    expect(whoYouAre(owner)).toContain('live in western Europe on your own, with a flat of your own in Obor');
    expect(otherIncome(owner)).toBe('Other income is rent from your flat in Obor.');
    const v = live({ place: 'obor' }, { 2026: 'abroad' });
    expect(named(whoYouAre(at(v, 2028)))).toEqual([]);
    expect(sinceStart('home', at(v, 2028), v[0])).toBe('In 2026 in Obor');
  });

  it('follows a flat bought after a move', () => {
    const v = live({ pay: 3000, savings: 200_000 }, { 2026: 'move-berceni', 2028: 'buy' });
    const last = at(v, 2030);
    expect(['own', 'loan']).toContain(last.home.tenure);
    expect(named(whoYouAre(last))).toEqual(['berceni']);
    expect(sinceStart('home', last, v[0])).toBe('In 2026 you rented in Titan');
  });

  it('follows a flat sold after a separation, in the neighbourhood moved to', () => {
    const split = testContext('managed', { ...CALM, 'separation.under40': 100, 'separation.over40': 100 });
    const v = liveTo({ character: person({ partner: true, partnerPay: 1500, home: 'own', savings: 3000 }), seed: 'p' }, split, { 2026: 'move-rahova' }, 2029).map((r) => r.view);
    expect(v[1].household.partner).toBe(false);
    for (const x of v.slice(1)) expect(named(whoYouAre(x))).toEqual([x.home.place]);
    expect(PLACE_IDS).toContain(v[3].home.place);
  });

  it('says where the life without your changes went on, only when that is elsewhere', () => {
    const [mine, without] = [live({}, { 2026: 'move-obor' }), live({}, {})].map((v) => at(v, 2030));
    expect(homeWithout(mine, without)).toBe('Without your changes you would live in Titan.');
    expect(homeWithout(without, without)).toBeUndefined();
    expect(homeWithout(without, at(live({}, { 2026: 'abroad' }), 2030))).toBe('Without your changes you would live in western Europe.');
  });
});

it('says which part of a pension comes from abroad, for both partners', () => {
  const v = view({ age: 70, work: 'retired', partner: true });
  expect(pensionsFromAbroad(v)).toEqual([]);
  const both = { ...v, work: { ...v.work, pensionThere: 210 }, household: { ...v.household, partnerPensionThere: 90 } };
  expect(pensionsFromAbroad(both)).toEqual([
    'About €210 a month of your pension comes from work abroad. That part is paid from retirement age on and stays the same in 2026 euros.',
    'About €90 a month of your partner’s pension comes from work abroad. That part is paid from retirement age on and stays the same in 2026 euros.',
  ]);
});

describe('with and without your changes', () => {
  const said = (a: number, b: number) => withAndWithout('money', money(a), money(b), 40);
  it('says better, worse, about the same and the same', () => {
    expect(said(500, 300)).toBe('With your changes: €200 more left each month.');
    expect(said(300, 500)).toBe('With your changes: €200 less left each month.');
    expect(said(300, 320)).toBe('What is left each month is about the same with and without your changes.');
    expect(said(300, 300)).toBe('What is left each month is the same with and without your changes.');
    // Both are shown as €2,100: nobody reads "€0 less".
    expect(said(2055, 2145)).toBe('What is left each month is about the same with and without your changes.');
    expect(said(2040, 2150)).toBe('With your changes: €200 less left each month.');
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
  const people = [person(), person({ partner: true, partnerPay: 900, children: [17, 4], age: 45, parents: { mother: 90 } }), person({ home: 'loan', partner: true, partnerPay: 800, children: [2] }), person({ home: 'parents', age: 22 }), person({ pay: 400, home: 'own' })];
  for (const character of people) {
    for (let k = 0; k < 10; k++) {
      for (const r of liveTo({ character, seed: `m${k}` }, ctx, { 2028: 'side', 2030: 'abroad' }, 2040)) {
        const m = monthTable(r.view);
        expect(m.income).toBe(m.own + m.partner + m.other);
        expect(m.income - m.home - m.energy - m.living).toBe(m.left);
        expect(m.living).toBeGreaterThanOrEqual(0);
        expect(m.rest + m.inside.children + m.inside.study + m.inside.help + m.inside.maintenance).toBe(m.living);
        expect(m.rest).toBeGreaterThanOrEqual(0);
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

describe('what of a home is theirs', () => {
  const home = (worth?: number, owed?: number) => {
    const v = view();
    return inTheHome({ ...v, home: { ...v.home, worth, owed } });
  };
  it('is its worth, less what is owed on it, also when that is more', () => {
    expect(home()).toBe('No home of your own');
    expect(home(120_000)).toBe('€120,000 in your home');
    expect(home(120_000, 50_000)).toBe('€70,000 in your home, after the loan');
    expect(home(90_000, 98_000)).toBe('Your home is worth €8,000 less than its loan');
  });
});
