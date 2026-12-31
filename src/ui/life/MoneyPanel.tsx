/*
 * What stands first in "Money": the money of a month. The changes of the area follow below it, from the panel itself.
 * This is the one place where the money of a year is drawn; the page of 2040 shows it under the home.
 */
import type { LifeSession } from '../../life/session';
import type { Character, LifeView, Names, YearRecord } from '../../life/types';
import { describe } from '../../life/meters';
import { numbers } from '../../life/words';
import { WhereButton } from './Events';
import { monthTable, otherIncome, whereItGoes } from './lifeWords';
import { moneyRefs } from './meterRefs';
import type { WhereAsked } from './Where';

export type MoneyPanelProps = {
  /** Every year from 2026 to the one on show. */
  lived: LifeView[];
  records: YearRecord[];
  character: Character;
  names: Names;
  session: LifeSession;
  onWhere: (asked: WhereAsked) => void;
};

export function MoneyPanel({ lived, character, onWhere }: MoneyPanelProps) {
  const view = lived[lived.length - 1];
  const m = monthTable(view);
  const traced = moneyRefs(lived, character);
  const saved = describe('money', view).detail;
  const parts = [m.own, m.partner, m.other].filter((v) => v !== 0).length;
  const goes = whereItGoes(view);
  const { children, study, help, maintenance } = m.inside;
  const split = [children, study, help, maintenance].some((v) => v !== 0);
  return (
    <>
      {view.abroad && <p>You live abroad: this is the money of your life there.</p>}
      <table className="month">
        <caption>Money in a month of {view.year}</caption>
        <tbody>
          {parts > 1 && (
            <>
              <Row name="Your own income" value={euros(m.own)} />
              {m.partner !== 0 && <Row name="Your partner’s income" value={euros(m.partner)} />}
              {m.other !== 0 && <Row name="Other income" value={`${m.other < 0 ? '−' : ''}${euros(m.other)}`} />}
            </>
          )}
          <Row name="Comes in" value={euros(m.income)} sum />
          <Row name="Housing" value={`−${euros(m.home)}`} />
          <Row name="Energy" value={`−${euros(m.energy)}`} />
          <Row name={split ? 'Other basic costs' : 'Basic costs'} value={out(split ? m.rest : m.living)} />
          {children !== 0 && <Row name={children < 0 ? 'Grown children pay in' : 'Children at home'} value={out(children)} />}
          {study !== 0 && <Row name="Children who study elsewhere" value={out(study)} />}
          {help !== 0 && <Row name="A parent’s daily help" value={out(help)} />}
          {maintenance !== 0 && <Row name="Maintenance you pay" value={out(maintenance)} />}
          <Row name={m.left < 0 ? 'Short' : 'Left'} value={euros(m.left)} sum />
        </tbody>
      </table>
      {goes && <p>{goes}</p>}
      {m.other !== 0 && <p className="game__small">{otherIncome(view)}</p>}
      <p className="game__small">
        In 2026 euros, rounded to €5. {saved}.{(view.money.oneOff ?? 0) >= 5 ? ` One-off costs this year: ${euros(Math.round((view.money.oneOff ?? 0) / 5) * 5)}, not in the table.` : ''}
      </p>
      <WhereButton about="Money in a month" onClick={() => onWhere({ title: `Money in a month of ${view.year}`, refs: [...traced.refs, ...(goes ? numbers('cost.savedShare') : [])], lines: ['What came in during 2026 is what you entered. The numbers below move it from there and set the costs.', ...traced.lines] })} />
    </>
  );
}

const euros = (v: number) => `€${Math.abs(v).toLocaleString('en-GB')}`;

/** A cost as it leaves the month; one below zero comes in. */
const out = (v: number) => `${v < 0 ? '+' : '−'}${euros(v)}`;

const Row = ({ name, value, sum }: { name: string; value: string; sum?: boolean }) => (
  <tr className={sum ? 'month__sum' : undefined}>
    <th scope="row">{name}</th>
    <td>{value}</td>
  </tr>
);
