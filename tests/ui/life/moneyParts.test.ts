// @vitest-environment node
// The numbers of the Money panel over random lives, with the numbers of the app: all that is shown adds up, and all of it can be traced.
import { readFileSync } from 'node:fs';
import { FUTURE_IDS, type Assumption, type Source } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import { luck } from '../../../src/life/luck';
import { LIFE_NUMBER_IDS, type LifeNumberId } from '../../../src/life/numbers';
import { SAVE_PLANS, type Life, type LifeContext, type Ref, type SavePlan, type YearRecord } from '../../../src/life/types';
import { leftToSave, monthTable, nearest5, shareOut, whereItGoes } from '../../../src/ui/life/lifeWords';
import { childrenRefs, lastYearRefs, monthRefs, planRefs, yearsRefs } from '../../../src/ui/life/meterRefs';
import { childYears, flowTable, laterPlan, monthGroups, planEuros, planEurosWords, ticks, totalWords, yearRows, yearSpans } from '../../../src/ui/life/moneyParts';
import { anyone, choicesOf, contexts } from '../../life/randomLives';
import { person, testContext } from '../../life/testNumbers';

vi.setConfig({ testTimeout: 60_000 });

const LIVES = Number(process.env.LIVES ?? 400);
const OPTIONS: SavePlan[] = ['usual', ...SAVE_PLANS];
const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);

type Lived = { life: Life; ctx: LifeContext; records: YearRecord[] };
/** The same person lives every random life once; the plans change in some years. */
const random: Lived[] = Array.from({ length: LIVES }, (_, k) => {
  const seed = `money${k}`;
  const ctx = contexts[FUTURE_IDS[k % 3]];
  const plans = Object.fromEntries([2026, 2029, 2033].filter((y) => luck(seed, 'plans', y) < 0.6).map((y) => [y, OPTIONS[Math.floor(luck(seed, 'plan', y) * OPTIONS.length)]]));
  const life: Life = { character: anyone(seed), seed, plans };
  return { life, ctx, records: liveTo(life, ctx, choicesOf(life, ctx), 2040) };
});
const years = random.flatMap(({ records, ...l }) => records.map((record, i) => ({ ...l, record, view: record.view, lived: records.slice(0, i + 1), at: `${l.life.seed} ${record.view.year}` })));

describe('rounding', () => {
  it('shares a total out so that each part is a multiple of 5 and as near as can be', () => {
    expect(shareOut(100, [33.3, 33.3, 33.4])).toEqual([30, 35, 35]);
    expect(shareOut(10, [2, 2, 2])).toEqual([5, 5, 0]);
    expect(shareOut(-45, [-52, 5])).toEqual([-50, 5]);
    // Nothing stays nothing, and no cost turns into money that comes in.
    expect(shareOut(15, [12, 0])).toEqual([15, 0]);
    expect(shareOut(0, [2, 1])).toEqual([0, 0]);
    expect(shareOut(5, [2, 2, 6])).toEqual([0, 0, 5]);
    expect(shareOut(0, [])).toEqual([]);
  });
});

describe('the month over random lives', () => {
  it('every amount is a multiple of 5, and the lines add up to the totals', () => {
    let [bills, families, alone] = [0, 0, 0];
    for (const { view, at } of years) {
      const m = monthTable(view);
      const groups = monthGroups(view, {});
      const all = [m.income, m.costs, m.left, ...groups.flatMap((g) => [g.cost, ...g.lines.map((l) => l.cost)])];
      expect(all.every((v) => v % 5 === 0), at).toBe(true);
      expect(sum(groups.map((g) => g.cost)), at).toBe(m.costs);
      expect(m.income - m.costs, at).toBe(m.left);
      for (const g of groups) if (g.lines.length > 0) expect(sum(g.lines.map((l) => l.cost)), `${at} ${g.key}`).toBe(g.cost);
      // Only a grown child can bring money in.
      for (const g of groups) for (const l of g.lines) if (l.cost < 0) expect(l.key, at).toMatch(/^child/);
      if (m.bills) bills++;
      else if (view.home.tenure === 'parents') alone++;
      if (groups.some((g) => g.key === 'family')) families++;
    }
    for (const n of [bills, families, alone]) expect(n).toBeGreaterThan(100);
  });

  it('no amount lies further from the real one than the rounding needs', () => {
    let far = 0;
    for (const { view, at } of years) {
      const { bills, kids } = monthTable(view);
      for (const [id, shown] of Object.entries(bills ?? {})) {
        const off = Math.abs(shown - view.money.bills![id as keyof NonNullable<typeof bills>]);
        far = Math.max(far, off);
        expect(off, `${at} ${id}`).toBeLessThanOrEqual(7.5);
      }
      for (const p of view.people) if (kids[p.id] !== undefined) expect(Math.abs(kids[p.id]! - p.cost!), `${at} ${p.id}`).toBeLessThanOrEqual(7.5);
    }
    expect(far).toBeGreaterThan(0);
  });

  it('the years show the same months, and the savings of their view', () => {
    for (const { records } of random) {
      const rows = yearRows(records.map((r) => r.view));
      expect(rows.map((r) => r.year)).toEqual(records.map((r) => r.view.year));
      rows.forEach((r, i) => expect([r.income - r.costs, r.savings]).toEqual([monthTable(records[i].view).left, records[i].view.money.savings]));
    }
  });
});

describe('the last year over random lives', () => {
  it('both sides add up to the same total, and no line is zero or below', () => {
    const seen = new Set<string>();
    for (const { record, at } of years) {
      if (!record.flow) {
        expect(record.view.year, at).toBe(2026);
        continue;
      }
      const { total, from, to } = flowTable(record.flow);
      expect([sum(from.map((r) => r.amount)), sum(to.map((r) => r.amount))], at).toEqual([total, total]);
      for (const r of [...from, ...to]) {
        seen.add(r.name);
        expect(r.amount % 5 === 0 && r.amount > 0, `${at} ${r.name}`).toBe(true);
      }
    }
    // The last line is rarer than these lives: see below.
    expect(seen.size - +seen.has('Grown children paid in more than all basic costs')).toBe(11);
  });

  it('grown children who pay in more than the household costs stand on the side the money came from', () => {
    const flow = { income: 28_000, costs: -850, oneOff: 0, paidBack: 0, saved: 8_000, extras: 20_850, fromSavings: 0, borrowed: 0, without: 0 };
    expect(flowTable(flow)).toEqual({
      total: 28_850,
      from: [{ name: 'Money came in', amount: 28_000 }, { name: 'Grown children paid in more than all basic costs', amount: 850 }],
      to: [{ name: 'Saved', amount: 8_000 }, { name: 'Spent on other things', amount: 20_850 }],
    });
  });
});

describe('children over random lives', () => {
  it('a year is twelve of its months, the total is their sum, and a child who has moved out stays', () => {
    let gone = 0;
    for (const { records, life } of random) {
      const lived = records.map((r) => r.view);
      const children = childYears(lived, {});
      const all = children.flatMap((c) => c.years.map((y) => y.cost));
      const family = lived.flatMap((v) => Object.values(monthTable(v).kids) as number[]);
      expect(sum(all), life.seed).toBe(12 * sum(family));
      for (const c of children) {
        expect(c.total).toBe(sum(c.years.map((y) => y.cost)));
        expect(c.years.at(-1)!.soFar).toBe(c.total);
        for (const y of c.years) expect(y.cost).toBe(12 * monthTable(lived.find((v) => v.year === y.year)!).kids[c.id]!);
        if (c.month === 0) gone++;
        // The card of one child says the same.
        expect(childYears(lived, {}, c.id)).toEqual([c]);
      }
    }
    expect(gone).toBeGreaterThan(10);
  });

  it('says for which years, also with a gap, and which way the money went', () => {
    expect(yearSpans([2026])).toBe('2026');
    expect(yearSpans([2026, 2027, 2028])).toBe('2026 to 2028');
    expect(yearSpans([2026, 2027, 2030, 2032, 2033])).toBe('2026 to 2027, 2030 and 2032 to 2033');
    const of = (total: number) => totalWords({ total, years: [{ year: 2026, cost: 0, soFar: 0 }, { year: 2027, cost: 0, soFar: 0 }] });
    expect(of(4560)).toBe('€4,560 in total for 2026 to 2027');
    expect(of(-600)).toBe('paid in €600 more than they cost in total for 2026 to 2027');
  });
});

describe('a plan for saving', () => {
  it('over random lives: a larger plan never comes to less, the range holds the middle, and nothing exceeds what is left', () => {
    let met = 0;
    for (const { view, ctx, at } of years) {
      const { rest } = leftToSave(view);
      const each = OPTIONS.map((p) => planEuros(view, ctx, p));
      for (const e of each) {
        expect(e.low <= e.middle && e.middle <= e.high, at).toBe(true);
        expect(e.high, at).toBeLessThanOrEqual(rest);
        expect(e.low, at).toBeGreaterThanOrEqual(0);
      }
      for (const end of ['low', 'middle', 'high'] as const) {
        // The plan they live with shows its own result; the others are said from the numbers.
        const plans = SAVE_PLANS.map((p, i) => ({ p, v: each[i + 1][end] })).filter(({ p }) => p !== view.money.plan).map(({ v }) => v);
        expect(plans, at).toEqual([...plans].sort((a, b) => a - b));
      }
      if (rest >= 5) met++;
      // The choice and the sentence under the month say the same amount.
      const goes = whereItGoes(view);
      const saved = goes && /about (€[\d,]+) is saved/.exec(goes);
      if (saved) expect(Number(saved[1].replace(/\D/g, '')), at).toBe(planEuros(view, ctx, view.money.plan!).middle);
    }
    expect(met).toBeGreaterThan(500);
  });

  it('is said with how far people lie apart, and without it once it is known', () => {
    expect(planEurosWords({ low: 35, middle: 60, high: 250 }, 50)).toBe('about €60 a month, most people between €35 and €250');
    expect(planEurosWords({ low: 0, middle: 0, high: 10 }, 'usual')).toBe('less than €5 a month, most people between €0 and €10');
    expect(planEurosWords({ low: 60, middle: 60, high: 60 }, 25)).toBe('about €60 a month');
    expect(planEurosWords({ low: 0, middle: 0, high: 0 }, 0)).toBe('€0');
  });

  it('knows a plan that waits for a later year', () => {
    expect(laterPlan({ 2028: 50, 2034: 0, 2036: 75 }, 2030)).toEqual({ year: 2034, plan: 0 });
    expect(laterPlan({ 2028: 50 }, 2028)).toBeUndefined();
    expect(laterPlan(undefined, 2028)).toBeUndefined();
  });
});

it('the scale of the chart has round steps, holds every amount and always shows zero', () => {
  expect(ticks(0, 2340)).toEqual([0, 1000, 2000, 3000]);
  expect(ticks(-260, 900)).toEqual([-500, 0, 500, 1000]);
  expect(ticks(-300, 0)).toEqual([-300, -200, -100, 0]);
  expect(ticks(0, 0).length).toBeGreaterThan(1);
  for (const { records } of random) {
    const rows = yearRows(records.map((r) => r.view));
    const [low, high] = [Math.min(...rows.map((r) => r.left)), Math.max(...rows.flatMap((r) => [r.income, r.costs]))];
    const at = ticks(low, high);
    expect(at).toContain(0);
    expect(at[0] <= low && at[at.length - 1] >= high && at.length <= 6).toBe(true);
  }
});

describe('"Where does this come from?"', () => {
  const read = <T,>(file: string) => JSON.parse(readFileSync(`public/simulations/mankind-2040/${file}`, 'utf8')) as T;
  const sources = new Set(read<Source[]>('sources.json').map((s) => s.id));
  const assumptions = new Set(read<Assumption[]>('assumptions.json').map((a) => a.id));
  const ids = (refs: Ref[]) => refs.flatMap((r) => ('number' in r ? [r.number] : []));

  it('every number that is named is there, with a source or an assumption', () => {
    for (const { life, lived, view, ctx, at } of years.filter((_, i) => i % 7 === 0)) {
      const all = [monthRefs(lived, life.character), planRefs(view), lastYearRefs(lived, life.character), yearsRefs(lived, life.character), childrenRefs(lived)];
      for (const id of new Set(all.flatMap((t) => ids(t.refs)))) {
        const n = ctx.numbers[id];
        expect(n && ((n.source !== undefined && sources.has(n.source)) || (n.assumption !== undefined && assumptions.has(n.assumption))), `${at} ${id}`).toBe(true);
      }
    }
  });

  /** The numbers that set what a month costs, without those that also decide what happens in a life. */
  const COSTS = LIFE_NUMBER_IDS.filter((id) => /^(bill\.|cost\.(adult|secondAdult|child|energy|ownHome|withParents|savedShare)|plan\.kept|grown\.(studyCost|homeCost)|act\.(save\.cut|payCare\.cost|insulate\.energy|smaller\.rent|abroad\.(living|rent))|separation\.(one|two|three)Child)/.test(id));

  it('names every number that moves a cost, a bill, a child or what is saved', () => {
    const met = new Set<LifeNumberId>();
    const usual = testContext('managed');
    // Couples who part, with one to four children, and a flat that is insulated: too rare to wait for.
    const parts = testContext('managed', { 'separation.under40': 100, 'separation.over40': 100, 'ordinary.partnerUnder40': 0, 'ordinary.partnerOver40': 0 });
    const parted = [[4], [4, 8], [2, 4, 8], [1, 2, 4, 8]].flatMap((children) => (['woman', 'man'] as const).flatMap((gender) => ['a', 'b', 'c', 'd'].map((seed) => ({ life: { character: person({ gender, partner: true, partnerPay: 900, children, savings: 20_000 }), seed }, ctx: parts, choices: {} }))));
    const warm = { life: { character: person({ home: 'own', savings: 60_000 }), seed: 'warm' }, ctx: usual, choices: { 2026: 'insulate', 2030: 'smaller' } as const };
    for (const { life, ctx, choices } of [...random.slice(0, 60).map(({ life }) => ({ life, ctx: usual, choices: choicesOf(life, usual) })), ...parted, warm]) {
      const real = liveTo(life, ctx, choices, 2034);
      for (const id of COSTS) {
        const n = ctx.numbers[id];
        const by = (v: number) => v * 1.02;
        const other = liveTo(life, { ...ctx, numbers: { ...ctx.numbers, [id]: { ...n, low: by(n.low), mid: by(n.mid), high: by(n.high) } } }, choices, 2034);
        for (let i = 0; i < real.length; i++) {
          const [a, b] = [real[i].view, other[i].view];
          // Another life from here on, such as a home that could not be paid: then nothing says which number moved what.
          if (JSON.stringify([a.home.tenure, a.home.place, a.work, a.people.map((p) => [p.id, p.does, p.lives, p.needsHelp])]) !== JSON.stringify([b.home.tenure, b.home.place, b.work, b.people.map((p) => [p.id, p.does, p.lives, p.needsHelp])])) break;
          const lived = real.slice(0, i + 1);
          const moved = (x: unknown, y: unknown) => JSON.stringify(x, (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) : v)) !== JSON.stringify(y, (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) : v));
          // The loan of a flat bought since 2026 is smaller the more was saved until then: that is told where it was bought.
          const month = ({ money: { bills, home, energy, living, maintenanceIn }, people, home: { tenure, spot } }: typeof a) => [bills, tenure === 'loan' && spot !== 'start' ? 0 : home, energy, living, maintenanceIn, people.map((p) => p.cost)];
          if (moved(month(a), month(b)) || (a.money.left >= 2.5 && moved(a.money.saves.share, b.money.saves.share))) {
            met.add(id);
            expect(ids(monthRefs(lived, life.character).refs), `${life.seed} ${a.year} month`).toContain(id);
          }
          if (moved(a.people.map((p) => p.cost), b.people.map((p) => p.cost))) expect(ids(childrenRefs(lived).refs), `${life.seed} ${a.year} children`).toContain(id);
        }
      }
    }
    expect(COSTS.filter((id) => !met.has(id))).toEqual([]);
  });

  it('a plan names what people keep of it and what they save without one', () => {
    const [view] = liveTo({ character: person(), seed: 'x' }, testContext('managed'), {}, 2026).map((r) => r.view);
    expect(ids(planRefs(view).refs)).toEqual(['plan.kept', 'cost.savedShare']);
    expect(nearest5(2.4)).toBe(0);
  });
});
