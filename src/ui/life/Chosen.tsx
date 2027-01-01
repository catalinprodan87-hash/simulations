/* Everything chosen for the year, in its order: what each costs, what is left for more, the way back, and the 100 lives with all of it. */
import { useEffect, useRef } from 'react';
import { MATTER_LABELS } from '../../life/meters';
import type { ActionId } from '../../life/numbers';
import { eur, plain } from '../../life/words';
import { Costs, Legend, NotAnyMore, Result, ResultOf, forChange, wealthLine, type YearOf } from './ChangeCard';
import { useTriedSet, yearKey } from './changeResults';
import { useSaid } from './useSaid';
import type { Picked } from './yearNow';
import './Chosen.css';

/** "2 changes", and how many of them cannot be made as things stand. */
export const countOf = (picked: readonly Picked[]) => {
  const no = picked.filter((p) => !p.option.possible).length;
  return { all: `${picked.length} change${picked.length === 1 ? '' : 's'}`, no: no > 0 ? `${no} not possible` : '' };
};

export function Chosen({ of }: { of: YearOf }) {
  const { year, now, onTakeBack } = of;
  const { picked, left } = now;
  const said = useSaid(yearKey(of, of.future), now);
  const heading = useRef<HTMLHeadingElement>(null);
  /** The button goes away with its change. */
  const gone = useRef(false);
  useEffect(() => {
    if (gone.current) heading.current?.focus({ preventScroll: true });
    gone.current = false;
  }, [now]);
  const back = (id: ActionId) => {
    gone.current = true;
    onTakeBack(id);
  };
  return (
    <section className="changes chosen" aria-labelledby="chosen-title">
      <h2 id="chosen-title" tabIndex={-1} ref={heading}>Your changes in {year}</h2>
      <p className="visually-hidden" role="status">{said}</p>
      {picked.length === 0 ? (
        <p>Nothing is chosen for {year}. Every change stands under Money, Work, Family, Home or You.</p>
      ) : (
        <>
          <p>They start next year, in this order. Each one is judged after those before it.</p>
          <ol className="chosen__list" role="list" aria-label="In this order">
            {picked.map(({ id, title, option }) => {
              const own = forChange(of, id);
              return (
                <li key={id} className="chosen__one">
                  <strong>{title}</strong>
                  <p><Costs id={id} of={own} /></p>
                  {!option.possible && <NotAnyMore id={id} of={own} option={option} />}
                  <button type="button" className="change__choose" onClick={() => back(id)}>Take back<span className="visually-hidden">: {title}</span></button>
                </li>
              );
            })}
          </ol>
          <p>
            <strong>Left for more changes this year:</strong> {left.money < 0 ? `no money, about ${eur(left.money)} owed` : `about ${eur(left.money)}`} and {plain(Math.max(0, left.hours))} free hours a week.
          </p>
          <p className="change__small">The money is your savings with what is left in a year, after these changes and what you answered this year.</p>
          {picked.length > 1 && <Together of={of} />}
        </>
      )}
    </section>
  );
}

/** The 100 lives with the whole set and without any of it. */
function Together({ of }: { of: YearOf }) {
  const { now, future, life } = of;
  const [answer, again] = useTriedSet(of, future);
  const result = answer && 'value' in answer ? answer.value : undefined;
  const owned = wealthLine(result?.wealth);
  return (
    <section className="chosen__together" aria-labelledby="chosen-together">
      <h3 id="chosen-together">100 lives like yours with these {now.picked.length} changes together</h3>
      <div className="changes__key"><Legend /></div>
      <ResultOf answer={answer} again={again} />
      {owned && <p>{owned}</p>}
      {result && (
        <>
          <h4>For each thing that matters to you</h4>
          <ul className="change__list">
            {life.character.matters.map((m) => {
              const tally = result.byMatter[m];
              return (
                <li key={m}>
                  <span className="change__of">{MATTER_LABELS[m]}</span>
                  {tally ? <Result tally={tally} of="closer" /> : <span>Does not apply in any of these 100 lives.</span>}
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="change__small">They are compared with the same 100 lives without any of these changes. What each one does by itself stands on its card.</p>
    </section>
  );
}
