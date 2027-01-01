/** "Surprise me": the new answers come out as often as the shares in the numbers say. */
import { FACTORS, shareId, type Factor, type ShareId } from '../../../src/life/factors';
import type { Character, LifeContext } from '../../../src/life/types';
import { higherOf } from '../../../src/life/engine/state';
import { illNow, illShare } from '../../../src/life/engine/chances';
import { drawLevel, drawStart, illChance } from '../../../src/ui/life/drawStart';
import { randomCharacter } from '../../../src/ui/life/randomCharacter';
import { START_OPTIONS, isJob } from '../../../src/ui/life/questions';
import { realContext } from './realNumbers';

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shares that differ from each other everywhere, so that a wrong group shows. They are for this test only. */
const real = realContext();
const ctx: LifeContext = { ...real, numbers: { ...real.numbers } };
(Object.keys(FACTORS) as Factor[]).forEach((f, i) => {
  const ids = Object.keys(real.numbers).filter((id) => id.startsWith(`share.${f}.`)) as ShareId[];
  ids.forEach((id, k) => {
    const mid = 6 + ((i * 7 + k * 11) % 37);
    ctx.numbers[id] = { ...real.numbers[id], low: mid, mid, high: mid };
  });
});

// People with work differ from everybody of their age only a little, or there would be nobody left without work.
for (const l of ['middle', 'low'] as const) for (const [k, g] of ['.under35', '.35to54', '.55plus'].entries()) {
  const all = ctx.numbers[shareId('education', l, g)].mid;
  const mid = all + (l === 'low' ? -1.5 : 0.5) * (k + 0.5) * 0.5;
  ctx.numbers[shareId('education', l, `${g}.working`)] = { ...ctx.numbers[shareId('education', l, g)], low: mid, mid, high: mid };
}

const N = 20_000;
const person: Omit<Character, 'start' | 'matters'> = { gender: 'woman', age: 40, work: 'office', pay: 1500, partner: true, partnerPay: 1000, children: [8, 3, 12], place: 'titan', home: 'rent', savings: 0 };
const share = (f: Factor, level: string, group = '') => {
  const of = (l: string) => ctx.numbers[shareId(f, l, group)].mid;
  const others = FACTORS[f].levels.slice(1) as readonly string[];
  return (others.includes(level) ? of(level) : 100 - others.reduce((sum, l) => sum + of(l), 0)) / 100;
};

describe('the answers of someone made up', () => {
  const random = seeded(5);
  const lives = Array.from({ length: N }, () => drawStart(ctx, person, random));
  const without = Array.from({ length: N }, () => drawStart(ctx, { ...person, work: 'looking', pay: 0 }, random));
  const near = (list: typeof lives, is: (s: (typeof lives)[number]) => boolean, expected: number, what: string) => {
    const got = list.filter(is).length / list.length;
    // Four standard errors: one run in 16,000 would be further off by chance.
    expect(Math.abs(got - expected), `${what}: ${got} for ${expected}`).toBeLessThan(4 * Math.sqrt((expected * (1 - expected)) / list.length));
  };

  it('have the shares of 20,000: education by age, the rest by age, education or gender', () => {
    for (const edu of FACTORS.education.levels) {
      // She and her partner have work: theirs is the schooling of people with work. Those without make up the rest of everybody: 87.9% of this age have work.
      near(lives, (s) => s.education === edu, share('education', edu, '.35to54.working'), `education ${edu}`);
      near(lives, (s) => s.partnerEducation === edu, share('education', edu, '.35to54.working'), `partner ${edu}`);
      const rest = (share('education', edu, '.35to54') - 0.879 * share('education', edu, '.35to54.working')) / 0.121;
      expect(Math.abs(rest - share('education', edu, '.35to54'))).toBeGreaterThan(0.01);
      near(without, (s) => s.education === edu, rest, `education without work ${edu}`);
      const those = lives.filter((s) => s.education === edu);
      for (const f of ['contract', 'sleep', 'lonely', 'childhood'] as const) {
        for (const l of FACTORS[f].levels) near(those, (s) => s[f] === l, share(f, l, `.${edu}`), `${f} ${l} ${edu}`);
      }
      for (const f of ['sport', 'mood'] as const) for (const l of FACTORS[f].levels) near(those, (s) => s[f] === l, share(f, l, `.35to54.${edu}`), `${f} ${l} ${edu}`);
      for (const l of FACTORS.alcohol.levels) near(those, (s) => s.alcohol === l, share('alcohol', l, `.woman.${edu}`), `alcohol ${l} ${edu}`);
      for (const l of FACTORS.smoking.levels) near(those, (s) => s.smoking === l, share('smoking', l, `.35to54.woman.${edu}`), `smoking ${l} ${edu}`);
      near(those, (s) => s.debts! > 0, share('debts', 'yes', `.${edu}`), `debts ${edu}`);
      near(lives.filter((s) => higherOf(s.education, s.partnerEducation) === edu), (s) => s.school![0] === 'badly', share('school', 'badly', `.${edu}`), `school, higher of the two ${edu}`);
      near(lives.filter((s) => s.partnerEducation === edu), (s) => s.partnerContract === 'self', share('contract', 'self', `.${edu}`), `partner ${edu}`);
    }
    near(lives, (s) => s.married === 'no', share('married', 'no', '.35to54'), 'married');
    near(lives, (s) => s.closeness === 'tense', share('closeness', 'tense') / (1 - share('closeness', 'break')), 'closeness');
  });

  it('partners are alike as often as the number says, and both keep the shares of their age', () => {
    const like = real.numbers['couple.sameSchooling'].mid / 100;
    const made = (random: () => number) => Array.from({ length: 3 * N }, () => randomCharacter(real, random)).filter((p) => p.partner && p.age >= 38 && p.age < 53 && isJob(p.work) && p.partnerPay > 0).map((p) => p.start!);
    const drawn = Array.from({ length: N }, () => drawStart(real, person, random));
    for (const [what, list] of [['drawStart', drawn], ['randomCharacter', made(seeded(11))]] as const) {
      const of = FACTORS.education.levels.map((e) => shareId('education', e, '.35to54.working')).map((id) => (id.includes('.high.') ? 0 : real.numbers[id].mid / 100));
      of[0] = 1 - of[1] - of[2];
      FACTORS.education.levels.forEach((a, j) => FACTORS.education.levels.forEach((b, k) => {
        const expected = of[j] * (like * +(j === k) + (1 - like) * of[k]);
        const got = list.filter((s) => s.education === a && s.partnerEducation === b).length / list.length;
        expect(Math.abs(got - expected), `${what} ${a} ${b}: ${got} for ${expected}`).toBeLessThan(4 * Math.sqrt((expected * (1 - expected)) / list.length));
      }));
    }
  }, 60_000);

  it('have whole years inside the band that was drawn', () => {
    // Together they were both at least 14; the usual partner of this woman is older than she is.
    const bands = { tenure: { under1: [0, 0], '1to4': [1, 4], '5plus': [5, 24] }, together: { under5: [0, 4], '5to14': [5, 14], '15plus': [15, 26] } } as const;
    for (const f of ['tenure', 'together'] as const) {
      for (const [l, [from, to]] of Object.entries(bands[f])) {
        const inside = (years: number | undefined) => years! >= from && years! <= to;
        near(lives, (s) => inside(s[f]), share(f, l, '.35to54'), `${f} ${l}`);
        // Each year of the band comes up.
        expect(new Set(lives.map((s) => s[f]).filter(inside)).size, `${f} ${l}`).toBe(to - from + 1);
      }
    }
    expect(lives.every((s) => Number.isInteger(s.tenure) && s.tenure! <= 24 && Number.isInteger(s.together) && s.together! <= 26)).toBe(true);
  });

  it('tell nothing that does not apply, and never a number of years that cannot be', () => {
    const one = drawStart(ctx, { ...person, work: 'retired', partner: false, partnerPay: 0, children: [4] }, random);
    expect(Object.keys(one).sort()).toEqual(['alcohol', 'childhood', 'debts', 'education', 'help', 'lonely', 'mood', 'sleep', 'smoking', 'sport']);
    expect(lives.every((s) => s.school!.length === 3 && s.school![1] === null && s.school![0] !== null)).toBe(true);
    const owed = START_OPTIONS.debts.map((o) => o.value) as number[];
    expect(lives.every((s) => owed.includes(s.debts!))).toBe(true);
    for (let i = 0; i < 500; i++) {
      const young = drawStart(ctx, { ...person, age: 18 }, random);
      expect(young.tenure! <= 2 && young.together! <= 4).toBe(true);
    }
  });

  it('count another gender as the average of women and men', () => {
    const of = (gender: Character['gender']) => Array.from({ length: N }, () => drawLevel(ctx, 'smoking', { gender, age: 40, education: 'high' }, random)).filter((l) => l === 'daily').length / N;
    const middle = (share('smoking', 'daily', '.35to54.woman.high') + share('smoking', 'daily', '.35to54.man.high')) / 2;
    expect(Math.abs(of('other') - middle)).toBeLessThan(0.015);
  });

  it('go with how ill someone is: more with little schooling, of all together as many as the years of the model give', () => {
    const usual = (age: number, gender: Character['gender']) => illShare({ ctx: real, n: (id) => real.numbers[id].mid }, gender, age);
    const old = { ...person, age: 60, gender: 'man', partnerAge: 62 } as const;
    // Without work asked, schooling has the shares of everybody of the age.
    const people = Array.from({ length: N }, () => {
      const education = drawLevel(real, 'education', { gender: 'man', age: 60 }, random);
      const start = { ...drawStart(real, old, random), education };
      for (const f of ['smoking', 'alcohol', 'sport', 'sleep', 'mood', 'lonely', 'childhood'] as const) Object.assign(start, { [f]: drawLevel(real, f, { gender: 'man', age: 60, education }, random) });
      start.debts = +(drawLevel(real, 'debts', { gender: 'man', age: 60, education }, random) === 'yes');
      return { start, ill: illChance(real, old, start) };
    });
    const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
    expect(Math.abs(mean(people.map((p) => p.ill)) - usual(60, 'man'))).toBeLessThan(0.005);
    const by = (education: string) => mean(people.filter((p) => p.start.education === education).map((p) => p.ill));
    expect(by('low')).toBeGreaterThan(by('high') + 0.05);
    // A partner's by theirs alone.
    const partners = (education: string) => people.filter((p) => p.start.partnerEducation === education);
    const sick = (education: string) => mean(partners(education).map((p) => +p.start.partnerIll!));
    for (const education of ['high', 'middle', 'low'] as const) {
      const expected = illNow({ ctx: real, n: (id) => real.numbers[id].mid }, { age: 62, education });
      expect(Math.abs(sick(education) - expected), education).toBeLessThan(4 * Math.sqrt((expected * (1 - expected)) / partners(education).length));
    }
  });

  it('stand in the character, with the real numbers too', () => {
    for (let i = 0; i < 200; i++) expect(randomCharacter(real, random).start!.education).toBeDefined();
  });
});
