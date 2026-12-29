import type { Place } from '../data/schema';
import type { CityThing, MapInput } from '../life/types';

export type LifeMapProps = {
  place: Place;
  input: MapInput;
  /** Pixels of the map covered by the page on each side. */
  insets: { top: number; right: number; bottom: number; left: number };
  focus?: 'home' | 'area' | { thing: string };
  onThing: (thing: CityThing) => void;
  onHome: () => void;
};

/** Stand-in until the 3D neighbourhood is merged. */
export default function LifeMap({ input, onThing, onHome }: LifeMapProps) {
  return (
    <div className="lifemap">
      <button type="button" onClick={onHome}>Your home</button>
      {input.things.map((t) => (
        <button key={t.id} type="button" onClick={() => onThing(t)}>{t.label}</button>
      ))}
    </div>
  );
}
