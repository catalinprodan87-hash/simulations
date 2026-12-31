import type { Place } from '../data/schema';
import type { City, FutureId, Year } from '../data/schema';
import type { PlaceId } from '../life/numbers';
import type { CityThing, MapInput, PersonId } from '../life/types';

/** Pixels of the map that something else covers: the bar on top, the sheet below or beside it. */
export type Insets = { top: number; right: number; bottom: number; left: number };

/**
 * What mapInput gives and the maps take. `without` is there when the life without changes has another home in the same
 * neighbourhood, or lives abroad: the map draws it. When that home is in another neighbourhood it is not on this map,
 * so `without` is left out and `withoutPlace` names the neighbourhood: the map's description says it, and the screen can.
 */
export type MapYear = MapInput & { withoutPlace?: PlaceId };

/** The 3D map and the flat map take the same props, so a screen can swap one for the other. */
export type LifeMapProps = {
  /** The neighbourhood of `input.view.home.place`. Another one may be given at any time: the old one is freed. */
  place: Place;
  input: MapYear;
  insets: Insets;
  focus?: 'home' | 'area' | { thing: string };
  onThing: (thing: CityThing) => void;
  onHome: () => void;
  /** Someone who lives with the reader was tapped. */
  onPerson: (id: PersonId) => void;
  /** The reader themselves, or their way to work, was tapped. Left out where these are plain words. */
  onArea?: (area: 'you' | 'work') => void;
  /** Shows nothing but the map. Left out where that is not offered. */
  onMapOnly?: () => void;
};

/**
 * The flat map of the whole city (CityMap.tsx), with its key and the same facts in words below or beside it.
 * It fills the width it is given and is as high as it needs to be; it scrolls with the page.
 */
export type CityMapProps = {
  city: City;
  /** Metro lines are drawn from the year they open in this future; those opening in this very year are marked as new. */
  year: Year;
  future: FutureId;
  tone: 0 | 1 | 2 | 3;
  /** The neighbourhood of the home. */
  home: PlaceId;
  /** Lives abroad: the home is then the one left behind. */
  abroad?: boolean;
  /** Where the home would be without any changes. Shown only when it is another neighbourhood than `home`. */
  without?: PlaceId;
  /** A tap on a neighbourhood, on the map or in the list. */
  onPlace: (place: PlaceId) => void;
};
