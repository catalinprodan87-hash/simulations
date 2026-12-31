/* The month as a table: what comes in, every cost with a bar beside its amount, and what is left. All bars have one scale, from zero. */
import type { LifeView, Names } from '../../life/types';
import { monthTable } from './lifeWords';
import { euros, monthGroups, signed } from './moneyParts';

/** A cost as it leaves the month; one below zero comes in. */
const out = (v: number) => `${v < 0 ? '+' : '−'}${euros(v)}`;

export function MonthBars({ view, names }: { view: LifeView; names: Names }) {
  const m = monthTable(view);
  const groups = monthGroups(view, names);
  const drawn = groups.flatMap((g) => (g.lines.length > 0 ? g.lines : [g]).map((l) => l.cost));
  const longest = Math.max(1, ...drawn);
  const several = [m.own, m.partner, m.other].filter((v) => v !== 0).length > 1;
  return (
    <table className="month money__month">
      <caption>Money in a month of {view.year}</caption>
      <tbody>
        {several && (
          <>
            <Row name="Your own income" value={euros(m.own)} />
            {m.partner !== 0 && <Row name="Your partner’s income" value={euros(m.partner)} />}
            {m.other !== 0 && <Row name="Other income" value={signed(m.other)} />}
          </>
        )}
        <Row name="Comes in" value={euros(m.income)} kind="month__sum" />
      </tbody>
      {groups.map((g) => (
        <tbody key={g.key}>
          <Row name={g.name} value={out(g.cost)} kind="money__group" bar={g.lines.length === 0 ? g.cost / longest : undefined} />
          {g.lines.map((l) => <Row key={l.key} name={l.name} note={l.note} value={out(l.cost)} kind="money__line" bar={l.cost / longest} />)}
        </tbody>
      ))}
      <tbody>
        <Row name="All basic costs" value={out(m.costs)} kind="month__sum" />
        <Row name={m.left < 0 ? 'Short' : 'Left'} value={euros(m.left)} kind="month__sum" />
      </tbody>
    </table>
  );
}

type RowProps = { name: string; note?: string; value: string; kind?: string; /** 0 to 1 of the longest one. */ bar?: number };

const Row = ({ name, note, value, kind, bar }: RowProps) => (
  <tr className={kind}>
    <th scope="row">
      {name}{note && <small> ({note})</small>}
      {bar !== undefined && bar > 0 && <i className="money__bar" aria-hidden="true" style={{ width: `${100 * bar}%` }} />}
    </th>
    <td>{value}</td>
  </tr>
);
