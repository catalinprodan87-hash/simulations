/*
 * Figures from the balance report (docs/mankind-2040/life-balance.md) that How this works shows next to published ones.
 * A test compares every row with the report, so after `npm run life:report` a changed figure fails until it is copied here.
 * `what`, `game` (AI boom, fractured, managed) and `known` are the report's own cells; `verdict` is read off them by a person.
 */
export const REPORT_DATE = '29 December 2026';
export const PLAYED = 300;

export type Compared = { what: string; game: [string, string, string]; known: string; verdict: string };

export const COMPARED: Compared[] = [
  {
    what: 'Births a year per 1,000 women of 20 to 44, first five years',
    game: ['45', '43', '46'],
    known: '44 (Eurostat 2024)',
    verdict: 'Close, but not a separate check: the chances of a birth were set to give the published figure.',
  },
  {
    what: 'Deaths a year per 1,000 adults, first year',
    game: ['12.3', '12.3', '12.3'],
    known: '13.5 (Eurostat 2024)',
    verdict: 'A little lower in the game: the rates are those expected for 2033, used from the first year.',
  },
  {
    what: 'With a long illness in 2040, at 55 to 64',
    game: ['33%', '33%', '33%'],
    known: '32% (Romania, between 2023 and 2025); cities 2025: 22%',
    verdict: 'Close to Romania as a whole, higher than in cities.',
  },
  {
    what: 'Out of work, average 2027 to 2040',
    game: ['3.2%', '3.4%', '2.5%'],
    known: "the city's own: 4.1%, 4.4%, 3.1%",
    verdict: 'Does not fit: fewer are out of work in the game. The same people grow older together and no new graduates join them.',
  },
  {
    what: 'Tenants and people with parents who buy, a year',
    game: ['1.7%', '1.8%', '1.9%'],
    known: '2.9% without help from family, 4.2% in all (sales of 2025)',
    verdict: 'Does not fit: fewer buy in the game, because fewer can pay. Even if everyone who could pay bought at once, it would be 2.3%. Those who can pay buy and leave the group, and people who move out of their parents’ home have rent to pay and little saved.',
  },
  {
    what: 'Lived with parents in 2026 and still do in 2040',
    game: ['17%', '20%', '16%'],
    known: 'about 10% live with parents at 35 to 44',
    verdict: 'Higher in the game. It is not quite the same group: these people all lived with their parents in 2026.',
  },
];
