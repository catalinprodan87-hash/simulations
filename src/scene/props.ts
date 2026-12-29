import type { Place } from '../data/schema';
import type { CityThing, MapInput } from '../life/types';

/** Pixels of the map that something else covers: the bar on top, the sheet below or beside it. */
export type Insets = { top: number; right: number; bottom: number; left: number };

/** The 3D map and the flat map take the same props, so a screen can swap one for the other. */
export type LifeMapProps = {
  place: Place;
  input: MapInput;
  insets: Insets;
  focus?: 'home' | 'area' | { thing: string };
  onThing: (thing: CityThing) => void;
  onHome: () => void;
};
