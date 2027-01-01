/*
 * The whole city in the year on show: its metro, the six neighbourhoods, the home, and where it would be without any changes. A tap
 * on a neighbourhood gives its numbers of that year and, when they can move there, the way to the card of that move. Nothing is
 * chosen here.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { loadCity } from '../../data/load';
import { FIRST_YEAR, FUTURE_IDS, LAST_YEAR, type City, type Year } from '../../data/schema';
import { optionsIn } from '../../life/actions';
import { chosenIn } from '../../life/choices';
import { PLACE_NAMES, moveId, type MoveId, type PlaceId } from '../../life/numbers';
import type { LifeView } from '../../life/types';
import { eur, plain } from '../../life/words';
import { cityTold } from '../../life/worldNews';
import { CityMap } from '../../scene/CityMap';
import { Sheet } from '../Sheet';
import type { LifeTone } from '../tone';
import { WhereButton } from './Events';
import type { ScreenProps } from './Game';
import { homeWithout } from './lifeWords';
import { placeFacts, placeRefs } from './places';

/** The way to the map of the city, and in words what else is on it: where the life without changes went on. */
export function CityWay({ view, without, onCity }: { view: LifeView; without: LifeView; onCity: () => void }) {
  const elsewhere = homeWithout(view, without);
  return (
    <div className="cityway">
      {elsewhere && <p>{elsewhere}</p>}
      <button type="button" className="game__link" onClick={onCity}>See the map of Bucharest</button>
    </div>
  );
}

type Props = Pick<ScreenProps, 'simId' | 'contexts' | 'life' | 'future' | 'drawn' | 'session' | 'onWhere'> & {
  tone: LifeTone;
  year: Year;
  view: LifeView;
  withoutPlace?: PlaceId;
  /** The year on show is the one being lived, so something can still be changed in it. */
  choosing: boolean;
  onMove: (id: MoveId) => void;
  onClose: () => void;
};

export function CityView(props: Props) {
  const { simId, future, drawn, tone, year, view, withoutPlace, onClose } = props;
  const [city, setCity] = useState<City>();
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    loadCity(simId).then(
      (c) => live && setCity(c),
      (e: unknown) => {
        console.warn(e);
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [simId, tries]);

  // In a drawn world each line opens in the year its news was told; the map then finds it in any future.
  const map = useMemo(() => city && (drawn ? cityTold(city, drawn.told) : city), [city, drawn]);

  const [place, setPlace] = useState<PlaceId>();
  const box = useRef<HTMLDivElement>(null);
  /** What was tapped: going back to the map goes back to it. */
  const from = useRef<HTMLElement | null>(null);
  const shown = useRef(place);
  useEffect(() => {
    if (shown.current === place) return;
    shown.current = place;
    if (place === undefined) from.current?.focus();
    else box.current?.querySelector<HTMLElement>('.cityplace__name')?.focus();
  }, [place]);

  return (
    <Sheet title={`Bucharest in ${year}`} onClose={onClose}>
      <div className="cityview" ref={box} tabIndex={-1}>
        {map ? (
          <div hidden={place !== undefined}>
            <p className="cityview__how">Press a neighbourhood for its numbers.</p>
            <CityMap
              city={map} year={year} future={future === 'drawn' ? FUTURE_IDS[0] : future} tone={tone} home={view.home.place} abroad={view.abroad} without={withoutPlace}
              onPlace={(p) => {
                from.current = document.activeElement as HTMLElement | null;
                setPlace(p);
              }}
            />
          </div>
        ) : failed ? (
          <>
            <p role="status">The map of Bucharest did not load.</p>
            <button type="button" className="game__other" onClick={() => {
              // The button goes away with the message.
              box.current?.focus();
              setTries(tries + 1);
            }}>
              Try again
            </button>
          </>
        ) : (
          <p role="status">Loading the map of Bucharest…</p>
        )}
        {place && <PlaceNow {...props} place={place} onBack={() => setPlace(undefined)} />}
      </div>
    </Sheet>
  );
}

/** One neighbourhood in the year on show. */
function PlaceNow({ place, contexts, life, future, session, year, view, withoutPlace, choosing, onWhere, onMove, onBack }: Props & { place: PlaceId; onBack: () => void }) {
  const ctx = contexts[future];
  const facts = placeFacts(ctx, year).find((f) => f.id === place)!;
  const name = PLACE_NAMES[place];
  const i = year - FIRST_YEAR;
  const { choices } = session;
  const here = place === view.home.place;
  const option = useMemo(
    () => (choosing && year < LAST_YEAR && !here ? optionsIn(life, ctx, choices, year).find((o) => o.id === moveId(place)) : undefined),
    [choosing, year, here, life, ctx, choices, place],
  );
  const role = here ? (view.abroad ? 'You lived here before you moved abroad.' : 'You live here.') : place === withoutPlace ? 'Without your changes you would live here.' : undefined;
  return (
    <div className="cityplace">
      <h4 className="cityplace__name game__h2" tabIndex={-1}>{name}</h4>
      <p>{facts.where}.{role && <>{' '}<strong>{role}</strong></>}</p>
      <dl>
        <div><dt>Usual rent</dt><dd>{facts.rent}</dd></div>
        <div><dt>Usual price</dt><dd>{facts.price}</dd></div>
        <div><dt>Trip to work</dt><dd>{facts.trip}</dd></div>
      </dl>
      <p className="game__small">
        For a two-room flat advertised there, in 2026 euros. {facts.note && `${facts.note} `}The trip is an average, each way. In the whole city the
        average rent in {year} is {eur(ctx.world.rent[i])} a month and the trip takes {plain(ctx.world.commuteMinutes[i])} minutes.
      </p>
      <WhereButton about={name} onClick={() => onWhere({ title: `${name} in ${year}`, refs: placeRefs(place) })} />
      {option && (option.possible || option.chosen ? (
        <div className="cityplace__move">
          <p>{option.chosen ? `You chose to move to ${name}.${option.possible ? '' : ` As things stand it is not possible: ${option.reason}`}` : `You can move to ${name} this year. ${chosenIn(choices, year).length > 0 ? 'It would be one more change.' : 'Nothing is chosen yet.'}`}</p>
          <button type="button" className="game__other" onClick={() => onMove(moveId(place))}>See the move to {name}</button>
        </div>
      ) : (
        <div className="cityplace__move">
          <p>Moving to {name} is not possible this year: {option.reason} {option.saving}</p>
          {!!option.reasonRefs?.length && (
            <WhereButton about={`why moving to ${name} is not possible`} onClick={() => onWhere({ title: `Move to ${name}`, refs: option.reasonRefs! })} />
          )}
        </div>
      ))}
      <button type="button" className="game__go" onClick={onBack}>Back to the map</button>
    </div>
  );
}
