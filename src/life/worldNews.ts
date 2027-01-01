/*
 * What is told of a drawn world: the news of each year, the recessions and energy crises, and any number of the city in it. The
 * news were written for the three written futures. One draw for the whole life, with the shares of the year, says which future's
 * news are told that year, and of these:
 *   - nothing is told twice (the same title);
 *   - an item is left out when a figure in it is more than a tenth away from the same number in this world (FAR). The figures are found by
 *     looking them up in the future's own data for that year, where they came from;
 *   - an item that says the economy shrinks is left out when it grows here that year, and the other way round;
 *   - an item about a recession or an energy shock is left out in the year in which one of this world's own begins, and the year after: two
 *     would be told where there is one;
 *   - an item about metro lines is told only when it goes on from the lines that have opened in this world so far.
 * What the figures cannot show, such as a war or a law, is told as it was written.
 */
import { getIndicator } from '../data/query';
import type { City, CityThingDef, FutureId, Headline, Level, SimulationData, Year } from '../data/schema';
import { FIRST_YEAR, FUTURE_IDS, YEARS } from '../data/years';
import type { LifeNumberId } from './numbers';
import type { LifeContext, Ref } from './types';
import { city, numbers, percent, plain } from './words';
import { mixed, shockFactors, toldFrom, type WorldPath } from './worlds';

/** What is said of a recession or an energy crisis, in the year it begins and the year in which half of its effect is gone. */
export type Crisis = { shock: 'recession' | 'energy'; what: 'begins' | 'half'; title: string; blurb: string; refs: Ref[] };
export type ToldYear = { /** Whose news these are. */ future: FutureId; headlines: Headline[]; crises: Crisis[] };
/** What the news and the numbers of a life are read from: the context of a drawn world and its course. */
export type DrawnWorld = { ctx: LifeContext; path: WorldPath };

const FAR = 0.1;

/** Each series that recessions or energy crises move, by its name in the data. */
const MOVED = { unemployment: 'unemployment', gdpPerPerson: 'gdpPerPerson', energyPriceIndex: 'energyIndex', avgRentEur: 'rent' } as const;

/** A city or country number in this world; undefined where one of the futures has none. */
export function worldValue(sim: SimulationData, { ctx, path }: DrawnWorld, level: Level, indicator: string, year: Year): number | undefined {
  const i = year - FIRST_YEAR;
  const points = FUTURE_IDS.map((f) => getIndicator(sim, f, level, indicator, year)?.value);
  if (points.some((p) => p === undefined)) return undefined;
  const value = mixed(path.weights[i], (f) => points[FUTURE_IDS.indexOf(f)]!);
  const key = MOVED[indicator as keyof typeof MOVED];
  return key && level !== 'world' ? value * (shockFactors(ctx, path, key)?.[i] ?? 1) : value;
}

type Figure = { value: number; decimals: number; before: string; after: string };
/** Counted things that no series is about. */
const OTHER = /^ (km|months|trains|stations|billion)\b/;
/** The figures in a text, without years, "2026 = 100" and "(2021 PPP)". */
function figuresIn(text: string): Figure[] {
  return [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].flatMap((m) => {
    const raw = m[0].replace(/,+$/, '');
    const [before, after] = [text.slice(0, m.index), text.slice(m.index! + raw.length)];
    if (/^20\d\d$/.test(raw) || /^\s*=/.test(after) || /=\s*$/.test(before) || OTHER.test(after)) return [];
    return [{ value: Number(raw.replaceAll(',', '')), decimals: raw.split('.')[1]?.length ?? 0, before, after }];
  });
}

/** What a figure could say of a series with this unit and value: the value itself, millions of it, or its distance from 100. */
function saidAs({ before, after }: Figure, unit: string, value: number): number | undefined {
  const share = /^\s*%/.test(after);
  if (unit.startsWith('index')) return share ? (/^\s*% (in real terms|above|below|lower|higher)/.test(after) ? Math.abs(value - 100) : undefined) : value;
  if (share !== unit.startsWith('%')) return undefined;
  if (/€$/.test(before) !== unit.startsWith('EUR') || /\$$/.test(before) !== unit.startsWith('USD')) return undefined;
  return /^ million/.test(after) ? value / 1e6 : value;
}

/** The indicators whose value of that year in that future is a figure of this text. */
export function figuresOf(sim: SimulationData, future: FutureId, h: Headline): string[] {
  const text = `${h.title}. ${h.blurb}`;
  const found = figuresIn(text).flatMap((figure) => {
    const fits = sim.manifest.indicators.filter(({ id, unit }) => {
      const value = getIndicator(sim, future, h.level, id, h.year)?.value;
      const said = value === undefined ? undefined : saidAs(figure, unit, value);
      return said !== undefined && Math.abs(said - figure.value) < 0.5 * 10 ** -figure.decimals + 1e-9;
    });
    // Two numbers that happen to be alike: which one is meant is not known, unless the text names one.
    const named = fits.filter(({ label }) => label.toLowerCase().split(/\W+/).some((w) => w.length > 4 && text.toLowerCase().includes(w)));
    return (named.length > 0 ? named : fits).map((d) => d.id);
  });
  return [...new Set(found)];
}

const GROWS = /\bout of recession\b|\brecovery\b|\beconomy grows\b/i;
const SHRINKS = /\beconomy shrinks\b|\brecession hits\b/i;
/** Items that tell of a crisis themselves. */
const ITS_OWN = {
  recession: /\beconomy shrinks\b|\brecession\b/i,
  energy: /\benergy (shock|crisis)\b|\bbills (jump|peak)\b|\benergy prices peak\b/i,
} as const;
const METRO = /\bM\d\b|\bmetro (network|lines?)\b/i;

/** Every year of the news of this world. Nothing told of a year depends on what comes after it. */
export function tellWorld(sim: SimulationData, world: DrawnWorld): ToldYear[] {
  const { path } = world;
  const titles = new Set<string>();
  const km = (f: FutureId, year: Year) => getIndicator(sim, f, 'bucharest', 'metroNetworkKm', year)?.value;
  let metro = km(FUTURE_IDS[0], FIRST_YEAR);
  return YEARS.map((year, i) => {
    const future = toldFrom(path, i);
    const growth = i === 0 ? 0 : worldValue(sim, world, 'romania', 'gdpPerPerson', year)! / worldValue(sim, world, 'romania', 'gdpPerPerson', year - 1)! - 1;
    let opened = metro;
    const headlines = sim.futures[future].headlines.filter((h) => {
      if (h.year !== year || h.level === 'world' || titles.has(h.title)) return false;
      // 2026 is today, the same in every world.
      if (i === 0) return true;
      const text = `${h.title} ${h.blurb}`;
      if (METRO.test(text)) {
        const [before, now] = [km(future, year - 1), km(future, year)];
        const opens = before !== now && /\bM\d\b/.test(h.title);
        if ((opens ? before : now) !== metro) return false;
        if (opens) opened = now;
      }
      if ((['recession', 'energy'] as const).some((shock) => (path[shock].begins[i] || path[shock].begins[i - 1]) && ITS_OWN[shock].test(text))) return false;
      if (GROWS.test(text) ? growth <= 0 : SHRINKS.test(text) && growth >= 0) return false;
      return figuresOf(sim, future, h).every((id) => {
        const there = getIndicator(sim, future, h.level, id, year)!.value;
        return Math.abs(worldValue(sim, world, h.level, id, year)! - there) <= FAR * Math.abs(there);
      });
    });
    metro = opened;
    for (const h of headlines) titles.add(h.title);
    return { future, headlines, crises: (['recession', 'energy'] as const).flatMap((shock) => crisisIn(sim, world, shock, i)) };
  });
}

const SOURCES = {
  recession: [...numbers('world.recessionRate', 'world.recessionUnemployment', 'world.recessionGdp', 'world.recessionYears', 'world.recessionRents', 'world.recessionHomes', 'world.recessionHomeYears'), ...city('unemployment', 'gdpPerPerson')],
  energy: [...numbers('world.energyRate', 'world.energyPrice', 'world.energyYears'), ...city('energyPriceIndex')],
} as const satisfies Record<Crisis['shock'], Ref[]>;
const NAMES = { recession: ['recession', 'recessions'], energy: ['energy crisis', 'energy crises'] } as const;

/** Rents and prices of homes follow later than work and pay. */
function later({ numbers: n }: LifeContext): string {
  const [rents, homes] = [n['world.recessionRents'], n['world.recessionHomes']].map(({ mid }) => Math.abs(mid));
  const years = Math.round(n['world.recessionHomeYears'].mid);
  if (!rents && !homes) return '';
  return ` Rents and home prices follow more slowly: ${years < 2 ? 'a year' : `about ${plain(years)} years`} later, at their lowest, rents are about ${percent(rents)} and home prices about ${percent(homes)} below where they would have been.`;
}

function crisisIn(sim: SimulationData, world: DrawnWorld, shock: Crisis['shock'], i: number): Crisis[] {
  const { begins, left } = world.path[shock];
  const year = YEARS[i];
  const [one, more] = NAMES[shock];
  if (begins[i]) {
    const value = (indicator: string) => worldValue(sim, world, 'bucharest', indicator, year)!;
    const size = (id: LifeNumberId) => percent(Math.abs(world.ctx.numbers[id].mid));
    return [{
      shock, what: 'begins', refs: SOURCES[shock],
      title: `${begins.indexOf(true) < i ? 'Another' : shock === 'energy' ? 'An' : 'A'} ${one} begins`,
      blurb: shock === 'recession'
        ? `Unemployment in the city is ${percent(value('unemployment'))}. In this first year the recession raises it by about ${size('world.recessionUnemployment')} of its level and takes about ${size('world.recessionGdp')} off output per person.${later(world.ctx)}`
        : `Energy prices in the city stand at ${plain(value('energyPriceIndex'))}, with 2026 as 100. In this first year the crisis adds about ${size('world.energyPrice')} to them.`,
    }];
  }
  // Counted from the last one that began: what there was then, with what was still left of those before.
  const last = begins.lastIndexOf(true, i);
  const isHalf = (k: number) => left[k] <= left[last] / 2 + 1e-9;
  if (last < 0 || !isHalf(i) || isHalf(i - 1)) return [];
  const years = YEARS.filter((_, k) => begins[k] && k <= last);
  const which = years.length === 1 ? `${one} of ${years[0]}` : `${more} of ${years.slice(0, -1).join(', ')} and ${years[years.length - 1]}`;
  return [{
    shock, what: 'half', refs: SOURCES[shock], title: `Half of what the ${which} did is gone`,
    blurb: `What is left still moves ${shock === 'recession' ? 'unemployment and output per person' : 'energy prices'}, by half as much as in ${YEARS[last]}.`,
  }];
}

/** The objects of the city that stand in this world: those whose news was told. One of a kind that is there already is not added. */
export function thingsTold(things: CityThingDef[], told: ToldYear[]): CityThingDef[] {
  const there = things.filter((d) => {
    const year = told[d.from - FIRST_YEAR];
    return year?.future === d.future && year.headlines.some((h) => h.title === d.headline);
  });
  return there.sort((a, b) => a.from - b.from).filter((d, k, all) => all.findIndex((x) => x.id === d.id) === k);
}

/** The metro of this world: a line opens in the year its news is told. The map asks for a future, so each opening is there for all of them. */
export function cityTold(all: City, told: ToldYear[]): City {
  const openings = (o: { future: FutureId; year: number; headline: string }) => {
    const year = told[o.year - FIRST_YEAR];
    return year.future === o.future && year.headlines.some((h) => h.title === o.headline);
  };
  return { ...all, lines: all.lines.map((l) => (l.opens ? { ...l, opens: l.opens.filter(openings).slice(0, 1).flatMap((o) => FUTURE_IDS.map((future) => ({ ...o, future }))) } : l)) };
}
