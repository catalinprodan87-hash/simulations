/* The three parts of How this works about the life game: how a life is calculated, what it leaves out, and how it compares. */
import { Link } from 'react-router-dom';
import type { SimulationData } from '../data/schema';
import { PLACE_IDS, PLACE_NAMES } from '../life/numbers';
import { LifeNumbers } from './LifeNumbers';
import { COMPARED, PLAYED, REPORT_DATE } from './lifeCompared';

const NEIGHBOURHOODS = PLACE_IDS.map((p) => PLACE_NAMES[p]);
const SIX = `${NEIGHBOURHOODS.slice(0, -1).join(', ')} or ${NEIGHBOURHOODS.at(-1)}`;

const METHOD: [string, string[]][] = [
  [
    'Choices and chance',
    [
      'You make the decisions: moving out of your parents’ home, changing job, buying or selling a home, moving to another neighbourhood, having a child, moving abroad and the other changes.',
      'Chance does the rest: losing a job and finding one, a long-lasting illness, meeting a partner, separating, and deaths around you. How often follows published figures and stated assumptions. The same choices can end differently.',
      'Rents, home prices, energy prices, the job market and travel times come from the city numbers of the future you choose.',
    ],
  ],
  [
    'Work, pay and pensions',
    [
      'When studies end you look for your first job. The chance of finding work is different for a first job, in the first year after losing a job, and after a year without one.',
      'Pay follows the city, changes with your age and moves up or down with your own luck each year. It grows most under 30 and hardly at all from 45.',
      'At the legal retirement age work ends. The first pension is a share of your last pay. After that it follows part of the growth in pay, and in some years it is not raised.',
    ],
  ],
  [
    'Pensions after work abroad',
    [
      'Years worked abroad do not count as worked in Romania. Each country pays for the years worked there.',
      'The pension from Romania is the usual share of what your work pays here, and each year worked abroad takes off one year’s worth of the working years behind the average Romanian pension. Each year worked in western Europe adds a pension that is a set share of the pay there. A partner’s is worked out the same way.',
      'The pension from abroad is counted before tax and at today’s rules, and from Romania’s retirement age, although some countries pay later. The shares are in the numbers below.',
    ],
  ],
  [
    'Where you live',
    [
      `You choose one of six neighbourhoods, one in each sector: ${SIX}. If you live elsewhere, you choose the one most like yours.`,
      'What differs between them is the usual rent, the price of a flat and the average trip to work. The rent or loan payment you give replaces the usual one.',
      'The air is the city’s in all six, because a whole year of measurements was not found for each. Reputation, schools, noise and safety are not scored.',
      'Over the years all six follow the city’s change in rent, price and travel time: no source was found for differences between them.',
      'Whoever buys a home puts their savings into it and borrows only what is missing, as far as a bank lends it.',
      'Aviației’s rent and price are those of the usual flat advertised there, mostly a newer one.',
      'The trips to work are calculated from the public timetable and an assumed speed for cars, not taken from a survey. Where the jobs are is the main uncertainty.',
    ],
  ],
  [
    'Moving to another neighbourhood',
    [
      'You can move to another of the six, unless you live abroad or with your parents.',
      'A tenant pays for the move, and the rent goes up or down in proportion to the usual rents of the two neighbourhoods. The move is not possible when your savings and a year of what the new rent leaves you do not cover it, or when a higher rent would leave you short.',
      'An owner sells the flat, pays off what is owed on it and buys one of the same size there. The costs of selling and of buying are paid out of the same money. What the sale leaves and your savings go into the new flat, and a loan covers only what is missing, as far as a bank lends it. When that is not enough, the move is not possible.',
    ],
  ],
  [
    'Who you live with',
    [
      'If you are single, you may meet someone and move in together. A new partner is your age and has no children.',
      'When a couple separates, what they gained while living together is halved: savings, debts and what a shared home is worth after the loan. What each had before stays theirs.',
      'If you live with your parents, you pay one amount a month for your share of everything. If you study and live with your parents, they pay what you are short of each month. You can move out to a rented flat when what comes in would cover it, and your savings with a year of what is left after rent cover the move. Meeting a partner also moves you out.',
      'If you move abroad, your household goes with you. Some adults have a job there from the start; the others look for one. Life abroad uses one average for western Europe.',
    ],
  ],
  [
    'Health and you',
    [
      'If you say you have a long-lasting illness, you start with it. If you would rather not say, you start without one, and your chance of dying in the 100 lives is the published average, also after an illness starts.',
      'The figures on long-lasting illness are those of Romania’s cities, because Bucharest is not published alone. Under 45 they rest on few answers.',
      'In the 100 lives an illness raises the chance of dying, by the factors in the numbers below, under Deaths. The deaths at each age stay as published, so people without an illness die less often than the average. The factors come from studies in other countries; no Romanian study was found.',
      '“Another gender” uses the average of women and men, because the statistics have no better number.',
      'You do not die in the life you play.',
    ],
  ],
  [
    'The 100 lives',
    [
      'To show where you stand, the app plays 100 lives with your answers. To test a change, it takes your life as it is that year and plays 100 ways it can go on, with the change and without it, with the same luck.',
      'They are you with other luck ahead: what has already shown itself in your life, such as what your small business brings in, is the same in all 100.',
      'These lives also make ordinary decisions, as often as people do, and can die. The app says how many did.',
      'Of the people without a home of their own who could pay for one, about half buy it in a year. Whoever has chosen to sell and rent stays a tenant, unless they choose to buy again.',
      'How often a couple in them has a child follows the woman’s age and the children the couple already has.',
      'These lives never move to another neighbourhood on their own: people do move within Bucharest, but where to is not published.',
      // The same figure as CLEAR_GAP in the suggestions; a test holds the two together.
      'A change is suggested only when it helps at least 5 more of the 100 lives than it hurts. At most one of the up to three suggestions is a move to another neighbourhood, and between equal results the change that is larger on average comes first. You can still choose any other.',
      'Next to a result the app says how much more or less you own in 2040 with the change: savings and what the home would sell for, less what is owed on it, on average over the lives that reach 2040. The costs of selling that home are not taken off.',
      'People save only a small part of what is left each month and spend the rest, but paying off a loan turns money into a home. So with a dearer home on a larger loan you can own more by 2040 and still have less money every month.',
      'It is a possible life, not advice. Nothing you enter is sent anywhere, unless you pick a voice that works online to read your life aloud.',
    ],
  ],
];

/** The main things, one line each. From the list in the balance report. */
const LEFT_OUT: [string, string[]][] = [
  [
    'Money',
    [
      'Help from family to buy a home, gifts and inheritance.',
      'Large costs such as a car, big repairs or a wedding.',
      'State help other than unemployment benefit, pensions and the child allowance.',
      'What happens after unpaid bills: nobody loses their home or energy supply.',
    ],
  ],
  [
    'Work',
    [
      'Giving up looking for work, so somewhat more people find a job than in real life.',
      'Part-time work, second jobs, work past retirement age and going back to study.',
      'Starting a small business once you are retired: no figures were found. One that already runs goes on.',
    ],
  ],
  [
    'Home',
    [
      'Other neighbourhoods: there are six, and a home anywhere else is counted as in the one you choose.',
      'Where you work: the trip is the average from your neighbourhood.',
      'The space, light and street you lose in a smaller or cheaper flat.',
      'What living on your own means to you, beyond money.',
    ],
  ],
  [
    'Family and health',
    [
      'A partner’s own age, children and health.',
      'Care for ageing parents.',
      'Getting better: a long-lasting illness stays. Its treatment costs nothing here.',
      'What a child means to you, beyond money, hours and a small change in closeness.',
    ],
  ],
  [
    'The city and the future',
    [
      'City news, such as a flood or a strike, does not strike your own life. Only yearly figures do.',
      'Your education, contacts and character, and discrimination. They are not asked and not counted.',
    ],
  ],
  [
    'Chances that are the same for everyone, though in life they differ',
    [
      'All long-lasting illnesses count alike, mild or severe.',
      'Moving abroad follows age only, not children or a home.',
      'Finding a partner follows age only, not gender or children at home.',
      'Separating is as likely with children as without.',
      'How often the 100 lives move out of their parents’ home or buy a home does not follow age.',
      'All private work has the same basic chance of losing the job, apart from how much of it machines may do.',
    ],
  ],
];

const MORE_LEFT_OUT = [
  'Changes in taxes, pension rules or benefits decided after 2026.',
  'Money left over is spent or saved, never kept for one large purchase.',
  'Money from selling a home shows in savings, not in the money left each month.',
  'Children stop costing money in the year they turn 19, also when they study.',
  'Mental health is not counted apart.',
  'Costs and rents abroad stay as they are in 2026.',
  'Tax on a pension from abroad, and most workplace pensions there.',
  'The three futures change little about life abroad, apart from losing and finding work.',
];

const Lines = ({ lines }: { lines: string[] }) => (
  <>
    {lines.map((line) => (
      <p key={line}>{line}</p>
    ))}
  </>
);

export function AboutLife({ id, data }: { id: string; data: SimulationData }) {
  const names = data.manifest.futures;
  const nameOf = (future: string) => names.find((f) => f.id === future)?.shortTitle ?? future;
  return (
    <>
      <section className="about__section" aria-labelledby="about-life">
        <h2 id="about-life">How a life is calculated</h2>
        <p>
          In <Link to={`/sim/${id}/you`}>Live your 2040</Link>, your life is worked out one year at a time, from researched
          numbers, the city numbers of the future you choose, and luck.
        </p>
        {METHOD.map(([title, lines]) => (
          <div key={title} className="about__group">
            <h3>{title}</h3>
            <Lines lines={lines} />
          </div>
        ))}
        <LifeNumbers id={id} data={data} />
      </section>

      <section className="about__section" aria-labelledby="about-left">
        <h2 id="about-left">What a life leaves out</h2>
        <p>Each of these is real. No usable number was found, the app does not ask, or the model is kept simple.</p>
        {LEFT_OUT.map(([title, lines]) => (
          <div key={title} className="about__group">
            <h3>{title}</h3>
            <Lines lines={lines} />
          </div>
        ))}
        <details className="about__box">
          <summary>More that is left out</summary>
          <ul className="about__list" role="list">
            {MORE_LEFT_OUT.map((line) => (
              <li key={line} className="about__source">
                {line}
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section className="about__section" aria-labelledby="about-compared">
        <h2 id="about-compared">Compared with real figures</h2>
        <p>
          The model was run for {PLAYED} people who together resemble the adults of Bucharest and Ilfov. Some of what happened to
          them can be set beside published figures. Counted on {REPORT_DATE}.
        </p>
        <ul className="about__list" role="list">
          {COMPARED.map((c) => (
            <li key={c.what} className="about__source about__compared">
              <p>
                <strong>{c.what}</strong>
              </p>
              {/* The order of the report: AI boom, fractured, managed. */}
              <p>
                In the game: {(['ai-boom', 'fractured', 'managed'] as const).map((f, i) => `${nameOf(f)} ${c.game[i]}`).join(', ')}
              </p>
              <p>Known: {c.known}</p>
              <p className="about__meta">{c.verdict}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
