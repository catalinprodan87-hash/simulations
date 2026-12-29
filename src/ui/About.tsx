import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import { confidenceCounts, sourceUsage } from '../data/query';
import type { ConfidenceCounts } from '../data/query';
import { CONFIDENCE } from '../data/schema';
import type { Confidence, SimulationData } from '../data/schema';
import { BackToLife } from './BackToLife';
import { BackToSim } from './BackToSim';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';
import { NewTabNote, NoteWithSources, SourceLink } from './SourceLink';
import { LifeNumbers } from './LifeNumbers';
import { LEVEL_NAMES, themeLabel } from './labels';
import { ConfidenceChip } from './ConfidenceChip';
import './Explore.css';
import './About.css';

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const numberWord = (n: number) => NUMBER_WORDS[n] ?? String(n);
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

const DEFINITIONS: Record<Confidence, string> = {
  projection: 'Taken from a published forecast, or filled in between the years it gives. The source is named.',
  estimate: 'Worked out from real data with a simple, stated method.',
  speculative: 'A reasoned assumption, used where no published figure or forecast exists. Each one links to its reasoning, listed below.',
};

/** "the world, Romania and Bucharest" */
function levelList(data: SimulationData): string {
  const names = data.manifest.levels.map((l) => (l === 'world' ? 'the world' : LEVEL_NAMES[l]));
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function What({ data }: { data: SimulationData }) {
  const m = data.manifest;
  return (
    <section className="about__section" aria-labelledby="about-what">
      <h2 id="about-what">What you are looking at</h2>
      <p>
        {m.title} shows {numberWord(m.futures.length)} possible futures for {m.firstYear} to {m.lastYear}, at{' '}
        {numberWord(m.levels.length)} levels: {levelList(data)}. They are not forecasts. Each one is a consistent
        {' \u2018'}what if{'\u2019'}, built from published data up to {m.firstYear} and a stated set of assumptions.
      </p>
      <p>
        The {m.firstYear} starting point is the same in every future. Most of it comes from published statistics.
        Where no figure is published, it is a labelled estimate or assumption. From there, each future moves every
        number year by year, following its own assumptions.
      </p>
      <p>
        Reality will most likely mix all {numberWord(m.futures.length)}. The likelihood next to each future is a rough
        chance that reality ends up closest to that one, and it is itself a guess.
      </p>
    </section>
  );
}

/** What the life game does, in plain sentences; the numbers it uses are behind the button. */
function LifeMethod({ id, data }: { id: string; data: SimulationData }) {
  return (
    <section className="about__section" aria-labelledby="about-life">
      <h2 id="about-life">How a life is calculated</h2>
      <p>
        In <Link to={`/sim/${id}/you`}>Live your 2040</Link>, your life is worked out one year at a time, from researched
        numbers, the city numbers of the future you choose, and luck.
      </p>
      <ul className="about__plain" role="list">
        <li>
          <p>
            Decisions happen only when you make them. Chance does the rest: losing a job, illness, separation, deaths
            around you and prices, at the rates real people meet them. The same choices can end differently.
          </p>
        </li>
        <li>
          <p>
            You do not die in the game. The 100 lives like yours can, and the app says how many did. Those lives also
            make ordinary decisions, such as changing job or having a child, as often as real people do.
          </p>
        </li>
        <li><p>Everyone starts without a long-lasting illness and in Titan.</p></li>
        <li><p>“Another gender” uses the average of women and men, because the statistics have no better number.</p></li>
        <li><p>Life abroad uses one average for western Europe.</p></li>
        <li><p>The result of a change is counted over 100 lives like yours with the same luck, with it and without it.</p></li>
        <li><p>It is a possible life, not advice. Nothing you enter leaves the page.</p></li>
      </ul>
      <LifeNumbers id={id} data={data} />
    </section>
  );
}

const KIND: Record<Confidence, [string, string]> = {
  projection: ['projection', 'projections'],
  estimate: ['estimate', 'estimates'],
  speculative: ['speculative', 'speculative'],
};

/** "a", "a and b" or "a, b and c" */
const joinList = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/** Plain-English summary of the counts: the shared starting point first, then the later years. */
function summaryText(c: ConfidenceCounts, first: number, last: number): string {
  const n = (v: number) => v.toLocaleString('en-US');
  const sentences = [`${n(c.total)} ${c.total === 1 ? 'number' : 'numbers'} in all.`];
  if (c.startTotal > 0) {
    const parts = CONFIDENCE.filter((k) => c.start[k] > 0).map((k) => {
      const base = `${n(c.start[k])} ${c.start[k] === 1 ? KIND[k][0] : KIND[k][1]}`;
      return k === 'speculative' ? `${base}, where nothing is published` : base;
    });
    sentences.push(
      c.startTotal === 1
        ? `The 1 number for ${first} is the shared starting point: ${joinList(parts)}.`
        : `The ${n(c.startTotal)} for ${first} are the shared starting point: ${joinList(parts)}.`,
    );
  }
  if (c.laterTotal === 1) {
    sentences.push(
      `The only number for ${first + 1} to ${last} describes a future no one can measure yet, ${c.later.speculative === 1 ? 'and it is' : 'but it is not'} speculative.`,
    );
  } else if (c.laterTotal > 1) {
    const share = (c.later.speculative / c.laterTotal) * 100;
    const rounded = Math.round(share);
    // Never claim 0% or 100% when it is not exactly so.
    const pct = c.later.speculative > 0 && rounded === 0 ? 'under 1%' : share < 100 && rounded === 100 ? 'more than 99%' : `${rounded}%`;
    sentences.push(
      `The ${n(c.laterTotal)} for ${first + 1} to ${last} describe futures that no one can measure yet, so ${pct} of them are speculative.`,
    );
  }
  return sentences.join(' ');
}

function Confidence({ data }: { data: SimulationData }) {
  const counts = confidenceCounts(data);
  const m = data.manifest;
  return (
    <section className="about__section" aria-labelledby="about-sure">
      <h2 id="about-sure">How sure is each number?</h2>
      <p>
        Every indicator value in the app carries one of {numberWord(CONFIDENCE.length)} labels, and so does each
        future{'\u2019'}s likelihood.
      </p>
      <dl className="about__labels">
        {CONFIDENCE.map((c) => {
          const count = counts.start[c] + counts.later[c];
          return (
            <div key={c} className="about__label">
              <dt>
                <ConfidenceChip confidence={c} />
              </dt>
              <dd>
                {DEFINITIONS[c]}{' '}
                <span className="about__count" data-count={count}>
                  {count.toLocaleString('en-US')} in this simulation.
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
      {counts.total > 0 && <p>{summaryText(counts, m.firstYear, m.lastYear)}</p>}
    </section>
  );
}

/** The first few words of an assumption, so each "Why" button says which one it opens. */
const hint = (text: string) => {
  const words = text.replace(/\[[^\]\s]+\]|\(source [^)\s]+\)/g, ' ').trim().split(/\s+/);
  return words.slice(0, 6).join(' ') + (words.length > 6 ? '\u2026' : '');
};

function Assumptions({ data }: { data: SimulationData }) {
  const titleOf = (id: string) => data.manifest.futures.find((f) => f.id === id)?.title ?? id;
  const themes = [...new Set(data.assumptions.map((a) => a.theme))];
  // Main drivers, then the starting point, then the rest in the order the data lists them (sort is stable).
  const rank = (t: string) => (t === 'driver' ? 0 : t === 'baseline' ? 1 : 2);
  themes.sort((a, b) => rank(a) - rank(b));
  return (
    <section className="about__section" aria-labelledby="about-assumptions">
      <h2 id="about-assumptions">The assumptions</h2>
      <p>What each future takes for granted, grouped by theme.</p>
      {themes.map((theme) => (
        <details key={theme} className="about__theme" open={theme === 'driver' ? true : undefined}>
          <summary>{themeLabel(theme)}</summary>
          <ul className="about__list" role="list">
            {data.assumptions
              .filter((a) => a.theme === theme)
              .map((a) => (
                <li key={a.id} className="about__assumption">
                  <p>
                    <NoteWithSources data={data} text={a.text} />
                  </p>
                  <p className="about__applies">
                    Applies to:{' '}
                    {a.futures.length === data.manifest.futures.length
                      ? `all ${numberWord(a.futures.length)} futures`
                      : joinList(a.futures.map((f) => `‘${titleOf(f)}’`))}
                  </p>
                  <details className="about__why">
                    <summary>
                      Why<span className="visually-hidden">: {hint(a.text)}</span>
                    </summary>
                    <p>
                      <NoteWithSources data={data} text={a.reasoning} />
                    </p>
                  </details>
                </li>
              ))}
          </ul>
        </details>
      ))}
    </section>
  );
}

function Sources({ data }: { data: SimulationData }) {
  const usage = sourceUsage(data);
  const cited = data.sources.filter((s) => usage.has(s.id)).sort((a, b) => usage.get(b.id)! - usage.get(a.id)!);
  const rest = data.sources.filter((s) => !usage.has(s.id));
  return (
    <section className="about__section" aria-labelledby="about-sources">
      <h2 id="about-sources">Sources</h2>
      <p>Where the numbers come from, most used first.</p>
      <ul className="about__list" role="list" aria-label="Sources used">
        {cited.map((s) => (
          <li key={s.id} className="about__source">
            <SourceLink data={data} id={s.id} />
            <span className="about__meta">
              {s.publisher}, {s.year} · used for {plural(usage.get(s.id)!, 'number', 'numbers')}
            </span>
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <details className="about__box">
          <summary>Also consulted ({rest.length})</summary>
          <p className="about__applies">
            These are not the main source of any number in the futures. They are cited in notes on single numbers, in the
            reasoning behind the assumptions, or by the numbers behind a calculated life.
          </p>
          <ul className="about__list" role="list" aria-label="Also consulted">
            {rest.map((s) => (
              <li key={s.id} className="about__source">
                <SourceLink data={data} id={s.id} />
                <span className="about__meta">
                  {s.publisher}, {s.year}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Honest({ id, data }: { id: string; data: SimulationData }) {
  const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;
  const newest = data.sources.reduce((max, x) => Math.max(max, x.year), 0);
  return (
    <section className="about__section" aria-labelledby="about-honest">
      <h2 id="about-honest">Keeping it honest</h2>
      <ul className="about__plain" role="list">
        <li>
          <p>
            The research, numbers, headlines and life stories were produced by an AI model (Claude), working from the
            sources above and written rules, and checked by automatic data tests. Mistakes are still possible.
          </p>
        </li>
        <li>
          <p>
            The people in the stories are invented. Each life is drawn from its place{'\u2019'}s statistics, and none is
            a real person.
          </p>
        </li>
        <li>
          <p>
            The <Link to={`/sim/${id}/reality`}>Reality check</Link> compares the simulation with published figures as
            each real year arrives.
          </p>
        </li>
        <li><p>Your 2040 runs entirely in your browser: nothing you enter is stored or sent.</p></li>
        <li>
          <p>
            Read aloud uses the voices your browser offers. Some of them work online, so the story text is sent to the browser’s maker to be
            spoken. A voice you choose is remembered only in this browser.
          </p>
        </li>
        <li>
          <p>
            The map uses <a href="https://openfreemap.org" {...ext}>OpenFreeMap<NewTabNote /></a>,{' '}
            <a href="https://openmaptiles.org" {...ext}>OpenMapTiles<NewTabNote /></a> and data from{' '}
            <a href="https://www.openstreetmap.org/copyright" {...ext}>OpenStreetMap contributors<NewTabNote /></a>.
          </p>
        </li>
        {newest > 0 && <li><p>The newest sources are from {newest}.</p></li>}
        <li>
          <p>
            Spotted a wrong number or a broken link?{' '}
            <a href="https://github.com/catalinprodan87-hash/simulations/issues" {...ext}>Report it on GitHub<NewTabNote /></a>.
          </p>
        </li>
      </ul>
    </section>
  );
}

/** One header for loading, error and loaded states, so the focus moved to the h1 on arrival survives the load. */
function Head({ id, title, heading }: { id: string; title?: string; heading: string }) {
  return (
    <header className="explore__head">
      <BackToSim id={id} title={title} />
      <BackToLife simId={id} />
      <h1 className="explore__title" tabIndex={-1}>{heading}</h1>
    </header>
  );
}

function Body({ id, data }: { id: string; data: SimulationData }) {
  return (
    <>
      <What data={data} />
      <LifeMethod id={id} data={data} />
      <Confidence data={data} />
      <Assumptions data={data} />
      <Sources data={data} />
      <Honest id={id} data={data} />
    </>
  );
}

export function About({ id, data }: { id: string; data: SimulationData }) {
  return (
    <>
      <Head id={id} title={data.manifest.title} heading="How this works" />
      <Body id={id} data={data} />
    </>
  );
}

export function AboutScreen() {
  const { id = '' } = useParams();
  const [data, setData] = useState<SimulationData>();
  const [error, setError] = useState<LoadFailure>();

  useEffect(() => {
    let live = true;
    loadSimulation(id).then(
      (d) => live && setData(d),
      (e: unknown) => live && setError(loadFailure(e)),
    );
    return () => {
      live = false;
    };
  }, [id]);

  return (
    <main className="explore about">
      <Head id={id} title={data?.manifest.title} heading={error ? loadFailureTitle(error) : 'How this works'} />
      {data && <Body id={id} data={data} />}
      {error && <LoadError kind={error} />}
      {!data && !error && <p className="explore__status">Loading the simulation…</p>}
    </main>
  );
}
