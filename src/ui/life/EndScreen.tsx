/*
 * 2040: who you are now, each thing that matters beside 2026 and beside the same life without your changes, your place among
 * 100 lives like yours, the same choices in the other futures, and your story. Each thing on its own: there is no total.
 */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FIRST_YEAR, FUTURE_IDS, LAST_YEAR, type SimulationData, type Year } from '../../data/schema';
import { namesOf } from '../../life/peopleWords';
import { LITTLE, liveTo } from '../../life/engine';
import { newSeed } from '../../life/luck';
import { MATTER_LABELS, describe } from '../../life/meters';
import { clearSession, lookAt, replayLife, type LifeSession } from '../../life/session';
import type { Hundred, Life, LifeContext, LifeView, Matter, Names, WorldId, YearRecord } from '../../life/types';
import { numbers } from '../../life/words';
import { NewLifeSheet } from '../NewLifeSheet';
import { Sheet } from '../Sheet';
import { futureTone, worldTone } from '../tone';
import { worldName } from '../worldName';
import { CityWay } from './CityView';
import { Did, doneOf, toldOf } from './Did';
import { Events, WhereButton, happenedLines } from './Events';
import { futuresRefs, homeRefs, hundredRefs } from './endRefs';
import { onMap, type ScreenProps } from './Game';
import { MapCard } from './MapCard';
import { People } from './People';
import { ReadAloud, useLifeReading } from './ReadAloud';
import { amongTheHundred, inShort, inTheHome, planLine, quietYears, sinceStart, whoYouAre, withAndWithout, type Place } from './lifeWords';
import { meterRefs } from './meterRefs';
import { livesIn } from './places';
import { decidedIn, decidedWords } from './turningWords';
import { COURSE_LINES, COURSE_REFS, WorldCourse } from './WorldCourse';
import { NumbersChanged, SaveLife } from './SaveLife';

type Waiting = { hundred?: Hundred; failed: boolean };

function useHundred({ client, future, life }: Pick<ScreenProps, 'client' | 'future' | 'life'>): Waiting {
  const [state, setState] = useState<Waiting>({ failed: false });
  useEffect(() => {
    let live = true;
    setState({ failed: false });
    client?.hundred(future, life.character).then(
      (hundred) => live && setState({ hundred, failed: false }),
      (e: unknown) => {
        console.warn(e);
        if (live) setState({ failed: true });
      },
    );
    return () => {
      live = false;
    };
  }, [client, future, life.character]);
  return state;
}

export function EndScreen(props: ScreenProps) {
  const { simId, sim, contexts, life, future, drawn, session, heading, records, without, opened, onClose, onPerson, onWhere, onCity, onAndIf, client } = props;
  const { choices, notes, names } = session;
  const last = { record: records[records.length - 1], before: records[records.length - 2], decided: decidedIn(records[records.length - 2], life.answers?.[LAST_YEAR - 1]), note: notes[LAST_YEAR - 1] };
  const reading = useLifeReading((local) => [`${LAST_YEAR}.`, ...happenedLines(local ? { ...last, names } : { ...last, note: undefined })], props.aloud);
  const ctx = contexts[future];
  const { futures } = sim.manifest;
  // Where Explore and Compare open: the future of this life, or the one a drawn world is nearest to in 2040.
  const near = drawn ? FUTURE_IDS.reduce((a, f) => (drawn.path.weights[LAST_YEAR - FIRST_YEAR][f] > drawn.path.weights[LAST_YEAR - FIRST_YEAR][a] ? f : a)) : future;
  const now = records[records.length - 1].view;
  const start = records[0].view;
  const lived = useMemo(() => records.map((r) => r.view), [records]);
  const other = without[without.length - 1].view;
  const changed = without !== records;
  const matters = life.character.matters;
  const waiting = useHundred(props);
  const [asked, setAsked] = useState(false);
  const tapped = onMap(opened);

  const elsewhere = useMemo(
    () => [
      ...(future === 'drawn' ? [{ id: future, title: 'This drawn world', shortTitle: 'This world', records }] : []),
      ...futures.map((f) => ({ ...f, records: f.id === future ? records : liveTo(life, contexts[f.id], choices, LAST_YEAR) })),
    ],
    [futures, future, records, life, contexts, choices],
  );

  return (
    <>
      <div className="end">
        <p className="visually-hidden" role="status" aria-live={reading.busy.current ? 'off' : undefined}>{waiting.hundred ? 'The 100 lives like yours are ready.' : waiting.failed ? 'The 100 lives could not be calculated.' : ''}</p>
        <p className="end__year" aria-hidden="true">{LAST_YEAR}</p>
        <h1 className="end__title" ref={heading} tabIndex={-1}>
          <span className="visually-hidden">{LAST_YEAR}.</span> {whoYouAre(now)}
        </h1>
        <p className="end__world">
          This was {worldName(futures, future)}. A possible life, not a prediction or advice. <Link to={`/sim/${simId}/about`}>How this works</Link>
        </p>
        <NumbersChanged simId={simId} />
        <CityWay view={now} without={other} onCity={onCity} />

        <Part id="end-last" title={`What happened in ${LAST_YEAR}`}>
          <ReadAloud reading={reading} />
          <Events {...last} onWhere={onWhere} names={names} typedAloud={reading.local} speaking={reading.speaking} />
        </Part>

        <People className="end__part" records={records} names={names} onPerson={onPerson} />

        <Part id="end-matters" title="What matters to you">
          {!changed && <p>You changed nothing in this life, so there is no other version of it to compare with.</p>}
          <ul className="end__things" role="list">
            {matters.map((m) => (
              <Thing key={m} matter={m} now={now} start={start} without={changed ? other : undefined} ctx={ctx} waiting={waiting}
                onWhere={() => onWhere({
                  title: `${MATTER_LABELS[m]}: ${describe(m, now).main}`,
                  refs: [...meterRefs(m, lived, life.character).refs, ...(m === 'money' ? homeRefs([now, start, ...(changed ? [other] : [])], ctx) : []), ...numbers(LITTLE[m])],
                  lines: [...meterRefs(m, lived, life.character).lines, 'It starts from what you entered for 2026, and these numbers move it. The last one says how small a difference counts as “about the same”.'],
                })} />
            ))}
          </ul>
        </Part>

        <Part id="end-hundred" title="100 lives like yours">
          <Lives {...waiting} drawn={drawn !== undefined} />
          {waiting.hundred && (
            <WhereButton about="100 lives like yours" onClick={() => onWhere({ title: '100 lives like yours', ...hundredRefs(life.character, ctx.numbers) })} />
          )}
        </Part>

        {drawn && (
          <Part id="end-world" title="The course this world took">
            <WorldCourse sim={sim} drawn={drawn} />
            <WhereButton about="The course this world took" onClick={() => onWhere({ title: 'The course this world took', refs: COURSE_REFS, lines: COURSE_LINES })} />
          </Part>
        )}

        <Part id="end-futures" title={changed ? 'The same choices in each future' : 'The same life in each future'}>
          <Elsewhere elsewhere={elsewhere} futures={futures} future={future} matters={matters} />
          <WhereButton about="Your 2040 in each future"
            onClick={() => onWhere({ title: 'Your 2040 in each future', everyFuture: true, ...futuresRefs(elsewhere, life.character, changed) })} />
        </Part>

        <Part id="end-story" title="Your story">
          <Story drawn={drawn} records={records} plans={life.plans} answers={life.answers} notes={notes} names={names} onYear={(y) => lookAt(simId, y)} />
        </Part>

        {client && (
          <Part id="end-andif" title="What could have happened">
            <p>Something happens in a year you pick: 100 lives like yours, and your own, with it and without it.</p>
            <button type="button" className="game__other" onClick={() => onAndIf()}>And if?</button>
          </Part>
        )}

        <SaveLife simId={simId} className="end__part" />

        <Part id="end-next" title="What next?">
          <div className="end__next">
            <button type="button" className="game__go" onClick={() => replayLife(simId, { ...life, seed: newSeed(), ...(drawn ? { world: life.world ?? life.seed } : {}) }, future)}>
              {changed ? 'Same choices, new luck' : 'Same life, new luck'}
            </button>
            <button type="button" className="end__replay" data-tone={0} onClick={() => replayLife(simId, drawn ? { ...life, world: newSeed() } : life, 'drawn')}>
              Replay in {drawn ? 'another' : 'a'} drawn world
            </button>
            {futures.filter((f) => f.id !== future).map((f) => (
              <button key={f.id} type="button" className="end__replay" data-tone={futureTone(futures, f.id)} onClick={() => replayLife(simId, life, f.id)}>
                Replay in {f.title}
              </button>
            ))}
            <button type="button" className="game__other" onClick={() => setAsked(true)}>Start a new life</button>
          </div>
          <p className="game__small">A replay starts in {FIRST_YEAR}. Your changes come along, and each one waits for its year. A replay in another {drawn ? 'world' : 'future'} keeps your luck{drawn && ', and new luck keeps this world'}.</p>
          <p className="end__links">
            <Link className="game__link" to={`/sim/${simId}/explore?future=${near}&year=${LAST_YEAR}&level=bucharest`}>Explore {LAST_YEAR} in {drawn ? worldName(futures, near) : 'this future'}</Link>
            <Link className="game__link" to={`/sim/${simId}/compare?future=${near}&year=${LAST_YEAR}&level=bucharest`}>Compare the futures</Link>
            <Link className="game__link" to={`/sim/${simId}`}>{sim.manifest.title} home</Link>
          </p>
        </Part>
      </div>

      {asked && <NewLifeSheet simId={simId} session={session} onStart={() => clearSession(simId)} onClose={() => setAsked(false)} />}

      {tapped && (
        <Sheet title={typeof tapped === 'object' && 'person' in tapped ? `Your people in ${LAST_YEAR}` : `On the map in ${LAST_YEAR}`} onClose={onClose}>
          <MapCard inDialog opened={tapped} session={session} lived={lived} records={records} character={life.character} names={session.names} simId={simId} sim={sim} future={future} drawn={drawn} onWhere={onWhere} />
        </Sheet>
      )}
    </>
  );
}

const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section className="end__part" aria-labelledby={id}>
    <h2 className="game__h2" id={id}>{title}</h2>
    {children}
  </section>
);

type StoryProps = Pick<ScreenProps, 'drawn'> & { records: YearRecord[]; plans: Life['plans']; answers: Life['answers']; notes: LifeSession['notes']; names: Names; onYear: (year: Year) => void };

/** Year by year. Quiet years in a row are one line that opens into its years. */
function Story({ drawn, records, plans = {}, answers = {}, notes, names, onYear }: StoryProps) {
  const crises = (year: Year) => drawn?.told[year - FIRST_YEAR].crises ?? [];
  /** What was chosen in a year stands in the record of the next one, with what became of it. */
  const chose = (year: Year) => toldOf(records[year - FIRST_YEAR + 1], records[year - FIRST_YEAR].view);
  const told = (r: YearRecord) => {
    const { year } = r.view;
    return year === FIRST_YEAR || crises(year).length > 0 || r.events.some((e) => e.kind !== 'quiet') || ((chose(year).length > 0 || plans[year] !== undefined) && year < LAST_YEAR) || notes[year];
  };
  const runs: YearRecord[][] = [];
  for (const r of records) {
    const last = runs[runs.length - 1];
    if (last && !told(r) && !told(last[0])) last.push(r);
    else runs.push([r]);
  }
  const line = (r: YearRecord) => {
    const { year } = r.view;
    const [mine, planned, wrote] = [chose(year), plans[year], notes[year]];
    return (
      <li key={year} className="story-year">
        {year === LAST_YEAR ? <span className="story-year__when">{year}</span> : (
          <button type="button" className="story-year__when" onClick={() => onYear(year)}>
            <span className="visually-hidden">Look at</span> {year}
          </button>
        )}
        <div className="story-year__what">
          {year === FIRST_YEAR && <p>{whoYouAre(r.view)}</p>}
          {r.events.map((e, k) => {
            const who = namesOf(e.who, names);
            return (
              <p key={k} className={e.kind === 'quiet' ? 'story-year__quiet' : undefined}>
                {who && <><span className="event__who">{who}</span>{' '}</>}{e.text}
              </p>
            );
          })}
          {crises(year).map((c) => <p key={c.title}>{c.title}.</p>)}
          {mine.length > 0 && <p className="story-year__mine"><Did told={mine} lead="You chose: " /></p>}
          {decidedIn(r, answers[year]).map((d) => <p key={d.key} className="story-year__mine">You decided {decidedWords(d)}.</p>)}
          {planned !== undefined && year < LAST_YEAR && <p className="story-year__mine">{planLine(planned)}</p>}
          {wrote && <p className="story-year__mine">You wrote: <q>{wrote}</q></p>}
        </div>
      </li>
    );
  };
  return (
    <ol className="story-years" role="list">
      {runs.map((run) => run.length === 1 ? line(run[0]) : (
        <li key={run[0].view.year}>
          <details className="story-run">
            <summary>{quietYears(run.map((r) => r.view))}</summary>
            <ol className="story-years" role="list">{run.map(line)}</ol>
          </details>
        </li>
      ))}
    </ol>
  );
}

type ThingProps = { matter: Matter; now: LifeView; start: LifeView; without?: LifeView; ctx: LifeContext; waiting: Waiting; onWhere: () => void };

function Thing({ matter, now, start, without, ctx, waiting, onWhere }: ThingProps) {
  const name = MATTER_LABELS[matter];
  const owners = matter === 'money' && [now, start, without].some((v) => v?.home.worth !== undefined);
  const among = waiting.hundred && amongTheHundred(matter, now, waiting.hundred, ctx);
  return (
    <li className="thing">
      <h3 className="thing__name">{name}</h3>
      <dl className="thing__lives">
        <Lived when="Now" view={now} matter={matter} withHome={owners} you />
        <Lived when="In 2026" view={start} matter={matter} withHome={owners} />
        {without && <Lived when="Without your changes" view={without} matter={matter} withHome={owners} />}
      </dl>
      <p className="thing__said">
        {without ? withAndWithout(matter, now, without, ctx.numbers[LITTLE[matter]].mid) : `${sinceStart(matter, now, start)}.`}
      </p>
      <div className="thing__among" data-waiting={!waiting.hundred && !waiting.failed || undefined}>
        {among?.place && <Strip {...among.place} />}
        {among ? <p>{among.text}</p> : <p className="game__small">{waiting.failed ? 'The 100 lives could not be calculated.' : 'Living 100 lives like yours…'}</p>}
      </div>
      <WhereButton about={name} onClick={onWhere} />
    </li>
  );
}

function Lived({ when, view, matter, withHome, you }: { when: string; view: LifeView; matter: Matter; withHome: boolean; you?: boolean }) {
  const { main, detail } = describe(matter, view);
  return (
    <div className={you ? 'thing__life thing__life--you' : 'thing__life'}>
      <dt>{when}</dt>
      <dd>
        <span>{main}</span>
        {detail && <small>{detail}</small>}
        {withHome && <small>{inTheHome(view)}</small>}
      </dd>
    </div>
  );
}

/** The others in order, low to high, and where you stand; the sentence below says the same. */
const Strip = ({ below, same, above, of }: Place) => (
  <div className="strip" aria-hidden="true">
    {below > 0 && <i style={{ '--n': below / of } as CSSProperties} />}
    <i className="strip__you" style={{ '--n': same / of } as CSSProperties} />
    {above > 0 && <i style={{ '--n': above / of } as CSSProperties} />}
  </div>
);

function Lives({ hundred, failed, drawn }: Waiting & { drawn: boolean }) {
  if (failed) return <p>The 100 lives could not be calculated. The rest of this page does not need them.</p>;
  if (!hundred) return <p className="lives__waiting">Living 100 lives like yours…</p>;
  const { died, counts } = hundred;
  const living = 100 - died;
  const list: [number, string][] = [
    [counts.working, 'have work'],
    [counts.lostJobOnce, 'lost a job at least once'],
    [counts.ownHome, 'own a home, with or without a loan'],
    [counts.abroad, 'live abroad'],
    [counts.withPartner, 'live with a partner'],
    [counts.separatedOnce, 'separated at least once'],
    [counts.childBorn, 'had a child'],
    [counts.ill, 'have a long-lasting illness'],
  ];
  const singular = (text: string) => text.replace(/^have /, 'has ').replace(/^own /, 'owns ').replace(/^live /, 'lives ');
  return (
    <>
      <p>
        They start as you did, {drawn ? 'each with luck and a drawn world of its own' : 'with luck of their own'}, and make ordinary decisions as often as people do.{' '}
        {died === 0 ? 'All 100 are still living in 2040.' : `${died} of the 100 died before the end of 2040. The numbers here are of the other ${living}.`}
      </p>
      {living > 0 && (
        <>
          <p className="lives__of">Of these {living} lives:</p>
          <ul className="lives" role="list">
            {list.map(([n, text]) => <li key={text}><strong>{n}</strong> {n === 1 ? singular(text) : text}</li>)}
          </ul>
        </>
      )}
    </>
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

type There = { id: WorldId; title: string; shortTitle: string; records: ScreenProps['records'] };

function Elsewhere({ elsewhere, futures, future, matters }: { elsewhere: There[]; futures: SimulationData['manifest']['futures']; future: WorldId; matters: Matter[] }) {
  // One line for each choice that some of the futures do not allow.
  const skipped = elsewhere[0].records.flatMap((r, i) => {
    return doneOf(r).flatMap(({ id }) => {
      const where = elsewhere.filter((f) => doneOf(f.records[i]).some((d) => d.id === id && d.result === 'notPossible'));
      if (!where.length) return [];
      const { title } = toldOf(where[0].records[i], where[0].records[i - 1].view).find((d) => d.id === id)!;
      const places = where.length === elsewhere.length ? (elsewhere.length > 3 ? 'any of these worlds' : 'any of the three futures') : where.map((f) => (f.id === 'drawn' ? 'this world' : f.title)).join(' and ');
      return [`In ${r.view.year - 1} “${title}” was not possible in ${places}, so it changed nothing there.`];
    });
  });
  return (
    <>
      <p>Same person, same luck. Only the world around you differs.</p>
      <div className="elsewhere" role="region" aria-label="Your 2040 in each future" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <td />
              {elsewhere.map((f) => (
                <th key={f.id} scope="col" data-tone={worldTone(futures, f.id)}>
                  {f.shortTitle}{f.id === future && future !== 'drawn' && <small> (this life)</small>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Where you live</th>
              {elsewhere.map((f) => <td key={f.id}>{capital(livesIn(f.records[f.records.length - 1].view))}</td>)}
            </tr>
            {matters.map((m) => (
              <tr key={m}>
                <th scope="row">{MATTER_LABELS[m]}</th>
                {elsewhere.map((f) => <td key={f.id}>{inShort(m, f.records[f.records.length - 1].view)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {skipped.length > 0 && <ul className="elsewhere__skipped" role="list">{skipped.map((s) => <li key={s}>{s}</li>)}</ul>}
    </>
  );
}
