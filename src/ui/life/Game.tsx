/*
 * A life being lived. There is one map from 2026 to 2040, which follows the reader from one neighbourhood to another: behind the
 * year screen it fills the window, on the 2040 page it takes a part of it.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { loadPlace } from '../../data/load';
import { FIRST_YEAR, type FutureId, type Place, type Year } from '../../data/schema';
import { createLivesClient, type LivesClient } from '../../life/livesClient';
import { liveTo } from '../../life/engine';
import { isMove, placeOf, type MoveId, type PlaceId } from '../../life/numbers';
import type { LifeSession } from '../../life/session';
import type { CityThing, Life, PersonId, YearRecord } from '../../life/types';
import { mapInput } from '../../scene/mapInput';
import type { Insets } from '../../scene/props';
import { AndIfView, type AndIfFill } from './AndIf';
import { useMedia } from '../media';
import { futureTone } from '../tone';
import { CityView } from './CityView';
import { EndScreen } from './EndScreen';
import type { Loaded } from './LifeScreen';
import { MapStage } from './MapStage';
import type { Aloud } from './ReadAloud';
import { Where, type WhereAsked } from './Where';
import { YearScreen } from './YearScreen';
import './Game.css';

/** What was tapped on the map. */
export type Opened = { thing: CityThing } | { person: PersonId } | 'home';

export type ScreenProps = Loaded & {
  simId: string;
  life: Life;
  future: FutureId;
  session: LifeSession;
  heading: RefObject<HTMLHeadingElement>;
  client?: LivesClient;
  /** Every year lived so far, from 2026. */
  records: YearRecord[];
  /** The same years without any change; the same list when nothing was changed. */
  without: YearRecord[];
  opened?: Opened;
  onClose: () => void;
  /** Opens the card of someone close. */
  onPerson: (id: PersonId) => void;
  onWhere: (asked: WhereAsked) => void;
  /** Opens the map of the whole city. */
  onCity: () => void;
  /** Opens "And if?", filled in as far as the reader's own words said. */
  onAndIf: (fill?: AndIfFill) => void;
  aloud: Aloud;
};

/** A move picked on the map of the city: its card is shown among the changes of that year. */
export type Shown = { id: MoveId; year: Year };

type Props = Loaded & Pick<ScreenProps, 'simId' | 'life' | 'future' | 'session' | 'heading'>;
const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
/** On a phone the block with the year stands on the lower edge of the map. */
const UNDER_YEAR: Insets = { ...NO_INSETS, bottom: 56 };

/** The map of the neighbourhood wanted. Until it is here `place` is the one before, which is not to be shown as this one. */
function useHomeMap(simId: string, wanted: PlaceId) {
  const [{ place, failed }, setMap] = useState<{ place?: Place; failed?: PlaceId }>({});
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setMap((m) => (m.failed ? { place: m.place } : m));
    loadPlace(simId, wanted).then(
      (p) => live && setMap({ place: p }),
      (e: unknown) => {
        console.warn(e);
        if (live) setMap((m) => ({ ...m, failed: wanted }));
      },
    );
    return () => {
      live = false;
    };
  }, [simId, wanted, tries]);
  return { place, failed: failed === wanted, again: useCallback(() => setTries((n) => n + 1), []) };
}

export function Game({ simId, sim, bundle, contexts, life, future, session, heading }: Props) {
  const ctx = contexts[future];
  const { year, choices, stage } = session;
  const end = stage === 'end';
  const shown = session.looking ?? year;

  const [client, setClient] = useState<LivesClient>();
  useEffect(() => {
    const c = createLivesClient(sim, bundle.life);
    setClient(c);
    return () => c.dispose();
  }, [sim, bundle.life]);

  const records = useMemo(() => liveTo(life, ctx, choices, year), [life, ctx, choices, year]);
  const changed = records.some((r) => r.action);
  const without = useMemo(() => (changed ? liveTo(life, ctx, {}, year) : records), [changed, life, ctx, year, records]);

  const [opened, setOpened] = useState<Opened>();
  const [where, setWhere] = useState<WhereAsked>();
  const [insets, setInsets] = useState<Insets>(NO_INSETS);
  const [covered, setCovered] = useState(false);
  const beside = useMedia('(min-width: 768px)');
  const onClose = useCallback(() => setOpened(undefined), []);
  const onPerson = useCallback((person: PersonId) => setOpened({ person }), []);
  // Read aloud stays on from year to year and on 2040, until the reader leaves the life.
  const aloud = useState(false);
  // Another year has other things on its map.
  useEffect(() => setOpened(undefined), [shown, life, future]);

  const at = shown - FIRST_YEAR;
  const tone = futureTone(sim.manifest.futures, future);
  const input = useMemo(
    () => mapInput({ sim, things: bundle.things, tone, future, names: session.names, view: records[at].view, ...(changed ? { without: without[at].view } : {}) }),
    [sim, bundle.things, tone, future, session.names, records, without, changed, at],
  );
  // The neighbourhood they live in that year; abroad, the one they left.
  const home = input.view.home.place;
  const map = useHomeMap(simId, home);
  // A map goes with the year it was drawn for, so the one before keeps its own until it is replaced.
  const drawn = useRef(input);
  if (map.place?.id === home) drawn.current = input;
  // The map of a chosen move is fetched ahead of the year it is for.
  const next = choices[year];
  useEffect(() => {
    if (next && isMove(next)) loadPlace(simId, placeOf(next)).catch(() => {});
  }, [simId, next]);

  const [city, setCity] = useState(false);
  const [andIf, setAndIf] = useState<AndIfFill>();
  const onAndIf = useCallback((fill: AndIfFill = {}) => setAndIf(fill), []);
  // It belongs to the life and the year it was opened in.
  useEffect(() => setAndIf(undefined), [shown, stage, life, future]);
  const [sent, setSent] = useState<Shown>();
  // It has been shown: coming back to the page later must not go there again.
  useEffect(() => setSent(undefined), [opened, shown, life, future]);
  const focus = useMemo(() => (typeof opened === 'object' && 'thing' in opened ? { thing: opened.thing.id } : ('home' as const)), [opened]);

  const screen: ScreenProps = { simId, sim, bundle, contexts, life, future, session, heading, client, records, without, opened, onClose, onPerson, onWhere: setWhere, onCity: () => setCity(true), onAndIf, aloud };
  return (
    <main className={`game${end ? ' game--end' : ''}`} data-tone={tone}>
      {end ? <EndScreen {...screen} /> : <YearScreen {...screen} asking={where !== undefined || city || andIf !== undefined} show={sent} onInsets={setInsets} onCover={setCovered} />}
      <div className="game__map" key="map" {...(covered && !end ? { inert: '' } : {})}>
        <MapStage
          home={home}
          place={map.place}
          failed={map.failed}
          onAgain={map.again}
          input={drawn.current}
          insets={!end ? insets : beside ? NO_INSETS : UNDER_YEAR}
          focus={focus}
          onThing={(thing) => setOpened({ thing })}
          onHome={() => setOpened('home')}
          onPerson={onPerson}
        />
      </div>
      {city && (
        <CityView
          {...screen} tone={tone} year={shown} view={input.view} withoutPlace={input.withoutPlace}
          choosing={!end && session.looking === undefined}
          onMove={(id) => {
            setCity(false);
            setSent({ id, year: shown });
          }}
          onClose={() => setCity(false)}
        />
      )}
      {andIf && client && (
        <AndIfView
          sim={sim} client={client} contexts={contexts} life={life} future={future} choices={choices} fill={andIf}
          // From 2040 the 100 lives go on from 2026, and the reader's own life with it can be shown.
          now={end ? FIRST_YEAR : year} own={end ? records : undefined} names={session.names} lived={(end ? records.slice(0, 1) : records).map((r) => r.view)}
          onWhere={setWhere} onClose={() => setAndIf(undefined)}
        />
      )}
      {where && <Where {...where} sim={sim} numbers={ctx.numbers} future={future} year={shown} onClose={() => setWhere(undefined)} />}
    </main>
  );
}
