/*
 * "100 lives each way": before a large decision, what became of everyone close to the reader in the same 100 lives with it and without it.
 * Both sides have the same words, the same look and the same order every time. It is a count, and it changes nothing.
 */
import { useId, useMemo, useState } from 'react';
import { LAST_YEAR } from '../../data/years';
import type { ActionId } from '../../life/numbers';
import { called } from '../../life/peopleWords';
import type { EachRow, EachWay, PersonId, Ref } from '../../life/types';
import { eur } from '../../life/words';
import { Sheet } from '../Sheet';
import { FEW_LIVES } from './AndIf';
import type { YearOf } from './ChangeCard';
import { useEachWay } from './changeResults';
import { meterRefs } from './meterRefs';
import './EachWay.css';

type Props = { id: ActionId; title: string; of: YearOf };

/** On the card of a large decision. Nothing is counted before it is opened. */
export function EachWayOf(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="change__link" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        See 100 lives each way<span className="visually-hidden">: {props.title}</span>
      </button>
      {open && <EachWaySheet {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function EachWaySheet({ id, title, of, onClose }: Props & { onClose: () => void }) {
  const [answer, again] = useEachWay(of, of.future, id);
  const result = answer && 'value' in answer ? answer.value : undefined;
  const others = of.now.picked.some((p) => p.id !== id);
  return (
    <Sheet title="100 lives each way" onClose={onClose}>
      <div className="each">
        <p><strong>{title} in {of.year}</strong></p>
        <p>
          The same 100 lives like yours are lived twice, once with this change and once without it, with the same luck.
          {others && ` What else you chose for ${of.year} is made both ways.`}
        </p>
        <p role="status" tabIndex={-1} className="each__status">
          {!answer ? 'Living 100 lives both ways…'
            : !result ? 'The 100 lives could not be calculated.'
            : result.lives === 0 ? `None of the 100 lives reach ${LAST_YEAR} both ways, so there is nothing to count.`
            : result.lives === 100 ? `All 100 lives reach ${LAST_YEAR} both ways.`
            : `${result.lives} of the 100 lives reach ${LAST_YEAR} both ways. Only these are counted.`}
        </p>
        {answer && !result && (
          <button type="button" className="each__other" onClick={(e) => {
            // The button goes away with the message.
            e.currentTarget.parentElement?.querySelector<HTMLElement>('.each__status')?.focus();
            again();
          }}>
            Try again
          </button>
        )}
        {result && result.lives > 0 && <Counted result={result} of={of} />}
      </div>
    </Sheet>
  );
}

function Counted({ result, of }: { result: EachWay; of: YearOf }) {
  const { lives, rows, middle } = result;
  const { view, names = {}, life, onWhere } = of;
  /** In the order of the rows: first the reader, then everyone close to them. */
  const people = useMemo(() => [...new Set(rows.map((r) => r.who))], [rows]);
  const nameOf = (who: PersonId | 'you') => (who === 'you' ? 'You' : called(who, view.people, names));
  return (
    <>
      <p>
        {lives < FEW_LIVES ? 'These are few lives, so a difference says little.' : 'Chance plays a part: a difference of less than about 10 lives says little.'}
      </p>
      {people.map((who) => <Group key={who} title={nameOf(who)} rows={rows.filter((r) => r.who === who)} onWhere={onWhere} />)}
      <section className="each__group">
        <h4>Money in {LAST_YEAR}</h4>
        <p className="each__small">The life in the middle: half of these lives have more than this, half have less.</p>
        <ul role="list">
          <Row text="Left each month" both={middle.left.map((v) => (v < 0 ? `${eur(v)} short` : eur(v)))} />
          <Row text="Savings and home together, after loans" both={middle.owned.map((v) => (v < 0 ? `${eur(v)} owed` : eur(v)))} />
        </ul>
        <Where about={`Money in ${LAST_YEAR}`} onClick={() => onWhere(`Money in ${LAST_YEAR}`, meterRefs('money', [view], life.character).refs)} />
      </section>
      <p>This is a count of what happened in these lives, not advice.</p>
    </>
  );
}

function Group({ title, rows, onWhere }: { title: string; rows: EachRow[]; onWhere: (title: string, refs: Ref[]) => void }) {
  const id = useId();
  return (
    <section className="each__group" aria-labelledby={id}>
      <h4 id={id}>{title}</h4>
      <ul role="list">
        {rows.map((r) => (
          <Row key={r.text} text={r.text} both={[r.with, r.without].map((n) => `${n || 'none'} of ${r.of} lives`)} shares={[r.with / r.of, r.without / r.of]}>
            <Where about={r.text} onClick={() => onWhere(r.text, r.refs)} />
          </Row>
        ))}
      </ul>
    </section>
  );
}

const SIDES = ['With it', 'Without it'] as const;

/** One thing both ways. The two bars differ in nothing but their length. */
function Row({ text, both, shares, children }: { text: string; both: string[]; shares?: number[]; children?: React.ReactNode }) {
  return (
    <li className="each__row">
      <p>{text}</p>
      <dl className="each__both">
        {SIDES.map((side, i) => (
          <div key={side}>
            <dt>{side}</dt>
            <dd>{both[i]}</dd>
            {shares && <dd className="each__bar" aria-hidden="true"><i style={{ width: `${shares[i] * 100}%` }} /></dd>}
          </div>
        ))}
      </dl>
      {children}
    </li>
  );
}

const Where = ({ about, onClick }: { about: string; onClick: () => void }) => (
  <button type="button" className="each__link" onClick={onClick}>
    Where does this come from? <span className="visually-hidden">{about}</span>
  </button>
);
