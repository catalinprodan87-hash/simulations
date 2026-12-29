/* The neighbourhood behind the game. three.js comes with the 3D map only; when that file does not load, the flat map takes its place. */
import { Suspense, lazy, useEffect, useState } from 'react';
import { FlatMap } from '../../scene/FlatMap';
import { PLACE_NAMES, type PlaceId } from '../../life/numbers';
import type { LifeMapProps } from '../../scene/props';
import { Fallback } from '../Fallback';

const loadMap = () => import('../../scene/LifeMap');
const LifeMap = lazy(loadMap);

/** Fetch the 3D map ahead of time. If it does not load, that is dealt with where the map is shown. */
export const prepareMap = () => void loadMap().catch(() => {});

const loading = <p className="game__loading">Loading the map…</p>;

type Props = Omit<LifeMapProps, 'place'> & {
  /** The neighbourhood to show. */
  home: PlaceId;
  /** Its map, when there is one. */
  place?: LifeMapProps['place'];
};

export function MapStage({ home, place, ...rest }: Props) {
  // Building the town takes a moment in which nothing can be pressed: the year is painted first.
  const [painted, setPainted] = useState(false);
  useEffect(() => {
    let timer = 0;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => setPainted(true));
    });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);
  if (!place) {
    // The life goes on without a map: what the home on it opens stays within reach.
    return (
      <div className="game__nomap" style={{ paddingTop: rest.insets.top, paddingRight: rest.insets.right, paddingBottom: rest.insets.bottom, paddingLeft: rest.insets.left }}>
        <p>There is no map of {PLACE_NAMES[home]} to show.</p>
        <button type="button" className="game__other" onClick={rest.onHome}>Your home and money</button>
      </div>
    );
  }
  if (!painted) return loading;
  const props: LifeMapProps = { place, ...rest };
  return (
    <Fallback instead={<FlatMap {...props} />}>
      <Suspense fallback={loading}>
        <LifeMap {...props} />
      </Suspense>
    </Fallback>
  );
}
