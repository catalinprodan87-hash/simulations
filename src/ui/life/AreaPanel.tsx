/* What an area of the life opens: how it stands this year, what luck may bring in it, then every change that belongs to it. */
import type { ReactNode } from 'react';
import { AREA_NAMES, type Area } from '../../life/areas';
import type { Character, LifeContext, LifeView, Names, PersonId, YearRecord } from '../../life/types';
import type { LifeSession } from '../../life/session';
import { Chances } from './Chances';
import { CityWay } from './CityView';
import { WhereButton } from './Events';
import { monthTable } from './lifeWords';
import { HomeFacts, homeName } from './MapCard';
import { Meters } from './Meter';
import { meterRefs } from './meterRefs';
import { MoneyPanel } from './MoneyPanel';
import { MoodLine } from './MoodLine';
import { People } from './People';
import { WORK_PHRASES } from './Summary';
import type { WhereAsked } from './Where';

type Props = {
  area: Area;
  lived: LifeView[];
  /** Every year from 2026 to the one on show. */
  records: YearRecord[];
  /** This year without any change. */
  without: LifeView;
  character: Character;
  names: Names;
  session: LifeSession;
  /** The simulation and the numbers of the future they live in: for the plan for saving. */
  simId: string;
  ctx: LifeContext;
  onWhere: (asked: WhereAsked) => void;
  onPerson: (id: PersonId) => void;
  onCity: () => void;
  /** The changes, or what was changed when looking back. */
  children: ReactNode;
};

export function AreaPanel(props: Props) {
  const { area, session, ctx, onWhere, children } = props;
  return (
    <>
      <section className="area" aria-labelledby="area-title">
        <h2 className="game__h2" id="area-title" tabIndex={-1}>{AREA_NAMES[area]}</h2>
        <Facts {...props} />
        {/* Looking back, the year ahead is one that has been lived. */}
        {session.life && session.looking === undefined && <Chances area={area} life={session.life} ctx={ctx} choices={session.choices} year={session.year} onWhere={onWhere} />}
      </section>
      {children}
    </>
  );
}

function Facts({ area, lived, records, without, character, names, session, simId, ctx, onWhere, onPerson, onCity }: Props) {
  const view = lived[lived.length - 1];
  const meters = { lived, character, onWhere };
  switch (area) {
    case 'money':
      return <MoneyPanel {...{ lived, records, character, names, session, onWhere, simId, ctx }} />;
    case 'work': {
      const { status, kind, fourDay, remote, side } = view.work;
      const how = [fourDay && 'You work four days a week.', remote && 'You work from home part of the week.', side && 'You have a small business on the side.'].filter(Boolean).join(' ');
      return (
        <>
          {status === 'working' && kind && <h3 className="area__name">You {WORK_PHRASES[kind]}{view.abroad ? ' abroad' : ''}</h3>}
          <Meters label="Your work" matters={['work']} {...meters} />
          {how && <p>{how}</p>}
        </>
      );
    }
    case 'family':
      return <People records={records} names={names} onPerson={onPerson} />;
    case 'home': {
      const { home, energy } = monthTable(view);
      return (
        <>
          <h3 className="area__name">{homeName(view)}</h3>
          <HomeFacts view={view} />
          {(home !== 0 || energy !== 0) && <p>{view.abroad ? 'Abroad, housing' : 'Housing'} costs {amount(home)} a month and energy {amount(energy)}.</p>}
          <WhereButton about="Your home" onClick={() => onWhere({ title: homeName(view), ...meterRefs('home', lived, character) })} />
          <CityWay view={view} without={without} onCity={onCity} />
        </>
      );
    }
    case 'you':
      return (
        <>
          <Meters label="How you are" matters={['health', 'time', 'family', 'friends']} {...meters} />
          <MoodLine records={records} />
        </>
      );
  }
}

const amount = (v: number) => `€${Math.abs(v).toLocaleString('en-GB')}`;
