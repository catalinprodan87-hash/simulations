import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MEASURES, PLACES, SCALE, type Outcome, type Refs, type TwoLivesData } from '../../twoLives/schema';
import { ConfidenceChip } from '../ConfidenceChip';
import { NewTabNote } from '../SourceLink';
import '../About.css';
import '../Explore.css';
import { MEASURE_NAMES, signed } from './Bars';
import { PLACE_NAMES, titleOf } from './shared';
import { useGame } from './TwoLives';

/** The average level of a whole life over all combinations of answers, from docs/two-lives/report.md. A test compares them. */
const AVERAGES = [
  { start: 'The same income in both places, as in the game', village: '49.68', bucharest: '49.51' },
  { start: 'The same income, but no closer neighbours in the village', village: '49.54', bucharest: '49.54' },
  { start: 'Incomes as they are in Romania', village: '49.54', bucharest: '49.71' },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="about__section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

/** Where a number comes from: its sources as links, then what was assumed on the way. */
function Basis({ data, refs }: { data: TwoLivesData; refs: Refs }) {
  return (
    <>
      {refs.sources.length > 0 && (
        <p>
          Sources:{' '}
          {refs.sources.map((id, i) => {
            const s = data.sources.find((source) => source.id === id)!;
            return (
              <Fragment key={id}>
                {i > 0 && '; '}
                <a className="source-link source-link--inline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}<NewTabNote /></a>
              </Fragment>
            );
          })}
        </p>
      )}
      {refs.assumptions.length > 0 && <p>Assumed: {refs.assumptions.map((id) => data.assumptions.find((a) => a.id === id)!.text).join(' ')}</p>}
    </>
  );
}

const effects = (o: Outcome) => MEASURES.map((m, i) => `${MEASURE_NAMES[m].toLowerCase()} ${signed(o.effects[i])}`).join(', ');
const after = (stays: number) => (stays === 1 ? 'Holds until you are asked again.' : stays === 0 ? 'Nothing of it stays.' : `${Math.round(stays * 100)}% of it stays.`);

export function HowItWorks() {
  const { data } = useGame();
  return (
    <main className="explore about">
      <Link to="/sim/two-lives" className="explore__back">Back to your two lives</Link>
      <h1 className="explore__title" tabIndex={-1}>How this works</h1>

      <Section id="how-invented" title="What is invented">
        <p>The village is invented. It has about 1,000 people within reach of a city. They use money, they visit and move away, and their neighbours are close.</p>
        <p>What happens in each moment is invented too, in Bucharest as well as in the village. Each text is one example of an answer turning out worse or better.</p>
      </Section>

      <Section id="how-counted" title="How a life is counted">
        <ul className="two__rules">
          <li>50 is the average adult in Romania. 10 points is the usual distance between one person and that average. The bars run from {SCALE.min} to {SCALE.max}.</li>
          <li>Every answer can turn out worse or better, each with its own chance. The studies, or an assumption where there are none, set the average; the luck of your life decides which one happens.</li>
          <li>The luck is the same in both places. An answer you keep keeps its luck in the life you wished for. The other answer has luck of its own.</li>
          <li>An effect is whole at its moment and then fades. Most of them leave a fifth behind.</li>
          <li>People or space is different: your answer at birth holds until 40, and your answer at 40 holds from then on.</li>
          <li>Where nothing shows that the two places differ, both have the same numbers.</li>
          <li>The numbers are averages of many people. No line is a forecast of your life.</li>
        </ul>
      </Section>

      <Section id="how-places" title="Which place is better">
        <p>The evidence does not say. The game gives both places the same income, so that it compares places and not money. Then the village comes out slightly ahead in every life, because we invented it with closer neighbours. Without them the two averages are the same. With incomes as they are, Bucharest comes out slightly ahead. In each case the averages differ by less than a fifth of a point.</p>
        <table className="two__compared">
          <caption>The average level over a whole life, for all possible answers</caption>
          <thead>
            <tr><th scope="col">Both lives start with</th><th scope="col">Village</th><th scope="col">Bucharest</th></tr>
          </thead>
          <tbody>
            {AVERAGES.map((row) => (
              <tr key={row.start}><th scope="row">{row.start}</th><td>{row.village}</td><td>{row.bucharest}</td></tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section id="how-outcomes" title="Every outcome">
        <details className="about__box">
          <summary>Where both lives start</summary>
          {PLACES.map((place) => (
            <div key={place} className="two__cell">
              <h3>{PLACE_NAMES[place]}</h3>
              <p>{MEASURES.map((m, i) => `${MEASURE_NAMES[m]} ${data.start[place].levels[i]}`).join(', ')}. <ConfidenceChip confidence={data.start[place].confidence} /></p>
              <p>{data.start[place].note}</p>
              <Basis data={data} refs={data.start[place]} />
            </div>
          ))}
        </details>
        {data.moments.map((moment) => (
          <details key={moment.id} className="about__box">
            <summary>{titleOf(moment)}</summary>
            {moment.options.map((option) =>
              PLACES.map((place) => (
                <div key={option.label + place} className="two__cell">
                  <h3>{option.label}: {PLACE_NAMES[place].replace('The', 'the')}</h3>
                  <ul>
                    {option[place].outcomes.map((o) => (
                      <li key={o.text}>
                        {o.text} <b>{o.chance}%</b>: {effects(o)}. {after(o.stays)} <ConfidenceChip confidence={o.confidence} />
                      </li>
                    ))}
                  </ul>
                  <p>{option[place].note}</p>
                  {/* The data gives every outcome its own sources; those of one answer in one place are the same, so they stand here once. */}
                  <Basis data={data} refs={allRefs(option[place].outcomes)} />
                </div>
              )),
            )}
          </details>
        ))}
      </Section>

      <Section id="how-assumed" title="What is assumed">
        <ul className="about__list">
          {data.assumptions.map((a) => (
            <li key={a.id} className="about__assumption">
              <p><b>{a.text}</b></p>
              <p>{a.reasoning}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="how-sourced" title="What is sourced">
        <p>The averages come from these studies and statistics, where we found any. How far a good and a bad outcome lie apart, and most of the chances, are assumed: see “What is assumed”. Many studies were made in other countries, and most of them show what goes together, not what causes what.</p>
        <ul className="about__list">
          {data.sources.map((s) => (
            <li key={s.id} className="about__source">
              <a className="source-link" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}<NewTabNote /></a>
              <span className="about__meta">{s.publisher}, {s.year}</span>
            </li>
          ))}
        </ul>
      </Section>
    </main>
  );
}

function allRefs(outcomes: Outcome[]): Refs {
  const every = (of: (o: Outcome) => string[]) => [...new Set(outcomes.flatMap(of))];
  return { confidence: outcomes[0].confidence, sources: every((o) => o.sources), assumptions: every((o) => o.assumptions) };
}
