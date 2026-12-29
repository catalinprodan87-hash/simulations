/* The neighbourhood behind the game. three.js comes with the 3D map only; when that file does not load, the flat map takes its place. */
import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { FlatMap } from '../../scene/FlatMap';
import type { LifeMapProps } from '../../scene/props';

const loadMap = () => import('../../scene/LifeMap');
const LifeMap = lazy(loadMap);

/** Fetch the 3D map ahead of time. If it does not load, that is dealt with where the map is shown. */
export const prepareMap = () => void loadMap().catch(() => {});

class OrFlat extends Component<{ flat: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? this.props.flat : this.props.children;
  }
}

const loading = <p className="game__loading">Loading the map…</p>;

export function MapStage(props: LifeMapProps) {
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
  if (!painted) return loading;
  return (
    <OrFlat flat={<FlatMap {...props} />}>
      <Suspense fallback={loading}>
        <LifeMap {...props} />
      </Suspense>
    </OrFlat>
  );
}
