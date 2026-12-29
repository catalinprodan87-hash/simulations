import type { Place } from '../data/schema';
import { PLACE_NAMES } from '../life/numbers';
import type { HomeSpot, MapInput } from '../life/types';
import type { MapYear } from './props';

const SPOT: Record<HomeSpot, string> = { start: 'the flat you started in', cheaper: 'a flat you rent', bought: 'the flat you bought' };
const homeWords = ({ tenure, spot, cheaper }: MapInput['view']['home']) => (tenure === 'parents' ? "your parents' home" : cheaper ? 'a cheaper flat' : SPOT[spot]);

function household({ partner, children }: MapInput['view']['household']): string {
  const kids = children.length ? `${children.length} ${children.length === 1 ? 'child' : 'children'}` : '';
  const others = [partner ? 'your partner' : '', kids].filter(Boolean).join(' and ');
  return others ? `You live with ${others}.` : 'You are the only one in your home on the map.';
}

/** Whether the way to work or to classes is drawn, and what it is called. */
export function commute({ view }: MapInput, by: Place['stop']['kind']): string | null {
  if (view.abroad) return null;
  const name = by === 'metro' ? 'Metro' : 'Tram';
  if (view.work.status === 'student') return `${name} to classes`;
  return view.work.status === 'working' && !view.work.remote ? `${name} to work` : null;
}

/** The map in words, for readers who don't see it: the same things the picture shows, and nothing more. */
export function describeMap(place: Place, input: MapYear): string {
  const { view, without, withoutPlace, things, mood, year } = input;
  const by = place.stop.kind;
  const out = [`A map of ${place.name} in ${year}.`];
  if (view.abroad) out.push('You live abroad. The map shows the home you left, with its windows dark.');
  else out.push(`Your home is yellow: ${homeWords(view.home)}.`, household(view.household));
  if (commute(input, by)) out.push(`A yellow line shows your way to ${view.work.status === 'student' ? 'classes' : 'work'}, by ${by}.`);
  else if (!view.abroad && view.work.status === 'working') out.push('You work from home part of the week.');
  if (without) out.push(without.abroad ? 'Without your changes you would live abroad.' : 'A dashed outline shows where you would live without your changes.');
  if (withoutPlace) out.push(`Without your changes you would live in another neighbourhood, ${PLACE_NAMES[withoutPlace]}. It is not on this map.`);
  const named = things.map((t) => `${t.label} (${t.isNew ? 'new this year' : `since ${t.headline.year}`})`);
  out.push(named.length ? `From the news, at example spots: ${named.join(', ')}.` : 'No news items stand on the map this year.');
  if (mood.heat) out.push('The light is hot: heat is in the news this year.');
  if (mood.blackout) out.push('The windows are dark: blackouts are in the news this year.');
  return out.join(' ');
}
