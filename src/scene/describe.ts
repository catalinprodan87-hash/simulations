import type { Place } from '../data/schema';
import type { HomeSpot, MapInput } from '../life/types';

const SPOT: Record<HomeSpot, string> = { start: 'the flat you started in', cheaper: 'a cheaper flat', bought: 'the flat you bought' };

function household({ partner, children }: MapInput['view']['household']): string {
  const kids = children.length ? `${children.length} ${children.length === 1 ? 'child' : 'children'}` : '';
  const others = [partner ? 'your partner' : '', kids].filter(Boolean).join(' and ');
  return others ? `You live with ${others}.` : 'You are the only one in your home on the map.';
}

/** Whether the way to work or to classes is drawn, and what it is called. */
export function commute({ view }: MapInput): string | null {
  if (view.abroad) return null;
  if (view.work.status === 'student') return 'Metro to classes';
  return view.work.status === 'working' && !view.work.remote ? 'Metro to work' : null;
}

/** The map in words, for readers who don't see it: the same things the picture shows, and nothing more. */
export function describeMap(place: Place, input: MapInput): string {
  const { view, without, things, mood, year } = input;
  const out = [`A map of ${place.name} in ${year}.`];
  if (view.abroad) out.push('You live abroad. The map shows the home you left, with its windows dark.');
  else out.push(`Your home is yellow: ${SPOT[view.home.spot]}.`, household(view.household));
  if (commute(input)) out.push(view.work.status === 'student' ? 'A yellow line shows your way to classes, by metro.' : 'A yellow line shows your way to work, by metro.');
  else if (!view.abroad && view.work.status === 'working') out.push('You work from home part of the week.');
  if (without) out.push(without.abroad ? 'Without your changes you would live abroad.' : 'A dashed outline shows where you would live without your changes.');
  const named = things.map((t) => `${t.label} (${t.isNew ? 'new this year' : `since ${t.headline.year}`})`);
  out.push(named.length ? `From the news, at example spots: ${named.join(', ')}.` : 'No news items stand on the map this year.');
  if (mood.heat) out.push('The light is hot: heat is in the news this year.');
  if (mood.blackout) out.push('The windows are dark: blackouts are in the news this year.');
  return out.join(' ');
}
