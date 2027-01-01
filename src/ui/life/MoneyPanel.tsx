/*
 * What stands first in "Money": the month line by line, what the reader does with what is left, the last twelve months, and the years.
 * The changes of the area follow below it, from the panel itself. This is the one place where the money of a year is drawn; the page of
 * 2040 shows it under the home.
 */
import { useId, type ReactNode } from 'react';
import { FIRST_YEAR, LAST_YEAR } from '../../data/years';
import type { LifeSession } from '../../life/session';
import type { Character, LifeContext, LifeView, Names, YearRecord } from '../../life/types';
import { describe } from '../../life/meters';
import { WhereButton } from './Events';
import { LastYear } from './LastYear';
import { monthTable, nearest5, otherIncome, whereItGoes } from './lifeWords';
import { childrenRefs, lastYearRefs, monthRefs, planRefs, yearsRefs, type Traced } from './meterRefs';
import { euros, childYears, plansWithLittle } from './moneyParts';
import { ChildrenCost, MoneyYears } from './MoneyYears';
import { MonthBars } from './MonthBars';
import { SavePlan } from './SavePlan';
import type { WhereAsked } from './Where';
import './Money.css';

export type MoneyPanelProps = {
  /** Every year from 2026 to the one on show. */
  lived: LifeView[];
  records: YearRecord[];
  character: Character;
  names: Names;
  session: LifeSession;
  onWhere: (asked: WhereAsked) => void;
  /** With both of these the reader can plan what to save; without them that part is left out. `ctx` is that of the future they live in. */
  simId?: string;
  ctx?: LifeContext;
  /** The level of the headings inside: one below the title of the panel. */
  level?: 3 | 5;
};

export function MoneyPanel({ lived, records, character, names, session, onWhere, simId, ctx, level = 3 }: MoneyPanelProps) {
  const view = lived[lived.length - 1];
  const { year, money } = view;
  const { flow } = records[records.length - 1];
  const { left, other } = monthTable(view);
  const goes = whereItGoes(view);
  const once = nearest5(money.oneOff ?? 0);
  const plans = simId !== undefined && ctx !== undefined && year < LAST_YEAR;
  const children = childYears(lived, names).length > 0;
  const where = (title: string, traced: () => Traced, ...first: string[]) => (
    <WhereButton about={title} onClick={() => {
      const { refs, lines } = traced();
      onWhere({ title, refs, lines: [...first, ...lines] });
    }} />
  );
  return (
    <div className="money">
      <Part>
        {view.abroad && <p>You live abroad: this is the money of your life there.</p>}
        <MonthBars view={view} names={names} />
        {goes && <p>{goes}</p>}
        {left < 0 && <p>{money.savings >= 2.5 ? 'What is missing comes out of your savings.' : 'There are no savings to pay for what is missing: people then live on less, and only what is still missing is borrowed.'}</p>}
        {other !== 0 && <p className="game__small">{otherIncome(view)}</p>}
        <p className="game__small">
          {money.bills ? 'What basic costs and energy are for is an average for Bucharest, so your own bills can differ. ' : 'You pay one amount at home, for the home, energy, food and the rest. '}
          In 2026 euros, rounded to €5. {describe('money', view).detail}.{once > 0 ? ` One-off costs in the twelve months before${flow && nearest5(flow.oneOff) !== once ? ', with what selling, buying or dividing a home cost' : ''}: ${euros(once)}, not in this table.` : ''}
        </p>
        {where(`Money in a month of ${year}`, () => monthRefs(records, character), 'What came in during 2026 is what you entered. The numbers below move it from there and set the costs.')}
      </Part>
      {plans && (
        <Part title="What you do with it" level={level}>
          <SavePlan simId={simId} view={view} ctx={ctx} session={session} />
          {where('A plan for saving', () => planRefs(view, plansWithLittle(view, ctx, character).length > 0))}
        </Part>
      )}
      {flow && (
        <Part title="The last year" level={level} folded>
          <LastYear flow={flow} year={year} />
          {where(`The twelve months before ${year}`, () => lastYearRefs(records, character))}
        </Part>
      )}
      {/* One year is no course of years: 2026 stands in the month above. */}
      {year > FIRST_YEAR && (
        <Part title="Year by year" level={level} folded>
          <MoneyYears lived={lived} />
          {where(`Money from ${FIRST_YEAR} to ${year}`, () => yearsRefs(records, character))}
        </Part>
      )}
      {children && (
        <Part title="What your children cost" level={level} folded>
          <ChildrenCost lived={lived} names={names} />
          {where('What your children cost', () => childrenRefs(records))}
        </Part>
      )}
    </div>
  );
}

/** The parts that look back are folded, so that what can be decided stays near. */
function Part({ title, level = 3, folded = false, children }: { title?: string; level?: 3 | 5; folded?: boolean; children: ReactNode }) {
  const id = useId();
  const H = `h${level}` as const;
  if (title === undefined) return <div className="money__part">{children}</div>;
  const heading = <H className="money__title" id={id}>{title}</H>;
  return (
    <section className={folded ? 'money__part money__part--folded' : 'money__part'} aria-labelledby={id}>
      {folded ? <details className="money__fold"><summary>{heading}</summary>{children}</details> : <>{heading}{children}</>}
    </section>
  );
}
