/* The changes chosen for the year being lived, each as the year finds it, and what they leave for one more. */
import type { Year } from '../../data/schema';
import { actionTitle, optionsIn, yearSoFar, type ActionOption } from '../../life/actions';
import { chosenIn } from '../../life/choices';
import type { ActionId } from '../../life/numbers';
import type { Choices, Life, LifeContext, LifeView } from '../../life/types';

/** A chosen change. `view`: the year once those before it are made, for what it costs. `option` says why it is not possible, if so. */
export type Picked = { id: ActionId; title: string; view: LifeView; option: ActionOption };
export type YearNow = {
  /** Every change, judged as one more; the chosen ones in their place. */
  options: ActionOption[];
  picked: Picked[];
  /** The year as one more change finds it. */
  next: LifeView;
  left: { money: number; hours: number };
};

export function yearNow(life: Life, ctx: LifeContext, choices: Choices, year: Year): YearNow {
  const chosen = chosenIn(choices, year);
  const options = optionsIn(life, ctx, choices, year);
  const after = (k: number) => yearSoFar(life, ctx, { ...choices, [year]: chosen.slice(0, k) }, year);
  const picked = chosen.flatMap((id, k): Picked[] => {
    const option = options.find((o) => o.id === id);
    // A change that the numbers have dropped since a life was saved is not among them.
    if (!option) return [];
    const { view } = after(k);
    return [{ id, title: actionTitle(id, view), view, option }];
  });
  const { view: next, left } = after(chosen.length);
  return { options, picked, next, left };
}

/** The year that a card speaks of: for a chosen change the one it finds, for any other what the chosen ones leave. */
export const viewFor = ({ picked, next }: YearNow, id: ActionId): LifeView => picked.find((p) => p.id === id)?.view ?? next;

/** For a change that is not possible: the chosen one without which it would be. Asked only where there are some of both. */
export function insteadOf(life: Life, ctx: LifeContext, choices: Choices, year: Year, { options, picked }: YearNow): Map<ActionId, Picked> {
  const out = new Map<ActionId, Picked>();
  for (const p of picked) {
    const rest = chosenIn(choices, year).filter((id) => id !== p.id);
    const without = optionsIn(life, ctx, { ...choices, [year]: rest }, year);
    options.forEach((o, i) => {
      if (!o.possible && !o.chosen && !out.has(o.id) && without[i].possible) out.set(o.id, p);
    });
  }
  return out;
}
