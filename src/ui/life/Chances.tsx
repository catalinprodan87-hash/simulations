/*
 * "Your chances this year": what luck may bring in the year ahead, in the area it belongs to. Folded, with its name on the outside: not
 * everybody wants to know how likely an illness or a separation is. The chance of dying is never told beforehand.
 */
import { useMemo } from 'react';
import type { Area } from '../../life/areas';
import { oddsNow, type Odds } from '../../life/engine';
import type { Choices, Life, LifeContext } from '../../life/types';
import type { Year } from '../../data/years';
import { WhyButton } from './Why';
import type { WhereAsked } from './Where';
import { aboutOdds, tellWhy } from './whyWords';
import './Chances.css';

const AREA_OF_ODDS: Record<Odds['id'], Area> = { loseJob: 'work', findJob: 'work', partnerLosesJob: 'work', ill: 'you', separate: 'family' };

type Props = { area: Area; life: Life; ctx: LifeContext; choices: Choices; /** The year being lived. */ year: Year; onWhere: (asked: WhereAsked) => void };

export function Chances({ area, life, ctx, choices, year, onWhere }: Props) {
  const odds = useMemo(() => oddsNow(life, ctx, choices, year).filter((o) => AREA_OF_ODDS[o.id] === area), [area, life, ctx, choices, year]);
  if (odds.length === 0) return null;
  return (
    <details className="chances">
      <summary>
        <h3 className="chances__title">Your chances this year</h3>{' '}
        <span className="chances__of">{odds.map((o) => o.name).join(' · ')}</span>
      </summary>
      <p className="chances__small">For people like you, before any change you choose this year. A chance says how often it happens in a group, not what will happen to you.</p>
      <ul role="list">
        {odds.map(({ id, name, why }) => {
          const about = aboutOdds(id);
          const { usual, own } = tellWhy(why, about, 'in the year ahead');
          return (
            <li key={id}>
              <h4>{name}</h4>
              {own && <p className="chances__own">{own}</p>}
              <p>{usual}</p>
              <WhyButton asked={[{ title: name, why, about, year, ahead: true }]} about={name} onWhere={onWhere} />
            </li>
          );
        })}
      </ul>
    </details>
  );
}
