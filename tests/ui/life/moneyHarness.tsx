/*
 * The Money panel as the game shows it, with everything its caller can give it: the plan for saving stands only with that. The browser
 * checks load this through the dev server, over the life that is in memory (e2e/life-money.spec.ts).
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { loadLife, loadSimulation } from '../../../src/data/load';
import type { SimulationData } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import { useSession } from '../../../src/life/session';
import type { LifeContext } from '../../../src/life/types';
import { lifeContext } from '../../../src/life/world';
import { MoneyPanel } from '../../../src/ui/life/MoneyPanel';
import { Where, type WhereAsked } from '../../../src/ui/life/Where';
import { futureTone } from '../../../src/ui/tone';

const ID = 'mankind-2040';
type Contexts = Record<string, LifeContext>;

function Money({ sim, contexts }: { sim: SimulationData; contexts: Contexts }) {
  const session = useSession(ID);
  const [where, setWhere] = useState<WhereAsked>();
  const { life, future, choices, names } = session;
  const year = session.looking ?? session.year;
  const ctx = contexts[future!];
  const records = useMemo(() => liveTo(life!, ctx, choices, year), [life, ctx, choices, year]);
  const side = window.innerWidth >= 768;
  return (
    <main className="game" data-tone={futureTone(sim.manifest.futures, future!)}>
      <h1 className="visually-hidden">{year}</h1>
      <section className={`lsheet${side ? ' lsheet--side' : ''}`} style={side ? undefined : ({ '--lsheet-h': '100%' } as CSSProperties)}>
        <div className="lsheet__top" />
        <div className="lsheet__body">
          <section className="area" aria-labelledby="area-title">
            <h2 className="game__h2" id="area-title" tabIndex={-1}>Money</h2>
            <MoneyPanel lived={records.map((r) => r.view)} records={records} character={life!.character} names={names} session={session} onWhere={setWhere} simId={ID} ctx={ctx} />
          </section>
        </div>
      </section>
      {where && <Where {...where} sim={sim} numbers={ctx.numbers} future={future} year={year} onClose={() => setWhere(undefined)} />}
    </main>
  );
}

/** Puts the panel in place of the page. */
export async function mount(): Promise<void> {
  const [sim, { life }] = await Promise.all([loadSimulation(ID), loadLife(ID)]);
  const contexts = Object.fromEntries(sim.manifest.futures.map((f) => [f.id, lifeContext(sim, life, f.id)]));
  const root = document.createElement('div');
  document.getElementById('root')!.replaceWith(root);
  createRoot(root).render(<Money sim={sim} contexts={contexts} />);
}
