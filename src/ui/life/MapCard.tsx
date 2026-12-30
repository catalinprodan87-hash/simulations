/* What a tap on the map opens: a news item, or the home with the money of a month. */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { called } from '../../life/peopleWords';
import type { Character, CityThing, LifeView, Names, YearRecord } from '../../life/types';
import { describe } from '../../life/meters';
import { PLACE_NAMES } from '../../life/numbers';
import { numbers } from '../../life/words';
import { ConfidenceChip } from '../ConfidenceChip';
import { WhereButton } from './Events';
import type { Opened, ScreenProps } from './Game';
import { household, monthTable, otherIncome, whereItGoes } from './lifeWords';
import { moneyRefs } from './meterRefs';
import { PersonCard } from './PersonCard';

type Props = Pick<ScreenProps, 'simId' | 'sim' | 'future' | 'onWhere'> & { opened: Opened; /** Every year from 2026 to the one on show. */ lived: LifeView[]; records: YearRecord[]; character: Character; names: Names; /** Shown in a dialog, which has a title of its own and has the focus already. */ inDialog?: boolean };

export function MapCard({ opened, lived, records, character, names, inDialog, ...rest }: Props) {
  const view = lived[lived.length - 1];
  const title = useRef<HTMLHeadingElement>(null);
  const id = opened === 'home' ? 'home' : 'person' in opened ? opened.person : opened.thing.id;
  useEffect(() => {
    if (!inDialog) title.current?.focus({ preventScroll: true });
  }, [id, inDialog]);
  const Title = inDialog ? 'h4' : 'h2';
  const name = opened === 'home' ? `${view.abroad ? 'The home you left' : 'Your home'} in ${PLACE_NAMES[view.home.place]}` : 'person' in opened ? called(opened.person, view.people, names) : opened.thing.label;
  return (
    <div className="mapcard">
      <Title className="game__h2" tabIndex={-1} ref={title}>{name}</Title>
      {opened === 'home' ? <Home lived={lived} character={character} {...rest} /> : 'person' in opened ? <PersonCard simId={rest.simId} id={opened.person} records={records} names={names} /> : <Thing thing={opened.thing} {...rest} />}
    </div>
  );
}

function Thing({ thing, simId, sim, future }: Omit<Props, 'opened' | 'lived' | 'records' | 'character' | 'names'> & { thing: CityThing }) {
  const { headline } = thing;
  const world = sim.manifest.futures.find((f) => f.id === future)?.title ?? future;
  return (
    <>
      <p className="mapcard__news"><strong>{headline.title}</strong></p>
      <p>{headline.blurb}</p>
      <p className="mapcard__meta">
        <span>{headline.year}, Bucharest</span> {headline.year > sim.manifest.firstYear && <ConfidenceChip confidence="speculative" />}
      </p>
      <p className="game__small">A news item of {world}, written to fit that future’s numbers. It stands at an example spot on the map.</p>
      <Link className="game__link" to={`/sim/${simId}/explore?future=${future}&year=${headline.year}&level=bucharest`}>
        Explore Bucharest in {headline.year}
      </Link>
    </>
  );
}

const euros = (v: number) => `€${Math.abs(v).toLocaleString('en-GB')}`;

function Home({ lived, character, onWhere }: Omit<Props, 'opened' | 'names' | 'records'>) {
  const view = lived[lived.length - 1];
  const m = monthTable(view);
  const traced = moneyRefs(lived, character);
  const { main, detail } = describe('home', view);
  const saved = describe('money', view).detail;
  const parts = [m.own, m.partner, m.other].filter((v) => v !== 0).length;
  const goes = whereItGoes(view);
  const { children, study, help, maintenance } = m.inside;
  const split = [children, study, help, maintenance].some((v) => v !== 0);
  return (
    <>
      <p>
        {view.abroad ? `You live abroad ${household(view)}. The money below is of your life there. ` : ''}
        {main}. {detail}.{view.abroad || (view.home.tenure === 'parents' && !view.home.wasParents) ? '' : ` You live there ${household(view)}.`}
      </p>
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

/** A cost as it leaves the month; one below zero comes in. */
const out = (v: number) => `${v < 0 ? '+' : '−'}${euros(v)}`;

const Row = ({ name, value, sum }: { name: string; value: string; sum?: boolean }) => (
  <tr className={sum ? 'month__sum' : undefined}>
    <th scope="row">{name}</th>
    <td>{value}</td>
  </tr>
);
