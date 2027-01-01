/** People made up: schooling, kind of work and pay go together, and everybody taken together still has the published averages. */
import { describe, expect, it } from 'vitest';
import { EDUCATIONS } from '../../../src/life/factors';
import { luck, quantile } from '../../../src/life/luck';
import { WORK_KINDS, type WorkKind } from '../../../src/life/types';
import { JOBS, kindAt, payAtAge, payFor, pensionFor, schoolingAt, schoolingShares } from '../../../src/ui/life/drawWork';
import { PAY_RANGES, payRange } from '../../../src/ui/life/questions';
import { randomCharacter } from '../../../src/ui/life/randomCharacter';
import { realContext } from './realNumbers';

const ctx = realContext();
const { numbers } = ctx;
const AGES = [25, 45, 60];
const STEPS = 400;
const places = Array.from({ length: STEPS }, (_, k) => (k + 0.5) / STEPS);
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length;
/** How many of all people with work at this age have this schooling and do this work, 0 to 1. */
const shareOf = (age: number, e: number, kind: WorkKind) =>
  schoolingShares(numbers, age, true)[e] * mean(places.map((u) => +(kindAt(numbers, { age, education: EDUCATIONS[e] }, u) === kind)));
const payOf = (kind: WorkKind, age: number, e: number) => mean(places.map((u) => payFor(numbers, kind, { age, gender: 'other', education: EDUCATIONS[e] }, u)));

describe('schooling, work and pay of someone made up', () => {
  it('keep the kinds of work of the city at every age, over all schooling together', () => {
    for (const age of AGES) for (const kind of WORK_KINDS) {
      const all = EDUCATIONS.reduce((sum, _, e) => sum + shareOf(age, e, kind), 0);
      expect(Math.abs(all - JOBS[kind] / 100), `${kind} at ${age}`).toBeLessThan(0.005);
    }
  });

  it('keep the published pay of each kind of work at every age, over all schooling together', () => {
    for (const age of AGES) for (const kind of WORK_KINDS) {
      const shares = EDUCATIONS.map((_, e) => shareOf(age, e, kind));
      const all = shares.reduce((sum, s, e) => sum + s * payOf(kind, age, e), 0) / shares.reduce((a, b) => a + b, 0);
      const published = mean(places.map((u) => Math.max(numbers['pay.minimum'].mid, quantile(numbers[`pay.${kind}`], u) * payAtAge(numbers, age))));
      expect(Math.abs(all / published - 1), `${kind} at ${age}: ${all} for ${published}`).toBeLessThan(0.015);
    }
  });

  it('pay more with more schooling in the same kind of work, about as the earnings survey has it', () => {
    for (const kind of WORK_KINDS) {
      const [high, middle, low] = EDUCATIONS.map((_, e) => payOf(kind, 45, e));
      // 2.0 and 0.845 over all activities; from 1.4 to 2.5 and from 0.7 to 1.2 from one to another.
      expect(high / middle, kind).toBeGreaterThan(1.6);
      expect(high / middle, kind).toBeLessThan(2.2);
      expect(low / middle, kind).toBeGreaterThan(0.75);
      expect(low / middle, kind).toBeLessThan(0.95);
    }
  });

  it('lead to work as they do in the country: graduates teach and program, hardly any of them does a trade', () => {
    const graduates = (kind: WorkKind) => shareOf(45, 0, kind) / (JOBS[kind] / 100);
    for (const kind of ['office', 'tech', 'education'] as const) expect(graduates(kind), kind).toBeGreaterThan(0.65);
    expect(graduates('trades')).toBeLessThan(0.05);
    expect(graduates('services')).toBeLessThan(0.45);
  });

  it('give pensions that go with schooling and have the average of the city', () => {
    const shares = schoolingShares(numbers, 70, false);
    const by = EDUCATIONS.map((education) => mean(places.map((u) => pensionFor(numbers, { age: 70, gender: 'other', education }, u))));
    const all = by.reduce((sum, v, e) => sum + v * shares[e], 0);
    const published = mean(places.map((u) => quantile({ ...numbers['pay.office'], low: 390, mid: 640, high: 1050 }, u)));
    expect(Math.abs(all / published - 1)).toBeLessThan(0.01);
    expect(Math.abs(by[0] / by[1] - 1.46)).toBeLessThan(0.1);
    expect(Math.abs(by[2] / by[1] - 0.76)).toBeLessThan(0.05);
  });

  it('give each level of schooling its share, and nobody a share below nothing', () => {
    for (const age of AGES) for (const working of [true, false, undefined]) {
      const shares = schoolingShares(numbers, age, working);
      expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
      for (const s of shares) expect(s).toBeGreaterThanOrEqual(0);
      EDUCATIONS.forEach((level, e) => expect(Math.abs(mean(places.map((u) => +(schoolingAt(shares, u) === level))) - shares[e])).toBeLessThan(0.005));
    }
  });
});

describe('"Surprise me"', () => {
  it('takes its pay from the published pay of the work, and more of it with a degree', () => {
    let n = 0;
    const people = Array.from({ length: 8000 }, () => randomCharacter(ctx, () => luck('pay', `draw${n++}`, 2026)));
    const working = people.filter((p) => (WORK_KINDS as readonly string[]).includes(p.work));
    const pay = (list: typeof people) => mean(list.map((p) => p.pay));
    // INS, August 2026: 7,283 lei net = 1,398 euros.
    expect(Math.abs(pay(working) / 1398 - 1)).toBeLessThan(0.06);
    const of = (education: string) => working.filter((p) => p.start!.education === education);
    expect(pay(of('high'))).toBeGreaterThan(1.4 * pay(of('middle')));
    expect(pay(of('low'))).toBeLessThan(0.95 * pay(of('middle')));
    const partners = (education: string) => mean(people.filter((p) => p.age < 55 && p.partnerPay > 0 && p.start!.partnerEducation === education).map((p) => p.partnerPay));
    expect(partners('high')).toBeGreaterThan(1.4 * partners('middle'));
    expect(partners('low')).toBeLessThan(0.95 * partners('middle'));
  });

  it('stores pay as the answer of the range it falls in', () => {
    expect([0, 1, 499, 500, 799, 800, 1200, 1800, 2800, 4499, 4500, 9000].map(payRange)).toEqual([0, 400, 400, 650, 650, 1000, 1500, 2300, 3650, 3650, 5500, 5500]);
    // Each answer lies in its own range.
    for (const { value } of PAY_RANGES) expect(payRange(value)).toBe(value);
  });
});
