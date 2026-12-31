/* Where the money of the twelve months before a year came from and where it went, so that none of it disappears without a word. */
import type { Flow } from '../../life/types';
import type { Year } from '../../data/years';
import { euros, flowTable } from './moneyParts';

export function LastYear({ flow, year }: { flow: Flow; year: Year }) {
  const { total, from, to } = flowTable(flow);
  const side = (title: string, rows: typeof from) => (
    <tbody>
      <tr className="money__group"><th scope="row">{title}</th><td>{euros(total)}</td></tr>
      {rows.map((r) => <tr key={r.name} className="money__line"><th scope="row">{r.name}</th><td>{euros(r.amount)}</td></tr>)}
    </tbody>
  );
  return (
    <>
      <table className="month money__month">
        <caption>The twelve months before {year}</caption>
        {side('Where it came from', from)}
        {side('Where it went', to)}
      </table>
      {!!flow.fromFamily && <p className="game__small">You said family or friends could help in a bad year: they give when what comes in and your savings are not enough. You do not owe it back.</p>}
      <p className="game__small">
        This is the year that led to {year}, not the month above. Interest on savings and debts, the sale or purchase of a home, and what a
        separation takes are not in it, so your savings can have changed by another amount.
      </p>
    </>
  );
}
