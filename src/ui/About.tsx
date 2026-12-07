import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import { confidenceCounts, sourceUsage } from '../data/query';
import { CONFIDENCE } from '../data/schema';
import type { Confidence, SimulationData } from '../data/schema';
import { BackToSim } from './BackToSim';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';
import { SourceLink } from './SourceLink';
import { CONFIDENCE_LABELS, LEVEL_NAMES, themeLabel } from './labels';
import './Explore.css';
import './About.css';

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const numberWord = (n: number) => NUMBER_WORDS[n] ?? String(n);
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

const DEFINITIONS: Record<Confidence, string> = {
  projection: 'Taken from, or read between the points of, a published forecast. The source is named.',
  estimate: 'Worked out from real data with a simple, stated method.',
  speculative: 'A reasoned assumption about the future, explained below.',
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
        {' ‘'}what if{'’'}, built from today{'’'}s published data and a stated set of assumptions.
      </p>
      <p>
        The {m.firstYear} starting point comes from published statistics. From there, each future moves every number
        year by year, following its own assumptions.
      </p>
      <p>
        Reality will most likely mix all three. The likelihood shown next to each future says which one it is most
        likely to resemble, and that likelihood is itself a guess.
      </p>
    </section>
  );
}

function Confidence({ data }: { data: SimulationData }) {
  const counts = confidenceCounts(data);
  const total = CONFIDENCE.reduce((sum, c) => sum + counts[c], 0);
  const pct = (c: Confidence) => `${Math.round((counts[c] / total) * 100)}% ${CONFIDENCE_LABELS[c].toLowerCase()}`;
  return (
    <section className="about__section" aria-labelledby="about-sure">
      <h2 id="about-sure">How sure is each number?</h2>
      <p>Every number in the app carries one of three labels.</p>
      <dl className="about__labels">
        {CONFIDENCE.map((c) => (
          <div key={c} className="about__label">
            <dt>
              <span className={`badge badge--${c}`}>{CONFIDENCE_LABELS[c]}</span>
            </dt>
            <dd>
              {DEFINITIONS[c]}{' '}
              <span className="about__count" data-count={counts[c]}>
                {plural(counts[c], 'number', 'numbers')} here.
              </span>
            </dd>
          </div>
        ))}
      </dl>
      {total > 0 && (
        <p>
          {plural(total, 'number', 'numbers')}: {CONFIDENCE.map(pct).join(', ')}.
        </p>
      )}
    </section>
  );
}

function Assumptions({ data }: { data: SimulationData }) {
  const titleOf = (id: string) => data.manifest.futures.find((f) => f.id === id)?.title ?? id;
  const themes = [...new Set(data.assumptions.map((a) => a.theme))];
  // Main drivers first; the rest in the order the data lists them.
  themes.sort((a, b) => Number(b === 'driver') - Number(a === 'driver'));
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
                  <p>{a.text}</p>
                  <p className="about__applies">Applies to: {a.futures.map(titleOf).join(', ')}</p>
                  <details className="about__why">
                    <summary>Why</summary>
                    <p>{a.reasoning}</p>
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
          <p className="about__applies">These inform the notes and reasoning, but no single number cites them.</p>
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

function Honest({ id }: { id: string }) {
  const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;
  return (
    <section className="about__section" aria-labelledby="about-honest">
      <h2 id="about-honest">Keeping it honest</h2>
      <ul className="about__plain" role="list">
        <li>
          <p>The <Link to={`/sim/${id}/reality`}>Reality check</Link> compares the simulation with published figures as
          each real year arrives.</p>
        </li>
        <li><p>Your 2040 runs entirely in your browser: nothing you enter is stored or sent.</p></li>
        <li>
          <p>The map uses{' '}
          <a href="https://openfreemap.org" {...ext}>OpenFreeMap</a>,{' '}
          <a href="https://openmaptiles.org" {...ext}>OpenMapTiles</a> and data from{' '}
          <a href="https://www.openstreetmap.org/copyright" {...ext}>OpenStreetMap contributors</a>.</p>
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
      <h1 className="explore__title" tabIndex={-1}>{heading}</h1>
    </header>
  );
}

function Body({ id, data }: { id: string; data: SimulationData }) {
  return (
    <>
      <What data={data} />
      <Confidence data={data} />
      <Assumptions data={data} />
      <Sources data={data} />
      <Honest id={id} />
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
