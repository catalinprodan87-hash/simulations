import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadSimulation } from '../data/load';
import { AGE_BANDS, JOB_FAMILIES, LEVELS } from '../data/schema';
import type { AgeBand, JobFamily, Level, SimulationData } from '../data/schema';
import { isExactMatch, matchArchetype, type Your2040Input } from '../sim/archetype';
import { ComingSoon } from './ComingSoon';
import { BackToSim } from './BackToSim';
import { LoadError, loadFailure, loadFailureTitle, type LoadFailure } from './LoadError';
import {
  AGE_BAND_LABELS,
  CONFIDENCE_LABELS,
  INCOME_BAND_LABELS,
  JOB_FAMILY_LABELS,
  PLACE_CHOICES,
  PLACE_PHRASES,
} from './labels';
import { futureTone } from './tone';
import './Compare.css';
import './Reality.css';
import './SampleLives.css';

type Choice = { ageBand?: AgeBand; jobFamily?: JobFamily; place?: Level };

function Group<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="you__group">
      <legend className="you__legend">{legend}</legend>
      <div className="you__options">
        {options.map((o) => (
          <label key={o.value} className="you__option">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              required
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** "Office worker" → "office worker" inside the heading, but an acronym such as "IT project manager" stays. */
const lowerFirst = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

export function SampleLives({ id, data }: { id: string; data: SimulationData }) {
  const [choice, setChoice] = useState<Choice>({});
  const [input, setInput] = useState<Your2040Input>();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (input) heading.current?.focus();
  }, [input]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (choice.ageBand && choice.jobFamily && choice.place) {
      setInput({ ageBand: choice.ageBand, jobFamily: choice.jobFamily, place: choice.place });
    }
  };

  const match = input ? matchArchetype(input, data.archetypes) : undefined;
  const differs =
    input && match
      ? [
          match.ageBand !== input.ageBand && `age (you chose ${AGE_BAND_LABELS[input.ageBand]})`,
          match.jobFamily !== input.jobFamily && `work (you chose ${JOB_FAMILY_LABELS[input.jobFamily]})`,
          match.place !== input.place && `place (you chose ${PLACE_CHOICES[input.place]})`,
        ].filter((x): x is string => Boolean(x))
      : [];

  return (
    <main className="explore compare you">
      <header className="compare__head">
        <BackToSim id={id} title={data.manifest.title} />
        <h1 className="explore__title" tabIndex={-1}>Sample lives</h1>
      </header>
      <p className="reality__intro">
        Pick three things and see someone like you in 2040, 14 years older, in each future. Nothing you choose is stored
        or sent anywhere.
      </p>
      <p className="reality__intro">
        These are {data.archetypes.length} written lives, also for Romania and the world. To live one of your own, year by
        year in Bucharest, go to <Link to={`/sim/${id}/you`}>Live your 2040</Link>.
      </p>
      <form className="you__form" onSubmit={submit}>
        <Group
          legend="Your age today"
          name="age"
          options={AGE_BANDS.map((v) => ({ value: v, label: AGE_BAND_LABELS[v] }))}
          value={choice.ageBand}
          onChange={(ageBand) => setChoice((c) => ({ ...c, ageBand }))}
        />
        <Group
          legend="Your work"
          name="work"
          options={JOB_FAMILIES.map((v) => ({ value: v, label: JOB_FAMILY_LABELS[v] }))}
          value={choice.jobFamily}
          onChange={(jobFamily) => setChoice((c) => ({ ...c, jobFamily }))}
        />
        <Group
          legend="Where you live"
          name="place"
          options={LEVELS.map((v) => ({ value: v, label: PLACE_CHOICES[v] }))}
          value={choice.place}
          onChange={(place) => setChoice((c) => ({ ...c, place }))}
        />
        <button type="submit" className="you__submit">
          Show my 2040
        </button>
      </form>

      {input && match && (
        <section className="you__results" aria-labelledby="you-heading">
          <h2 id="you-heading" ref={heading} tabIndex={-1} className="you__heading">
            Someone like you: {lowerFirst(match.label)}, aged <span className="you__nowrap">{AGE_BAND_LABELS[match.ageBand]}</span>{' '}
            today, {PLACE_PHRASES[match.place]}
          </h2>
          {!isExactMatch(input, match) && (
            <p className="reality__notice">
              No one in the simulation matches all three choices, so this is the closest. It differs in{' '}
              {differs.join(', ')}.
            </p>
          )}
          <p className="you__caveat">
            {CONFIDENCE_LABELS.speculative}: one plausible life in each future, written from that future's data. It is an
            illustration, not a forecast.
          </p>
          <ul className="compare__cols" role="list">
            {data.manifest.futures.map(({ id: f, title }) => {
              const fut = match.futures[f];
              const s = fut.snapshot;
              return (
                <li key={f} className="compare__col you__col" data-tone={futureTone(data.manifest.futures, f)}>
                  <h3 className="compare__title">{title}</h3>
                  <dl className="you__facts">
                    <dt>Job</dt>
                    <dd>{s.job}</dd>
                    <dt>Income</dt>
                    <dd>{INCOME_BAND_LABELS[s.incomeBand]}</dd>
                    <dt>Home</dt>
                    <dd>{s.home}</dd>
                    <dt>Family</dt>
                    <dd>{s.family}</dd>
                    <dt>Health</dt>
                    <dd>{s.health}</dd>
                    <dt>Happiness</dt>
                    <dd>{s.happiness} out of 10</dd>
                  </dl>
                  <h4 className="you__path-title">The path</h4>
                  <ol className="you__path" role="list">
                    {fut.path.map((p) => (
                      <li key={p.year}>
                        <strong>{p.year}</strong> {p.text}
                      </li>
                    ))}
                  </ol>
                  <Link to={`/sim/${id}/explore?future=${f}`} className="compare__explore">
                    Explore this future
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}

export function SampleLivesScreen() {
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

  if (data && data.archetypes.length === 0) return <ComingSoon kind="samples" title={data.manifest.title} />;
  if (data) return <SampleLives id={id} data={data} />;

  return (
    <main className="explore">
      <header className="explore__head">
        <BackToSim id={id} />
        <h1 className="explore__title" tabIndex={-1}>{error ? loadFailureTitle(error) : 'Sample lives'}</h1>
      </header>
      {error ? <LoadError kind={error} /> : <p className="explore__status">Loading the simulation…</p>}
    </main>
  );
}
