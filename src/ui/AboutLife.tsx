/* The three parts of How this works about the life game: how a life is calculated, what it leaves out, and how it compares. */
import { Link } from 'react-router-dom';
import type { SimulationData } from '../data/schema';
import { LifeNumbers } from './LifeNumbers';
import { COMPARED, PLAYED, REPORT_DATE } from './lifeCompared';

const METHOD: [string, string[]][] = [
  [
    'Choices and chance',
    [
      'You make the decisions: moving out of your parents’ home, changing job, buying or selling a home, having a child, moving abroad and the other changes.',
      'Chance does the rest: losing a job and finding one, a long-lasting illness, meeting a partner, separating, and deaths around you. How often follows published figures and stated assumptions. The same choices can end differently.',
      'Rents, energy prices and the job market come from the city numbers of the future you choose.',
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
    'Who you live with, and where',
    [
      'You start in Titan, with the rent or loan payment you give, or a usual one.',
      'If you are single, you may meet someone and move in together. A new partner is your age and has no children.',
      'If you live with your parents, you pay one amount a month for your share of everything. If you study and live with your parents, they pay what you are short of each month. You can move out to a rented flat when what comes in would cover it. Meeting a partner also moves you out.',
      'If you move abroad, your household goes with you. Some adults have a job there from the start; the others look for one. Life abroad uses one average for western Europe.',
    ],
  ],
  [
    'Health and you',
    [
      'If you say you have a long-lasting illness, you start with it. If you would rather not say, the game assumes you have none.',
      '“Another gender” uses the average of women and men, because the statistics have no better number.',
      'You do not die in the life you play.',
    ],
  ],
  [
    'The 100 lives',
    [
      'To show where you stand, the app plays 100 lives with your answers. To test a change, it takes your life as it is that year and plays 100 ways it can go on, with the change and without it, with the same luck.',
      'These lives also make ordinary decisions, as often as people do, and can die. The app says how many did.',
      'How often a couple in them has a child follows the woman’s age and the children the couple already has.',
      // The same figure as CLEAR_GAP in the suggestions; a test holds the two together.
      'A change is suggested only when it helps at least 5 more of the 100 lives than it hurts. You can still choose any other.',
      'It is a possible life, not advice. Nothing you enter leaves the page.',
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
  ['Home', ['Other parts of the city: every home is a flat in one example area, Titan.', 'The space, light and street you lose in a smaller or cheaper flat.', 'What living on your own means to you, beyond money.']],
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
      'A long-lasting illness does not change the chance of dying.',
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
  'A pension after years of work abroad is counted as if those years had been worked in Bucharest.',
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
