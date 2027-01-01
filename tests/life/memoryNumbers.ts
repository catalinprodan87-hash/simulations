/* Strong TEST values for what a life remembers: how fast each level ends, and the moments with a rate of their own. Not researched and never shown. */
import { CHANCES, FACTORS, oddsEnds, oddsId, type Factor } from '../../src/life/factors';
import { ODDS, STRONG } from './oddsNumbers';

export const ENDS = {
  'ends.tense': 35, 'ends.break': 45, 'ends.outside': 50, 'ends.low': 45, 'ends.marks': 30, 'ends.near': 35, 'ends.company': 40, 'ends.skips': 45, 'ends.bullied': 55, 'ends.drugs': 50,
} as const;
export const MOMENT_RATES = {
  'moment.someoneInterested': 12, 'moment.wedUnder35': 20, 'moment.wed35to54': 9, 'moment.wed55plus': 4, 'moment.newFriends': 30, 'moment.firstLove': 25, 'moment.wantsToQuit': 12, 'moment.quits': 40, 'moment.teenParent': 6,
} as const;
/** What a life brings by itself, as work, money, illness and parents who part: how common that is follows from other numbers than its share. */
const CIRCUMSTANCES: readonly Factor[] = ['jobless', 'debts', 'baby', 'out', 'parted', 'sick', 'spare', 'married', 'together', 'home'];
/** The odds of these at 1, so that what is left is the memories and what they do to each other. */
export const NO_CIRCUMSTANCES = Object.fromEntries(
  (Object.keys(CHANCES) as (keyof typeof CHANCES)[]).flatMap((c) => CHANCES[c].factors.flatMap((f) => (CIRCUMSTANCES.includes(f) ? FACTORS[f].levels.slice(1).flatMap((l) => oddsEnds(c, f).map((end) => [oddsId(c, f, l, end), 1])) : []))),
) as Partial<typeof ODDS>;
export const MEMORY = { ...STRONG, ...ENDS, ...MOMENT_RATES };
