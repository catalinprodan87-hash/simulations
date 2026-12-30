import type { Place } from '../data/schema';
import { PLACE_NAMES } from '../life/numbers';
import type { HomeSpot, MapInput, Person, PersonId } from '../life/types';
import { atHome } from './household';
import type { MapYear } from './props';

const SPOT: Record<HomeSpot, string> = { start: 'the flat you started in', cheaper: 'a flat you rent', bought: 'the flat you bought' };
const homeWords = ({ tenure, spot, cheaper, wasParents }: MapInput['view']['home']) => (wasParents ? "the home that was your parents'" : tenure === 'parents' ? "your parents' home" : cheaper ? 'a cheaper flat' : SPOT[spot]);

const and = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]);

/** Who lives with you: by the name the reader gave, or by what they are to you, children with their ages. */
function household({ view, names = {} }: MapInput): string {
  const home = atHome(view);
  const nameOf = (id: PersonId) => names[id]?.trim();
  const words = (role: Person['role']) => home.filter((p) => p.role === role).map((p) => nameOf(p.id) || `your ${role}`);
  const children = home.filter((p) => p.role === 'child');
  const ages = children.filter((p) => !nameOf(p.id)).map((p) => String(p.age));
  const others = [
    ...words('partner'),
    ...children.flatMap((p) => nameOf(p.id) || []),
    ...(ages.length ? [`your ${ages.length > 1 ? 'children' : 'child'} (${and(ages)})`] : []),
    ...words('mother'),
    ...words('father'),
  ];
  return others.length ? `You live with ${and(others)}.` : 'You are the only one in your home on the map.';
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
  else out.push(`Your home is yellow: ${homeWords(view.home)}.`, household(input));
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
