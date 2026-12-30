import { hundred, liveTo } from '../../../src/life/engine';
import type { FutureId } from '../../../src/data/schema';
import type { Character, LifeContext, Ref } from '../../../src/life/types';
import { futuresRefs, homeRefs, hundredRefs } from '../../../src/ui/life/endRefs';
import { person, testContext } from '../../life/testNumbers';

const ctx = testContext('managed');
const ids = (refs: Ref[]) => refs.map((r) => ('number' in r ? r.number : r.indicator));
const refsOf = (c: Character) => ids(hundredRefs(c, ctx.numbers).refs);

/** The numbers of people that the 100 lives of this person really use, and their results without each one. */
function movedBy(c: Character, id: keyof LifeContext['numbers']): boolean {
  const n = ctx.numbers[id];
  const other = { ...ctx, numbers: { ...ctx.numbers, [id]: { ...n, low: 0, mid: 0, high: 0 } } };
  const counted = (x: LifeContext) => {
    const { died, counts } = hundred(c, x);
    return JSON.stringify([died, counts]);
  };
  return counted(other) !== counted(ctx);
}

describe('the counts of the 100 lives', () => {
  it('names the numbers of the ages this person passes through, and no others', () => {
    const at35 = refsOf(person({ age: 35 }));
    expect(at35).toEqual(expect.arrayContaining(['separation.under40', 'separation.over40', 'ordinary.birth35to39', 'ordinary.birth40to44', 'illness.30to44', 'illness.45to59', 'death.woman30to44', 'death.man45to59']));
    for (const id of ['jobLoss.under30', 'jobLoss.over50', 'ordinary.birthUnder30', 'illness.60plus', 'student.finishAge', 'retire.ageMan']) expect(at35).not.toContain(id);
  });

  it('names how much more often the ill die to whoever said if they are ill, and only to them', () => {
    const at55 = (ill?: boolean) => person({ age: 55, ill });
    for (const ill of [true, false]) {
      expect(refsOf(at55(ill))).toEqual(expect.arrayContaining(['death.illUnder65', 'death.ill65plus', 'illness.under30']));
      expect(movedBy(at55(ill), 'death.illUnder65')).toBe(true);
    }
    expect(refsOf(at55()).filter((id) => id.startsWith('death.ill'))).toEqual([]);
  });

  it('leaves out work for someone retired, births from 45, and falling ill for someone who is ill', () => {
    const old = refsOf(person({ age: 70, work: 'retired', ill: true }));
    expect(old.filter((id) => /^(job|exposure|ordinary\.birth|illness\.airPass)/.test(id))).toEqual([]);
    expect(old).not.toContain('unemployment');
    expect(hundredRefs(person({ ill: true }), ctx.numbers).lines).toContain('You told us that you have a long-lasting illness. In this model it stays, so every one of the 100 has one.');
  });

  it('leaves out buying for someone who keeps the home they own', () => {
    expect(refsOf(person({ home: 'own', partner: false }))).not.toContain('ordinary.buy');
    expect(refsOf(person({ home: 'own', partner: true, partnerPay: 800 }))).toEqual(expect.arrayContaining(['ordinary.buy', 'home.sellFees']));
  });

  it('names moving out alone only for someone who lives with their parents', () => {
    const c = person({ age: 25, home: 'parents', pay: 1500, savings: 0 });
    expect(refsOf(c)).toContain('ordinary.leaveParents');
    expect(movedBy(c, 'ordinary.leaveParents')).toBe(true);
    for (const home of ['rent', 'own', 'loan'] as const) expect(refsOf(person({ home }))).not.toContain('ordinary.leaveParents');
  });

  it('every number it names for a change in the counts is one the model uses for them', () => {
    const alone = person({ age: 35 });
    // A partner met from 35 on is as old as is usual, so few of those couples are under 40 on average.
    const couple = person({ age: 33, partner: true, partnerPay: 900, partnerAge: 36 });
    const child = person({ age: 45, parents: { mother: 84, father: 85 } });
    for (const [c, id] of [
      [alone, 'jobLoss.base'], [alone, 'ordinary.partnerUnder40'], [alone, 'ordinary.birth35to39'], [alone, 'illness.45to59'], [alone, 'ordinary.abroadUnder40'],
      [couple, 'separation.under40'], [couple, 'separation.over40'], [{ ...couple, partnerAge: undefined }, 'partner.olderMan'],
    ] as const) {
      expect(refsOf(c)).toContain(id);
      expect(movedBy(c, id), id).toBe(true);
    }
    // Care ends the job of few people: too few to show in the counts of 100 lives.
    expect(refsOf(child)).toEqual(expect.arrayContaining(['help.given', 'act.care.stopsWork', 'help.now75to84', 'help.now85plus']));
    expect(refsOf(alone).filter((id) => /^(help|act\.care)/.test(id))).toEqual([]);
  });

  it('only names numbers that exist', () => {
    for (const c of [person(), person({ age: 20, work: 'student', home: 'parents' }), person({ age: 60, work: 'looking' }), person({ age: 90, work: 'retired' })]) {
      for (const r of hundredRefs(c, ctx.numbers).refs) if ('number' in r) expect(ctx.numbers[r.number], r.number).toBeDefined();
    }
  });
});

describe('the table of the three futures', () => {
  const futures: { id: FutureId; title: string }[] = [{ id: 'managed', title: 'Managed' }, { id: 'fractured', title: 'Fractured' }];
  const there = (c: Character) => futures.map(({ id, title }) => ({ title, records: liveTo({ character: c, seed: 'r' }, testContext(id), {}, 2040) }));

  it('has the numbers behind each thing in the table', () => {
    const c = person({ matters: ['safety', 'health'] });
    const refs = ids(futuresRefs(there(c), c, false).refs);
    expect(refs).toEqual(expect.arrayContaining(['safety.start', 'conflictIntensity', 'illness.women', 'airQualityPm25']));
    expect(refs).not.toContain('cost.adult');
  });

  it('says an own answer once when it holds in each future, and names the future when it does not', () => {
    const c = person({ matters: ['money'], homePay: 450 });
    const lives = there(c);
    for (const l of lives) for (const r of l.records) Object.assign(r.view, { abroad: false, home: { ...r.view.home, tenure: 'rent', spot: 'start' } });
    const own = /^Your rent is your own answer/;
    expect(futuresRefs(lives, c, false).lines.filter((l) => own.test(l))).toHaveLength(1);
    lives[1].records[14].view.home.tenure = 'loan';
    const { lines } = futuresRefs(lives, c, false);
    expect(lines.filter((l) => own.test(l))).toEqual([]);
    expect(lines).toContainEqual(expect.stringMatching(/^Managed: Your rent is your own answer/));
  });

  it('speaks of choices only when there are any', () => {
    const c = person();
    expect(futuresRefs(there(c), c, true).lines[0]).toMatch(/the same choices/);
    expect(futuresRefs(there(c), c, false).lines[0]).not.toMatch(/choices/);
  });
});

describe('what stands behind "in your home"', () => {
  const years = (over: Partial<Character>, choices = {}) => liveTo({ character: person(over), seed: 'h' }, ctx, choices, 2027).map((r) => r.view);
  it('is the price of every neighbourhood they own in, and the loan only when there is one', () => {
    const [before, after] = years({ home: 'own', place: 'obor', savings: 60_000 }, { 2026: 'move-rahova' });
    expect([before.home.place, after.home.place]).toEqual(['obor', 'rahova']);
    expect(ids(homeRefs([before, after], ctx))).toEqual(['price.obor', 'price.rahova', 'home.priceFollowsRent', 'avgRentEur']);
    const [owes] = years({ home: 'loan', place: 'berceni' });
    expect(ids(homeRefs([owes], ctx))).toEqual(['price.berceni', 'home.priceFollowsRent', 'avgRentEur', 'loan.rate']);
    expect(homeRefs(years({ home: 'rent' }), ctx)).toEqual([]);
  });
});
