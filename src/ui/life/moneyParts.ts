/* What the Money panel draws and says beside the month itself (`monthTable`): the lines of the month, the last year, the years and each child. */
import { SAVE_PLANS, type Character, type Flow, type LifeContext, type LifeView, type Names, type Person, type PersonId, type SavePlan } from '../../life/types';
import { planOutlook } from '../../life/actions';
import { called } from '../../life/peopleWords';
import type { Year } from '../../data/years';
import { and, leftToSave, monthTable, nearest5, shareOut } from './lifeWords';

/** "€1,250", without a sign. For amounts that are rounded already. */
export const euros = (v: number) => `€${Math.abs(v).toLocaleString('en-GB')}`;
/** The same with a minus where it is below zero. */
export const signed = (v: number) => `${v < 0 ? '−' : ''}${euros(v)}`;

export type Line = { key: string; name: string; /** In smaller print behind the name. */ note?: string; /** A month; below zero for a grown child who pays in more than they cost. */ cost: number };
/** Costs that belong together. Without lines the total says it all. */
export type Group = { key: string; name: string; cost: number; lines: Line[] };

const BILL_NAMES = {
  heating: 'Heating', electricity: 'Electricity', gas: 'Hot water and gas',
  food: 'Food', building: 'Water and building charges', services: 'Transport, phone, internet, services', home: 'Things for the home, hygiene', culture: 'Culture and holidays', clothes: 'Clothes and shoes', health: 'Health',
};
type BillId = keyof typeof BILL_NAMES;
const ENERGY: BillId[] = ['heating', 'electricity', 'gas'];
const DAILY: BillId[] = ['food', 'building', 'services', 'home', 'culture', 'clothes', 'health'];

const withParents = ({ home, abroad }: LifeView) => home.tenure === 'parents' && !home.wasParents && !abroad;

function housingName({ abroad, home: { tenure } }: LifeView): string {
  if (abroad) return tenure === 'own' || tenure === 'loan' ? 'Rent there, and the flat you left' : 'Rent';
  return tenure === 'rent' ? 'Rent' : tenure === 'loan' ? 'Loan payment and upkeep' : 'Upkeep, tax and insurance';
}

function childNote({ lives, does }: Person, cost: number): string | undefined {
  if (cost < 0) return 'pays in more than they cost';
  if (lives === 'otherParent') return 'maintenance you pay';
  return does === 'student' ? (lives === 'withYou' ? 'studies' : 'studies elsewhere') : undefined;
}

/** For whose daily help the household pays. */
function helpName({ people }: LifeView): string {
  const paid = people.filter((p) => p.needsHelp === 'paid').map((p) => p.role);
  return `Daily help for your ${paid.length === 1 ? paid[0] : 'parents'}`;
}

/** The costs of the month in groups. All lines and all totals add up to `monthTable(view).costs`. */
export function monthGroups(view: LifeView, names: Names): Group[] {
  const m = monthTable(view);
  const bills = (ids: BillId[]): Line[] => (m.bills ? ids.map((id) => ({ key: id, name: BILL_NAMES[id], cost: m.bills![id] })).filter((l) => l.cost !== 0) : []);
  const child = Object.entries(m.kids) as [PersonId, number][];
  const children = child.length > 0
    ? child.map(([id, cost]): Line => ({ key: id, name: called(id, view.people, names), note: childNote(view.people.find((p) => p.id === id)!, cost), cost }))
    : [{ key: 'children', name: 'Your children', cost: m.inside.children + m.inside.study + m.inside.maintenance }];
  const family = [...children, { key: 'help', name: helpName(view), cost: m.inside.help }].filter((l) => l.cost !== 0);
  const groups: Group[] = [
    { key: 'home', name: 'Housing', cost: m.home, lines: [{ key: 'housing', name: housingName(view), cost: m.home }] },
    { key: 'energy', name: 'Energy', cost: m.energy, lines: bills(ENERGY) },
    { key: 'daily', name: withParents(view) ? 'What you pay at home' : 'Basic costs', cost: m.rest, lines: bills(DAILY) },
    { key: 'family', name: 'Family', cost: family.reduce((sum, l) => sum + l.cost, 0), lines: family },
  ];
  return groups.filter((g) => g.cost !== 0 || g.lines.some((l) => l.cost !== 0));
}

export type PlanEuros = { low: number; middle: number; high: number };

/** What a plan comes to in euros a month, of what is left once a debt has had its part. */
export function planEuros(view: LifeView, ctx: LifeContext, plan: SavePlan): PlanEuros {
  const { rest } = leftToSave(view);
  const share = planOutlook(view, ctx, plan);
  const of = (part: number) => nearest5((rest * part) / 100);
  return { low: of(share.low), middle: of(share.middle), high: of(share.high) };
}

/** "about €60 a month, most people between €35 and €250" */
export function planEurosWords({ low, middle, high }: PlanEuros, plan: SavePlan): string {
  if (plan === 0) return '€0';
  const about = middle === 0 ? 'less than €5 a month' : `about ${euros(middle)} a month`;
  return low === high ? about : `${about}, most people between ${euros(low)} and ${euros(high)}`;
}

/** What a plan leaves a month for going out, hobbies and holidays, and how much more or less (below zero) that is than saving as usual leaves. */
export function planExtras(view: LifeView, ctx: LifeContext, plan: SavePlan): { left: number; more: number } {
  const { rest } = leftToSave(view);
  const left = rest - planEuros(view, ctx, plan).middle;
  return { left, more: left - (rest - planEuros(view, ctx, 'usual').middle) };
}

/** "Gives up €45 a month of extras; €140 is left for them." */
export function planExtrasWords({ left, more }: { left: number; more: number }, plan: SavePlan): string {
  if (plan === 'usual' || more === 0) return left < 5 ? 'Nothing is left for extras.' : `${euros(left)} a month is left for extras.`;
  if (more > 0) return `${euros(more)} more a month for extras, ${euros(left)} in all.`;
  return `Gives up ${euros(more)} a month of extras; ${left < 5 ? 'nothing' : euros(left)} is left for them.`;
}

/**
 * The plans that leave each adult less than `spare.line` a month for extras: the same line at which the model lets low mood begin more often.
 * None when that number says it does not, or when the reader left low mood out of this life.
 */
export function plansWithLittle(view: LifeView, ctx: LifeContext, { leaveOut }: Character): SavePlan[] {
  if (ctx.numbers['odds.low.spare.little'].mid <= 1 || leaveOut?.includes('lowMood') || leftToSave(view).rest < 5) return [];
  const adults = view.household.partner ? 2 : 1;
  return (['usual', ...SAVE_PLANS] as const).filter((p) => planExtras(view, ctx, p).left / adults < ctx.numbers['spare.line'].mid);
}

export type FlowTable = { total: number; from: { name: string; amount: number }[]; to: { name: string; amount: number }[] };

/** Grown children at home can pay in more than the whole household costs: the costs of the year are then below zero. */
const PAID_IN = 'Grown children paid in more than all basic costs';

/** The twelve months before a year, in amounts rounded to 5 that add up on both sides; only what is not zero. */
export function flowTable(flow: Flow): FlowTable {
  const from: [string, number][] = [['Money came in', flow.income], [PAID_IN, Math.max(0, -flow.costs)], ['Taken from savings', flow.fromSavings], ['Given by family or friends', flow.fromFamily ?? 0], ['Borrowed', flow.borrowed], ['Basic costs that nobody paid: you went without', flow.without]];
  const to: [string, number][] = [['All basic costs', Math.max(0, flow.costs)], ['One-off costs', flow.oneOff], ['Debt paid back', flow.paidBack], ['Interest on what you owe', flow.interest ?? 0], ['Saved', flow.saved], ['Spent on other things', flow.extras]];
  const total = nearest5(to.reduce((sum, [, v]) => sum + v, 0));
  const side = (rows: [string, number][]) => {
    const shown = shareOut(total, rows.map(([, v]) => v));
    return rows.map(([name], i) => ({ name, amount: shown[i] })).filter((r) => r.amount !== 0);
  };
  return { total, from: side(from), to: side(to) };
}

export type YearRow = { year: Year; income: number; costs: number; left: number; savings: number };
/** A month of each year, as the table of that year shows it. */
export const yearRows = (lived: readonly LifeView[]): YearRow[] =>
  lived.map((view) => {
    const { income, costs, left } = monthTable(view);
    return { year: view.year, income, costs, left, savings: view.money.savings };
  });

/** What a child costs in the years in which they cost something, or paid in more than they cost: twelve times the month shown for that year. */
export type ChildYears = { id: PersonId; name: string; /** This year's month; 0 when nothing is paid any more. */ month: number; years: { year: Year; cost: number; soFar: number }[]; total: number };

export function childYears(lived: readonly LifeView[], names: Names, only?: PersonId): ChildYears[] {
  const all = new Map<PersonId, ChildYears>();
  const now = lived[lived.length - 1];
  // A year in which nobody pays for a child is not worked out: a child's card asks this also for lives without one.
  for (const view of lived.filter((v) => v.people.some((p) => p.role === 'child' && p.cost && (!only || p.id === only)))) {
    for (const [key, month] of Object.entries(monthTable(view).kids)) {
      const id = key as PersonId;
      if (!month || (only && id !== only)) continue;
      const child = all.get(id) ?? { id, name: called(id, now.people, names), month: 0, years: [], total: 0 };
      child.total += 12 * month;
      child.years.push({ year: view.year, cost: 12 * month, soFar: child.total });
      if (view === now) child.month = month;
      all.set(id, child);
    }
  }
  // In the order of their numbers: from the oldest on, then as they came.
  return [...all.values()].sort((a, b) => Number(a.id.slice(5)) - Number(b.id.slice(5)));
}

/** "2026", "2026 to 2031", "2026 to 2029 and 2033": the years in which it was so. */
export function yearSpans(years: readonly Year[]): string {
  const spans: [Year, Year][] = [];
  for (const y of years) {
    const last = spans[spans.length - 1];
    if (last && y === last[1] + 1) last[1] = y;
    else spans.push([y, y]);
  }
  return and(spans.map(([a, b]) => (a === b ? String(a) : `${a} to ${b}`)));
}

/** "€11,400 in total for 2026 to 2031", or by how much a grown child paid in more than they cost. */
export const totalWords = ({ total, years }: Pick<ChildYears, 'total' | 'years'>): string =>
  `${total < 0 ? 'paid in ' : ''}${euros(total)}${total < 0 ? ' more than they cost' : ''} in total for ${yearSpans(years.map((y) => y.year))}`;

/** The first plan of a later year that waits already, as after a replay. */
export function laterPlan(plans: Partial<Record<Year, SavePlan>> | undefined, year: Year): { year: Year; plan: SavePlan } | undefined {
  const next = Object.keys(plans ?? {}).map(Number).filter((y) => y > year).sort((a, b) => a - b)[0];
  return next === undefined ? undefined : { year: next, plan: plans![next]! };
}

/**
 * Ticks for amounts from `low` to `high`: round steps from at or below the lowest to at or above the highest, with zero always among them.
 */
export function ticks(low: number, high: number): number[] {
  const span = Math.max(high, 0) - Math.min(low, 0) || 1;
  const rough = span / 3;
  const ten = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * ten).find((s) => s >= rough)!;
  const [from, to] = [Math.floor(Math.min(low, 0) / step + 1e-9), Math.ceil(Math.max(high, 0) / step - 1e-9)];
  return Array.from({ length: Math.max(1, to - from) + 1 }, (_, i) => (from + i) * step + 0);
}
