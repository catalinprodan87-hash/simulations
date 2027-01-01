/*
 * What the reader does with the money left: a plan for saving, with what each one comes to. People keep only a part of a plan, so an
 * amount stands with how far it lies apart between people. None of the plans is called better.
 */
import { useId } from 'react';
import { LAST_YEAR } from '../../data/years';
import { setPlan, type LifeSession } from '../../life/session';
import { SAVE_PLANS, type LifeContext, type LifeView, type SavePlan as Plan } from '../../life/types';
import { eur, percent, plain } from '../../life/words';
import { and, leftToSave, PLAN_WORDS } from './lifeWords';
import { euros, laterPlan, planEuros, planEurosWords, planExtras, planExtrasWords, plansWithLittle } from './moneyParts';

const LABELS: Record<Plan, string> = { usual: 'As usual', 0: 'Nothing', 25: 'A quarter', 50: 'Half', 75: 'Three quarters' };
const OPTIONS: readonly Plan[] = ['usual', ...SAVE_PLANS];

type Props = { simId: string; view: LifeView; ctx: LifeContext; session: LifeSession };

export function SavePlan({ simId, view, ctx, session }: Props) {
  const name = useId();
  const { year } = view;
  const { plan = 'usual' } = view.money;
  const held = plan === 'usual' ? 'you saved as usual, without a plan' : `your plan was to save ${PLAN_WORDS[plan]} of it`;
  if (year < session.year) return <p>In {year} {held}. A year already lived can’t be changed.</p>;

  const { owed, rest } = leftToSave(view);
  const later = laterPlan(session.life?.plans, year);
  const choice = (amounts: boolean) => (
    <fieldset className="money__plans">
      <legend>What you plan to save of the money left, from {year} on</legend>
      {OPTIONS.map((p) => (
        <label key={p} className="money__plan">
          <input type="radio" name={name} value={p} checked={p === plan} onChange={() => setPlan(simId, year, p)} />
          <span>
            <strong>{LABELS[p]}</strong>{' '}
            {amounts && <span className="money__amount">{planEurosWords(planEuros(view, ctx, p), p)}</span>}
            {amounts && ' '}
            {amounts && <span className="money__amount money__extras">{planExtrasWords(planExtras(view, ctx, p), p)}</span>}
          </span>
        </label>
      ))}
    </fieldset>
  );
  const little = session.life ? plansWithLittle(view, ctx, session.life.character) : [];
  const holds = `It holds until ${later ? `${later.year}, when your plan from before takes over: ${LABELS[later.plan].toLowerCase()}` : `${LAST_YEAR}, or until you change it`}.`;

  if (rest < 5) {
    return (
      <>
        <p>{owed > 0 ? `All that is left in a month of ${year} pays back what you owe, so there is nothing to save now.` : `Nothing is left in a month of ${year}, so there is nothing to save now.`}</p>
        <details className="money__more">
          <summary>Plan for later years</summary>
          {choice(false)}
          <p>A plan works in years in which money is left. {holds}</p>
        </details>
      </>
    );
  }
  return (
    <>
      {choice(true)}
      <p>Extras are going out, hobbies, holidays and whatever else is not a basic cost. What a plan gives up is compared with saving as usual.</p>
      {little.length > 0 && (
        <p>
          For an adult with less than about {eur(ctx.numbers['spare.line'].mid)} a month for extras, low mood begins about {plain(ctx.numbers['odds.low.spare.little'].mid)} times as often.
          {' '}With {little.length === OPTIONS.length ? 'every one of these plans' : and(little.map((p) => `“${LABELS[p]}”`))} {view.household.partner ? 'each of you' : 'you'} would have less than that.
        </p>
      )}
      <p>
        {holds} People keep only part of a plan: in the middle, {percent(ctx.numbers['plan.kept'].mid)} of what they plan to save is really saved.
        What is not saved goes on things beyond basic costs, such as repairs, a car or holidays, which the game does not follow.
      </p>
      {owed > 0 && <p>What you owe is paid back first, about {euros(owed)} a month. The amounts are parts of the {euros(rest)} left after that.</p>}
    </>
  );
}
