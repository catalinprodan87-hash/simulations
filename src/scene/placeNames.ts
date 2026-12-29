import type { PlaceId } from '../life/numbers';
import type { LifeView } from '../life/types';

/** What the six neighbourhoods are called. The data check keeps their files to the same names. */
export const PLACE_NAMES: Record<PlaceId, string> = {
  aviatiei: 'Aviației',
  obor: 'Obor',
  titan: 'Titan',
  berceni: 'Berceni',
  rahova: 'Rahova',
  'drumul-taberei': 'Drumul Taberei',
};

/** Where a life has its home. Before a life could choose, everyone lived in Titan. */
export const placeOf = (view: LifeView): PlaceId => (view.home as { place?: PlaceId }).place ?? 'titan';
