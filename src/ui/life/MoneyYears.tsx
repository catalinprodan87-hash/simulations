/*
 * The money year by year, a month of each: what comes in as a full line, all basic costs as a dashed one, and what is left as bars from
 * zero, so that they read apart without colour. The same numbers, with savings, stand in the table below. Then what each child costs.
 */
import { useId } from 'react';
import type { LifeView, Names } from '../../life/types';
import { eur } from '../../life/words';
import { childYears, euros, signed, ticks, totalWords, yearRows, type ChildYears, type YearRow } from './moneyParts';

const WIDE = 300;
const TALL = 100;
/** A bar is never wider than this, however few years there are. */
const WIDEST = 18;

export function MoneyYears({ lived }: { lived: LifeView[] }) {
  const rows = yearRows(lived);
  const now = rows[rows.length - 1];
  return (
    <>
      <p className="money__key">
        <span><i className="is-income" aria-hidden="true" />Comes in, {euros(now.income)} in {now.year}</span>
        <span><i className="is-costs" aria-hidden="true" />All basic costs, {signed(now.costs)}</span>
        <span><i className="is-left" aria-hidden="true" />{now.left < 0 ? 'Short' : 'Left'}, {euros(now.left)}</span>
      </p>
      <Chart rows={rows} />
      <p className="game__small">A month of each year, as it stands at its start.</p>
      <details className="money__more">
        <summary>The numbers by year</summary>
        <div className="money__scroll" role="region" aria-label="Money by year" tabIndex={0}>
          <table className="money__years">
            <caption>A month of each year, and savings at its start{rows.some((r) => r.left < 0 || r.savings <= -2.5) ? '. Below zero: short, or owed' : ''}{rows.some((r) => r.costs < 0) ? '. Costs below zero: grown children pay in more than all of them' : ''}</caption>
            <thead>
              <tr><th scope="col">Year</th><th scope="col">Comes in</th><th scope="col">All basic costs</th><th scope="col">Left</th><th scope="col">Savings</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.year}>
                  <th scope="row">{r.year}</th><td>{euros(r.income)}</td><td>{signed(r.costs)}</td><td>{signed(r.left)}</td><td>{r.savings <= -2.5 ? '−' : ''}{eur(r.savings)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function Chart({ rows }: { rows: YearRow[] }) {
  const at = ticks(Math.min(...rows.flatMap((r) => [r.left, r.costs])), Math.max(...rows.flatMap((r) => [r.income, r.costs])));
  const [low, high] = [at[0], at[at.length - 1]];
  const band = WIDE / rows.length;
  const x = (i: number) => (i + 0.5) * band;
  const y = (v: number) => TALL * (1 - (v - low) / (high - low));
  const wide = Math.min(WIDEST, band * 0.6);
  const line = (key: 'income' | 'costs') => rows.map((r, i) => `${i ? 'L' : 'M'}${x(i)} ${y(r[key])}`).join('');
  return (
    <div className="money__chart" aria-hidden="true">
      <div className="money__ticks">{[...at].reverse().map((v) => <span key={v}>{signed(v)}</span>)}</div>
      <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" focusable="false">
        {at.map((v) => <line key={v} className={v === 0 ? 'is-zero' : undefined} x1="0" x2={WIDE} y1={y(v)} y2={y(v)} vectorEffect="non-scaling-stroke" />)}
        {rows.map((r, i) => <rect key={r.year} className="is-left" x={x(i) - wide / 2} width={wide} y={Math.min(y(r.left), y(0))} height={Math.abs(y(r.left) - y(0))} />)}
        <path className="is-income" d={line('income')} vectorEffect="non-scaling-stroke" />
        <path className="is-costs" d={line('costs')} vectorEffect="non-scaling-stroke" />
        {rows.map((r, i) => (
          <rect key={r.year} x={i * band} y="0" width={band} height={TALL} fill="transparent">
            <title>{`${r.year}: ${euros(r.income)} comes in, ${signed(r.costs)} basic costs, ${euros(r.left)} ${r.left < 0 ? 'short' : 'left'}`}</title>
          </rect>
        ))}
      </svg>
      <div className="money__ends"><span>{rows[0].year}</span><span>{rows[rows.length - 1].year}</span></div>
    </div>
  );
}

/** What each child costs, this year and in total. A child who costs nothing any more stays, with the years in which they did. */
export function ChildrenCost({ lived, names }: { lived: LifeView[]; names: Names }) {
  const { year } = lived[lived.length - 1];
  return (
    <>
      <ul className="money__children" role="list">
        {childYears(lived, names).map((c) => <li key={c.id}><Child child={c} year={year} /></li>)}
      </ul>
      <p className="game__small">
        The cost of a year is twelve times the month shown for it, after the state child allowance. It is an estimate that leaves out a
        bigger home and lost pay.
      </p>
    </>
  );
}

function Child({ child, year }: { child: ChildYears; year: number }) {
  const { name, month, years } = child;
  const id = useId();
  const now = month === 0 ? `nothing in ${year}` : month < 0 ? `pays in ${euros(12 * month)} more than they cost in ${year}` : `${euros(12 * month)} in ${year}`;
  return (
    <details className="money__more">
      <summary><span><strong id={id}>{name}</strong>: {now}{years.length > 1 || month === 0 ? `; ${totalWords(child)}` : ''}</span></summary>
      <table className="money__years" aria-labelledby={id}>
        <thead><tr><th scope="col">Year</th><th scope="col">Cost of the year</th><th scope="col">Total so far</th></tr></thead>
        <tbody>
          {years.map((y) => <tr key={y.year}><th scope="row">{y.year}</th><td>{signed(y.cost)}</td><td>{signed(y.soFar)}</td></tr>)}
        </tbody>
      </table>
      {years.some((y) => y.cost < 0) && <p className="game__small">Below zero: they paid in more than they cost.</p>}
    </details>
  );
}
