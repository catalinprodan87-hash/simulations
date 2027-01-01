/* On the page of 2040, where the world was drawn: the course it took, in words, as a picture of the shares year by year, and in numbers beside the three written futures. */
import { FIRST_YEAR, FUTURE_IDS, LAST_YEAR, YEARS, type FutureId, type SimulationData } from '../../data/schema';
import { LAST } from '../../life/engine/state';
import { levelIn } from '../../life/engine/growth';
import { wholeShares } from '../../life/shares';
import type { CityWorld, LifeContext, Ref } from '../../life/types';
import { city, eur, numbers, percent, plain } from '../../life/words';
import { worldOf } from '../../life/worlds';
import { futureTone } from '../tone';
import { sharesInWords, worldName } from '../worldName';
import type { ScreenProps } from './Game';

type Drawn = NonNullable<ScreenProps['drawn']>;
type Props = { sim: SimulationData; drawn: Drawn };

/** What moves a drawn world, for "Where does this come from?". */
export const COURSE_REFS: Ref[] = [
  ...numbers('world.drift', 'world.recessionRate', 'world.recessionUnemployment', 'world.recessionGdp', 'world.recessionYears', 'world.recessionRents', 'world.recessionHomes', 'world.recessionHomeYears', 'world.energyRate', 'world.energyPrice', 'world.energyYears', 'pay.growthPass'),
  ...city('unemployment', 'gdpPerPerson', 'avgRentEur', 'energyPriceIndex'),
];
export const COURSE_LINES = [
  'In 2026 the shares are how likely each written future is. One of the three is drawn by those likelihoods as where the world is heading. Each year the shares move, mostly by chance and a little towards it.',
  'Over many drawn worlds the average share of each future stays its likelihood, in every year. Recessions and energy crises are drawn on top, and what they do on average is taken off.',
];

const list = (years: number[]) => (years.length < 2 ? years.join('') : `${years.slice(0, -1).join(', ')} and ${years[years.length - 1]}`);
const begun = (begins: boolean[]) => YEARS.filter((_, i) => begins[i]);

function crisesLine({ path }: Drawn): string {
  const [recessions, energy] = [begun(path.recession.begins), begun(path.energy.begins)];
  const said = [
    recessions.length > 0 && `${recessions.length === 1 ? 'A recession' : 'Recessions'} began in ${list(recessions)}`,
    energy.length > 0 && `${energy.length === 1 ? 'an energy crisis' : 'energy crises'} began in ${list(energy)}`,
  ].filter((x): x is string => x !== false);
  if (said.length === 0) return 'No recession and no energy crisis came on top.';
  const text = said.join(', and ');
  const none = recessions.length === 0 ? ' No recession came on top.' : energy.length === 0 ? ' No energy crisis came on top.' : '';
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.${none}`;
}

/** The figures of the table, for one world. */
function facts(ctx: LifeContext, world: CityWorld): string[] {
  const most = Math.max(...world.unemployment);
  const pay = 100 * (levelIn({ ...ctx, world }, LAST) - 1);
  return [
    percent(world.unemployment[LAST]),
    `${percent(most)}, ${YEARS[world.unemployment.indexOf(most)]}`,
    `${pay < 0 ? 'down' : 'up'} ${percent(Math.abs(pay))}`,
    eur(world.rent[LAST]),
    plain(world.energyIndex[LAST]),
  ];
}
const ROWS = ['Unemployment', 'At its highest', `Pay since ${FIRST_YEAR}`, 'Average rent a month', `Energy prices, ${FIRST_YEAR} = 100`];

export function WorldCourse({ sim, drawn }: Props) {
  const { futures } = sim.manifest;
  const { ctx, path } = drawn;
  const shares = path.weights.map(wholeShares);
  const order = futures.map((f) => f.id as FutureId).filter((f) => FUTURE_IDS.includes(f));
  const columns = [
    { id: 'drawn', name: 'This world', facts: facts(ctx, worldOf(ctx, path)) },
    ...order.map((f) => ({ id: f, name: futures.find((x) => x.id === f)!.shortTitle, facts: facts(ctx, ctx.drawn!.futures[f]) })),
  ];
  return (
    <>
      <p>
        In {FIRST_YEAR} its numbers were a mix of the written futures by how likely each is: {sharesInWords(futures, path.weights[0])}. In {LAST_YEAR} they are {sharesInWords(futures, path.weights[LAST])}.
      </p>
      <p>From the start it was drawn to head for {worldName(futures, path.heading)}. You could not see that while you lived in it. {crisesLine(drawn)}</p>
      <div className="course" role="img"
        aria-label={`The shares of the three futures. ${[0, 4, 9, LAST].map((i) => `${YEARS[i]}: ${sharesInWords(futures, path.weights[i])}`).join('. ')}.`}>
        <div className="course__years">
          {YEARS.map((y, i) => (
            <div key={y} className="course__year">
              <div className="course__bar">
                {order.map((f) => shares[i][f] > 0 && <i key={f} data-tone={futureTone(futures, f)} style={{ flexGrow: shares[i][f] }} />)}
              </div>
              <span>{i === 0 || i === LAST || i === LAST / 2 ? y : ''}</span>
            </div>
          ))}
        </div>
        <ul className="course__key">
          {order.map((f) => <li key={f}><i data-tone={futureTone(futures, f)} />{futures.find((x) => x.id === f)!.shortTitle}, {shares[LAST][f] > 0 ? `${shares[LAST][f]}%` : 'less than 1%'} in {LAST_YEAR}</li>)}
        </ul>
      </div>
      <div className="elsewhere" role="region" aria-label="This world and the written futures" tabIndex={0}>
        <table className="course__table">
          <caption>In {LAST_YEAR}</caption>
          <thead>
            <tr>
              <td />
              {columns.map((c) => <th key={c.id} scope="col" data-tone={c.id === 'drawn' ? 0 : futureTone(futures, c.id)}>{c.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row, i) => (
              <tr key={row}>
                <th scope="row">{row}</th>
                {columns.map((c) => <td key={c.id}>{c.facts[i]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="game__small">
        The written futures stand for what recessions and energy crises do on average. So a world with fewer or weaker ones than average can have less unemployment, higher pay and lower energy prices than the futures it is a mix of, and one with more of them the other way round.
      </p>
    </>
  );
}
