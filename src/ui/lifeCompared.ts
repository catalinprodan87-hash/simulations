/*
 * Figures from the balance report (docs/mankind-2040/life-balance.md) that How this works shows next to published ones.
 * A test compares every row with the report, so after `npm run life:report` a changed figure fails until it is copied here.
 * `what`, `game` (drawn worlds, then AI boom, fractured, managed) and `known` are the report's own cells; `verdict` is read off them
 * by a person. The report prints the rows to copy when it is done. The rows of release 6 come last and were counted over more people.
 */
export const REPORT_DATE = '1 January 2027';
export const PLAYED = 300;

/** The columns of the report, in its order: the drawn worlds of "Nobody knows" first. */
export type Compared = { what: string; game: [string, string, string, string]; known: string; verdict: string };

export const COMPARED: Compared[] = [
  {
    what: 'Births a year per 1,000 women of 20 to 44, first five years',
    game: ['44', '44', '42', '45'],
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
    game: ['23%', '23%', '23%', '22%'],
    known: "Romania's cities: 36% in 2023, 22% in 2025",
    verdict: 'Between the two surveys, and close to the lower one. Not a separate check: the chances of falling ill were set from them.',
  },
  {
    what: 'Out of work, average 2027 to 2040',
    game: ['3.0%', '3.2%', '3.3%', '2.4%'],
    known: "the city's own: 3.9%, 4.1%, 4.4%, 3.1%",
    verdict: 'Does not fit: fewer are out of work in the game. The same people grow older together and no new graduates join them.',
  },
  {
    what: 'Tenants and people with parents who buy, a year',
    game: ['1.4%', '1.3%', '1.3%', '1.4%'],
    known: '2.9% without help from family, 4.2% in all (sales of 2025)',
    verdict: 'Does not fit: fewer buy in the game, because fewer can pay. Those who can pay buy and leave the group, and people who move out of their parents’ home have rent to pay and little saved.',
  },
  {
    what: 'Lived with parents in 2026 and still do in 2040',
    game: ['15%', '14%', '16%', '13%'],
    known: 'about 10% live with parents at 35 to 44',
    verdict: 'Higher in the game. It is not quite the same group: these people all lived with their parents in 2026. Another 6% live in the home that was their parents’, none of whom lives any more; they are not in these shares.',
  },
  {
    what: 'People of 45 to 64 who help a parent every week, 2027 to 2040',
    game: ['2.4%', '2.4%', '2.4%', '2.4%'],
    known: "7.3% care for a relative of any kind at least once a week (Romania's cities, 2019)",
    verdict: 'Lower in the game, and not the same measure: here only parents who need help every day count, not a partner, other relatives or smaller needs. How many give the help is an assumption.',
  },
  {
    what: 'Couples under 40 who separate, a year',
    game: ['1.3%', '1.3%', '1.3%', '1.3%'],
    known: '1.4%, worked out from the divorces of Bucharest in 2024',
    verdict: 'Close, but not a separate check: the chances were set from this figure. This row and those below are counted over 8,000 people of the same kind, because these things are rare.',
  },
  {
    what: 'Unmarried couples under 35 who marry, a year',
    game: ['23%', '23%', '23%', '23%'],
    known: 'about 21%, worked out from the weddings of 2024',
    verdict: 'A little higher in the game. Not a separate check: the chance put in is this 21%.',
  },
  {
    what: 'Children who leave school without finishing it',
    game: ['4.2%', '4.2%', '4.2%', '4.2%'],
    known: '7.9% in 2025, 6.6% in 2024 in Bucharest-Ilfov, 4.6% in all cities in 2025 (people of 18 to 24)',
    verdict: 'Lower in the game than in the region, and near the share of all Romanian cities. A part comes from the homes: few children in the game have only parents with little schooling. The rest is not explained.',
  },
  {
    what: 'Children who leave school so, no parent with more than ten classes',
    game: ['35%', '35%', '35%', '35%'],
    known: '50% in all Romania (people of 25 to 34)',
    verdict: 'Lower in the game on purpose: the published figure holds villages too, and 36% was aimed at as a judgement for the city. It rests on about 70 families.',
  },
  {
    what: 'People of 30 to 64 who feel low on most days',
    game: ['10.6%', '10.5%', '10.7%', '10.5%'],
    known: '10.6% are rarely or never happy: Romania, 2018 and 2022, with the schooling of the city',
    verdict: 'The same, but not a separate check, as the chances were set from this survey, and its question is not quite the same. From 75 the game has fewer who feel low than the survey.',
  },
  {
    what: 'People of 25 to 59 with hardly any money beyond the basics',
    game: ['13%', '11%', '16%', '11%'],
    known: '21% cannot spend a little on themselves each week (all Romania, 2025)',
    verdict: 'Lower in the game, and not the same measure: the known figure is for the whole country and for people of every age.',
  },
];
