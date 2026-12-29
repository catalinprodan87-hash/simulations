/*
 * A life being lived. The map stays the same one from 2026 to 2040, so it is built once: behind the year screen it fills
 * the window, on the 2040 page it takes a part of it.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { loadPlace } from '../../data/load';
import { FIRST_YEAR, type FutureId } from '../../data/schema';
import { createLivesClient, type LivesClient } from '../../life/livesClient';
import { liveTo } from '../../life/engine';
import type { LifeSession } from '../../life/session';
import type { CityThing, Life, YearRecord } from '../../life/types';
import { mapInput } from '../../scene/mapInput';
import type { Insets } from '../../scene/props';
import { useMedia } from '../media';
import { futureTone } from '../tone';
import { EndScreen } from './EndScreen';
import type { Loaded } from './LifeScreen';
import { MapStage } from './MapStage';
import { Where, type WhereAsked } from './Where';
import { YearScreen } from './YearScreen';
import './Game.css';

/** What was tapped on the map. */
export type Opened = { thing: CityThing } | 'home';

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
  onWhere: (asked: WhereAsked) => void;
};

type Props = Loaded & Pick<ScreenProps, 'simId' | 'life' | 'future' | 'session' | 'heading'>;
const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
/** On a phone the block with the year stands on the lower edge of the map. */
const UNDER_YEAR: Insets = { ...NO_INSETS, bottom: 56 };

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
  // Another year has other things on its map.
  useEffect(() => setOpened(undefined), [shown, life, future]);

  const at = shown - FIRST_YEAR;
  const tone = futureTone(sim.manifest.futures, future);
  const input = useMemo(
    () => mapInput({ sim, things: bundle.things, tone, future, view: records[at].view, ...(changed ? { without: without[at].view } : {}) }),
    [sim, bundle.things, tone, future, records, without, changed, at],
  );
  // After a move to another neighbourhood the map stays as it was until the new one is here.
  const [place, setPlace] = useState(bundle.place);
  const wanted = input.view.home.place;
  useEffect(() => {
    let live = true;
    loadPlace(simId, wanted).then((p) => live && setPlace(p), (e: unknown) => console.warn(e));
    return () => {
      live = false;
    };
  }, [simId, wanted]);
  const drawn = useRef(input);
  if (place.id === wanted) drawn.current = input;
  const focus = useMemo(() => (opened && opened !== 'home' ? { thing: opened.thing.id } : ('home' as const)), [opened]);

  const screen: ScreenProps = { simId, sim, bundle, contexts, life, future, session, heading, client, records, without, opened, onClose, onWhere: setWhere };
  return (
    <main className={`game${end ? ' game--end' : ''}`} data-tone={tone}>
      {end ? <EndScreen {...screen} /> : <YearScreen {...screen} asking={where !== undefined} onInsets={setInsets} onCover={setCovered} />}
      <div className="game__map" key="map" {...(covered && !end ? { inert: '' } : {})}>
        <MapStage
          place={place}
          input={drawn.current}
          insets={!end ? insets : beside ? NO_INSETS : UNDER_YEAR}
          focus={focus}
          onThing={(thing) => setOpened({ thing })}
          onHome={() => setOpened('home')}
        />
      </div>
      {where && <Where {...where} sim={sim} numbers={ctx.numbers} future={future} year={shown} onClose={() => setWhere(undefined)} />}
    </main>
  );
}
