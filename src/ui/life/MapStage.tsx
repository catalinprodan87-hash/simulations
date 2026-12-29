/*
 * The neighbourhood behind the game. three.js comes with the 3D map only; when that file does not load, the flat map takes its place.
 * A neighbourhood whose own file does not load has no map: that is said in words, and never another one shown for it.
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { PLACE_NAMES, type PlaceId } from '../../life/numbers';
import { FlatMap } from '../../scene/FlatMap';
import type { LifeMapProps } from '../../scene/props';
import { Fallback } from '../Fallback';

const loadMap = () => import('../../scene/LifeMap');
const LifeMap = lazy(loadMap);

/** Fetch the 3D map ahead of time. If it does not load, that is dealt with where the map is shown. */
export const prepareMap = () => void loadMap().catch(() => {});

type Props = Omit<LifeMapProps, 'place'> & {
  /** The neighbourhood to show. */
  home: PlaceId;
  /** The last map that loaded. When it is another neighbourhood's it stays out of sight, ready to be redrawn. */
  place?: LifeMapProps['place'];
  /** The map of `home` did not load. */
  failed?: boolean;
  onAgain?: () => void;
};

export function MapStage({ home, place, failed = false, onAgain, ...rest }: Props) {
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
  const stage = useRef<HTMLDivElement>(null);
  const ready = place?.id === home;
  const loading = <p className="game__loading">Loading the map of {PLACE_NAMES[home]}…</p>;
  const { insets } = rest;
  /** Past what lies over the map. */
  const free = () => `${insets.top}px ${insets.right}px ${insets.bottom}px ${insets.left}px`;
  return (
    <div className="game__stage" ref={stage} tabIndex={-1}>
      {!ready && failed ? (
        <div className="game__nomap" style={{ padding: free(), scrollPadding: free() }}>
          <p role="status">The map of {PLACE_NAMES[home]} did not load.</p>
          <div className="game__nomap-buttons">
            <button type="button" className="game__other" onClick={() => {
              // The button goes away with the message.
              stage.current?.focus({ preventScroll: true });
              onAgain?.();
            }}>
              Try again
            </button>
            <button type="button" className="game__other" onClick={rest.onHome}>Your home and money</button>
          </div>
        </div>
      ) : (!ready || !painted) && loading}
      {painted && place && (
        <div className="game__drawn" data-away={!ready || undefined}>
          <Fallback instead={<FlatMap place={place} {...rest} />}>
            <Suspense fallback={ready ? loading : null}>
              <LifeMap place={place} {...rest} />
            </Suspense>
          </Fallback>
        </div>
      )}
    </div>
  );
}
