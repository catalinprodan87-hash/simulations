/* What a tap on the map opens: a news item, or the home with the money of a month. */
import { Link } from 'react-router-dom';
import { called } from '../../life/peopleWords';
import type { Character, CityThing, LifeContext, LifeView, Names, YearRecord } from '../../life/types';
import { describe } from '../../life/meters';
import { PLACE_NAMES } from '../../life/numbers';
import { ConfidenceChip } from '../ConfidenceChip';
import { worldTone } from '../tone';
import { worldName } from '../worldName';
import type { OnMap, ScreenProps } from './Game';
import { household } from './lifeWords';
import { MoneyPanel } from './MoneyPanel';
import { PersonCard } from './PersonCard';

type Props = Pick<ScreenProps, 'simId' | 'sim' | 'future' | 'drawn' | 'session' | 'onWhere'> & { opened: OnMap; /** Every year from 2026 to the one on show. */ lived: LifeView[]; records: YearRecord[]; character: Character; names: Names; /** Of the future they live in: with it the reader can plan what to save. */ ctx?: LifeContext; /** Shown in a dialog, which has a title of its own and has the focus already. */ inDialog?: boolean };

export function MapCard({ opened, lived, records, character, names, inDialog, session, onWhere, ctx, ...rest }: Props) {
  const view = lived[lived.length - 1];
  const Title = inDialog ? 'h4' : 'h2';
  const name = opened === 'home' ? homeName(view) : 'person' in opened ? called(opened.person, view.people, names) : opened.thing.label;
  return (
    <div className="mapcard" data-tone={inDialog ? worldTone(rest.sim.manifest.futures, rest.future) : undefined}>
      <Title className="game__h2" tabIndex={-1}>{name}</Title>
      {opened === 'home' ? (
        <>
          <HomeFacts view={view} />
          <MoneyPanel {...{ lived, records, character, names, session, onWhere, ctx }} simId={rest.simId} level={inDialog ? 5 : 3} />
        </>
      ) : 'person' in opened ? <PersonCard simId={rest.simId} id={opened.person} records={records} names={names} onWhere={onWhere} /> : <Thing thing={opened.thing} {...rest} />}
    </div>
  );
}

function Thing({ thing, simId, sim, future: lived, drawn }: Pick<Props, 'simId' | 'sim' | 'future' | 'drawn'> & { thing: CityThing }) {
  const { headline } = thing;
  // In a drawn world: the future whose news were told in that year.
  const future = drawn ? drawn.told[headline.year - sim.manifest.firstYear].future : lived;
  const world = worldName(sim.manifest.futures, future);
  return (
    <>
      <p className="mapcard__news"><strong>{headline.title}</strong></p>
      <p>{headline.blurb}</p>
      <p className="mapcard__meta">
        <span>{headline.year}, Bucharest</span> {headline.year > sim.manifest.firstYear && <ConfidenceChip confidence="speculative" />}
      </p>
      <p className="game__small">A news item of {world}, written to fit that future’s numbers. It stands at an example spot on the map.</p>
      <Link className="game__link" to={`/sim/${simId}/explore?future=${future}&year=${headline.year}&level=bucharest`}>
        Explore Bucharest in {headline.year}{drawn && ` in ${world}`}
      </Link>
    </>
  );
}

/** The home in words: whose it is, what it takes of the income, and who lives there. */
export function HomeFacts({ view }: { view: LifeView }) {
  const { main, detail } = describe('home', view);
  return (
    <p>
      {view.abroad ? `You live abroad ${household(view)}. ` : ''}
      {main}. {detail}.{view.abroad || (view.home.tenure === 'parents' && !view.home.wasParents) ? '' : ` You live there ${household(view)}.`}
    </p>
  );
}

export const homeName = (view: LifeView) => `${view.abroad ? 'The home you left' : 'Your home'} in ${PLACE_NAMES[view.home.place]}`;
