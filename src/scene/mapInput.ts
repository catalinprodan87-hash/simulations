import type { CityThingDef, FutureId, Headline, Level, SimulationData, Year } from '../data/schema';
import type { PlaceId } from '../life/numbers';
import type { CityThing, LifeView, Names } from '../life/types';
import type { MapYear } from './props';

/*
 * The mood of the map: what one year's data does to the light, the air and the windows. It is a picture of the
 * data, not a measurement, and it works the same way in every future.
 *
 * haze      Fine dust (airQualityPm25, µg/m³). 5, the WHO guideline, is clear air (0); 25, the EU's yearly limit
 *           in 2026, is the thickest haze (1); in between it follows the number in a straight line.
 * lit       Energy price (energyPriceIndex, 2026 = 100). Six in ten windows are lit in 2026; when energy costs
 *           twice as much, half as many. People save less than that in reality: this only makes the price visible.
 * heat      A Bucharest or Romania headline of that year names heat, a heatwave or the hottest summer in its title.
 *           Titles only, because many texts mention heating or heat protection in passing.
 * blackout  A Bucharest or Romania headline of that year mentions a blackout, in its title or text, also when it was
 *           a drill or a short one.
 */
const CLEAR_AIR = 5;
const THICK_AIR = 25;
const LIT_2026 = 0.6;
const HEAT = /\bheat\b|\bheatwaves?\b|\bhottest\b/i;
const BLACKOUT = /\bblackouts?\b/i;

const between = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const hazeFrom = (pm25: number) => between((pm25 - CLEAR_AIR) / (THICK_AIR - CLEAR_AIR), 0, 1);
export const litFrom = (energyIndex: number) => between((LIT_2026 * 100) / energyIndex, 0, 1);

function cityValue(sim: SimulationData, future: FutureId, indicator: string, year: Year): number {
  const series = sim.futures[future].indicators.find((s) => s.level === 'bucharest' && s.indicator === indicator);
  const point = series?.values[String(year)];
  if (!point) throw new Error(`The map needs ${indicator} for Bucharest in ${year} (${future}), and it is not in the data`);
  return point.value;
}

const near = (level: Level) => level === 'bucharest' || level === 'romania';

/** The objects that stand in a neighbourhood in a year, newest first. One without its news item in the data is left out. */
function thingsIn(headlines: Headline[], defs: CityThingDef[], future: FutureId, year: Year, place: PlaceId): CityThing[] {
  return defs
    .filter((d) => d.future === future && d.from <= year && year <= (d.to ?? Infinity) && (d.places?.includes(place) ?? true))
    .sort((a, b) => b.from - a.from)
    .flatMap((d) => {
      const h = headlines.find((x) => x.level === 'bucharest' && x.year === d.from && x.title === d.headline);
      return h ? [{ id: d.id, kind: d.kind, label: d.label, headline: { title: h.title, blurb: h.blurb, year: h.year }, isNew: d.from === year }] : [];
    });
}

const homeDiffers = (a: LifeView, b: LifeView) => a.abroad !== b.abroad || (!a.abroad && a.home.spot !== b.home.spot);

/** The life without changes, as far as this map can show it; otherwise the neighbourhood it is in. */
function elsewhere(view: LifeView, without?: LifeView): Pick<MapYear, 'without' | 'withoutPlace'> {
  if (!without || (view.abroad && without.abroad)) return {};
  if (!without.abroad && without.home.place !== view.home.place) return { withoutPlace: without.home.place };
  return homeDiffers(view, without) ? { without } : {};
}

/** Everything the map draws for one year of one life. */
export function mapInput({ sim, things, tone, future, names, view, without }: {
  sim: SimulationData;
  things: CityThingDef[];
  tone: 1 | 2 | 3;
  future: FutureId;
  names?: Names;
  view: LifeView;
  without?: LifeView;
}): MapYear {
  const { year } = view;
  const { headlines } = sim.futures[future];
  const news = headlines.filter((h) => h.year === year && near(h.level));
  return {
    future,
    tone,
    year,
    view,
    ...(names ? { names } : {}),
    ...elsewhere(view, without),
    things: thingsIn(headlines, things, future, year, view.home.place),
    mood: {
      haze: hazeFrom(cityValue(sim, future, 'airQualityPm25', year)),
      lit: litFrom(cityValue(sim, future, 'energyPriceIndex', year)),
      heat: news.some((h) => HEAT.test(h.title)),
      blackout: news.some((h) => BLACKOUT.test(`${h.title} ${h.blurb}`)),
    },
  };
}
