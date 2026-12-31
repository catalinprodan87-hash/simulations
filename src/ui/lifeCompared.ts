/*
 * Figures from the balance report (docs/mankind-2040/life-balance.md) that How this works shows next to published ones.
 * A test compares every row with the report, so after `npm run life:report` a changed figure fails until it is copied here.
 * `what`, `game` (drawn worlds, then AI boom, fractured, managed) and `known` are the report's own cells; `verdict` is read off them
 * by a person.
 */
export const REPORT_DATE = '31 December 2026';
export const PLAYED = 300;

/** The columns of the report, in its order: the drawn worlds of "Nobody knows" first. */
export type Compared = { what: string; game: [string, string, string, string]; known: string; verdict: string };

export const COMPARED: Compared[] = [
  {
    what: 'Births a year per 1,000 women of 20 to 44, first five years',
    game: ['44', '45', '43', '46'],
    known: '44 (Eurostat 2024)',
    verdict: 'Close, but not a separate check: the chances of a birth were set to give the published figure.',
  },
  {
    what: 'Deaths a year per 1,000 adults, first year',
    game: ['12.6', '12.6', '12.6', '12.6'],
    known: '13.5 (Eurostat 2024)',
    verdict: 'A little lower in the game: the rates are those expected for 2033, used from the first year.',
  },
  {
    what: 'With a long illness in 2040, at 55 to 64',
    game: ['25%', '24%', '25%', '24%'],
    known: "Romania's cities: 36% in 2023, 22% in 2025",
    verdict: 'Between the two surveys, a little below their middle. Not a separate check: the chances of falling ill were set from them.',
  },
  {
    what: 'Out of work, average 2027 to 2040',
    game: ['2.8%', '3.0%', '3.2%', '2.3%'],
    known: "the city's own: 3.9%, 4.1%, 4.4%, 3.1%",
    verdict: 'Does not fit: fewer are out of work in the game. The same people grow older together and no new graduates join them.',
  },
  {
    what: 'Tenants and people with parents who buy, a year',
    game: ['1.5%', '1.4%', '1.4%', '1.5%'],
    known: '2.9% without help from family, 4.2% in all (sales of 2025)',
    verdict: 'Does not fit: fewer buy in the game, because fewer can pay. Those who can pay buy and leave the group, and people who move out of their parents’ home have rent to pay and little saved.',
  },
  {
    what: 'Lived with parents in 2026 and still do in 2040',
    game: ['16%', '16%', '18%', '15%'],
    known: 'about 10% live with parents at 35 to 44',
    verdict: 'Higher in the game. It is not quite the same group: these people all lived with their parents in 2026. Another 6% live in the home that was their parents’, none of whom lives any more; they are not in these shares.',
  },
  {
    what: 'People of 45 to 64 who help a parent every week, 2027 to 2040',
    game: ['2.4%', '2.4%', '2.4%', '2.4%'],
    known: "7.3% care for a relative of any kind at least once a week (Romania's cities, 2019)",
    verdict: 'Lower in the game, and not the same measure: here only parents who need help every day count, not a partner, other relatives or smaller needs. How many give the help is an assumption.',
  },
];
