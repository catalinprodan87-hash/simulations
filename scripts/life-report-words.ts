/* The words, numbers and tables that the parts of the balance report share. */
import type { Education } from '../src/life/factors';
import type { ActionId } from '../src/life/numbers';
import type { WorldId } from '../src/life/types';

export const NAMES: Record<WorldId, string> = { drawn: 'Nobody knows', 'ai-boom': 'AI boom', fractured: 'Fractured', managed: 'Managed' };
export const ACTIONS: Record<ActionId, string> = {
  course: 'Evening course', switch: 'Safer kind of work', raise: 'Better-paid job', fourday: 'Four-day week', remote: 'Work from home', buy: 'Buy a flat', sell: 'Sell and rent',
  smaller: 'Cheaper flat', moveOut: "Move out of the parents' home", insulate: 'Insulate the flat', child: 'Try for a child', marry: 'Marry', separate: 'Separate', together: 'Evening for family', club: 'Club', sport: 'Exercise', check: 'Health check',
  save: 'Budget', side: 'Side business', hobby: 'Hobby course', abroad: 'Move abroad', back: 'Come back', care: 'Help a parent', payCare: "Pay for a parent's help",
  'move-aviatiei': 'Move to Aviației', 'move-obor': 'Move to Obor', 'move-titan': 'Move to Titan', 'move-berceni': 'Move to Berceni', 'move-rahova': 'Move to Rahova', 'move-drumul-taberei': 'Move to Drumul Taberei',
};
export const n0 = (v: number) => (Number.isFinite(v) ? Math.round(v).toLocaleString('en-US') : '–');
export const n1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : '–');
export const pct = (v: number) => (Number.isFinite(v) ? `${n0(v)}%` : '–');
export const pct1 = (v: number) => (Number.isFinite(v) ? `${v.toFixed(1)}%` : '–');
export const euros = (v: number) => `${v <= -5 ? '-' : ''}€${n0(Math.abs(Math.round(v / (Math.abs(v) >= 1000 ? 100 : 10)) * (Math.abs(v) >= 1000 ? 100 : 10)))}`;
export const EDUCATION_NAMES: Record<Education, string> = { high: 'University degree', middle: 'High school or a trade', low: 'At most ten classes' };
/** Columns after the first hold numbers, unless `text` says they hold words, or a cell is a whole sentence. */
export const table = (head: string[], rows: string[][], text = false) =>
  [head, head.map((_, i) => (i === 0 || text || rows.some((r) => r[i].length > 60) ? '---' : '---:')), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');

export const share = <T,>(list: readonly T[], test: (x: T) => boolean) => (list.length === 0 ? NaN : (100 * list.filter(test).length) / list.length);
export const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
export const at = (list: readonly number[], p: number) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(p * list.length))] ?? NaN;
export const middle = (list: readonly number[]) => at(list, 0.5);
