/* "Where does this come from?": every number behind a sentence, a meter or a suggestion, with its label and its source or assumption. */
import { Fragment } from 'react';
import { assumptionText, getIndicator } from '../../data/query';
import { FIRST_YEAR, type FutureId, type SimulationData, type Year } from '../../data/schema';
import type { LifeNumbers, Ref, WorldId } from '../../life/types';
import { worldValue, type DrawnWorld } from '../../life/worldNews';
import { ConfidenceChip } from '../ConfidenceChip';
import { LifeNumberRow } from '../LifeNumberRow';
import { Sheet } from '../Sheet';
import { NoteWithSources, SourceLink } from '../SourceLink';
import { LEVEL_NAMES, withUnit } from '../labels';
import { sharesInWords } from '../worldName';

export type WhereAsked = {
  /** The sentence, meter or suggestion asked about. */
  title: string;
  refs: Ref[];
  /** What else to know about it, in plain sentences. */
  lines?: string[];
  /** It speaks of all three futures: show the city's numbers in each. */
  everyFuture?: boolean;
};

type Props = WhereAsked & { sim: SimulationData; numbers: LifeNumbers; /** Left out before a future is chosen: 2026 is the same in all of them. */ future?: WorldId; /** The world of a drawn life. */ drawn?: DrawnWorld; year: Year; onClose: () => void };

const keyOf = (r: Ref) => ('number' in r ? r.number : `${r.level}/${r.indicator}`);

export function Where({ title, refs, lines = [], everyFuture, sim, numbers, future, drawn, year, onClose }: Props) {
  const once = refs.filter((r, i) => refs.findIndex((x) => keyOf(x) === keyOf(r)) === i);
  const about = once.flatMap((r) => ('number' in r && numbers[r.number] ? [numbers[r.number]] : []));
  const city = once.flatMap((r) => ('indicator' in r ? [r] : []));
  // In 2026 a drawn world is what the others are: today.
  const own = drawn && !everyFuture && year > FIRST_YEAR ? drawn : undefined;
  const futures = everyFuture ? sim.manifest.futures.map((f) => f.id) : [future === undefined || future === 'drawn' ? sim.manifest.futures[0].id : future];
  return (
    <Sheet title="Where does this come from?" onClose={onClose}>
      <div className="where">
        <p className="where__what">{title}</p>
        {lines.map((l) => <p key={l}>{l}</p>)}
        {city.length > 0 && (
          <>
            <h4 className="where__sub">The city in {year}</h4>
            <ul className="lifenum__list where__list" role="list">
              {city.map((r) => own ? <DrawnNumber key={keyOf(r)} sim={sim} drawn={own} year={year} {...r} /> : <CityNumber key={keyOf(r)} sim={sim} futures={futures} named={everyFuture || (future !== undefined && future !== 'drawn')} year={year} {...r} />)}
            </ul>
            {own && (
              <p className="lifenum__meta">
                This world is drawn. In {year} its numbers are a mix of the three written futures: {sharesInWords(sim.manifest.futures, own.path.weights[year - FIRST_YEAR])}.
                What recessions and energy crises do to unemployment, output per person, rents, home prices and energy prices comes on top.
              </p>
            )}
          </>
        )}
        {about.length > 0 && (
          <>
            <h4 className="where__sub">Numbers about people</h4>
            <ul className="lifenum__list where__list" role="list">
              {about.map((n) => <LifeNumberRow key={n.id} data={sim} n={n} />)}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  );
}

type CityProps = { sim: SimulationData; futures: FutureId[]; /** Say which future it is. */ named: boolean; year: Year; indicator: string; level: 'romania' | 'bucharest' };

/** A city number: this year's value in the reader's future, or in each one, labelled as everywhere else in the app. */
function CityNumber({ sim, futures, named, year, indicator, level }: CityProps) {
  const def = sim.manifest.indicators.find((i) => i.id === indicator);
  return (
    <li className="lifenum__row">
      <p className="lifenum__what">{def?.label ?? indicator}, {LEVEL_NAMES[level]}</p>
      {futures.map((future) => {
        const point = getIndicator(sim, future, level, indicator, year);
        const title = sim.manifest.futures.find((f) => f.id === future)?.title ?? future;
        const assumption = assumptionText(sim, point?.assumption);
        if (!point) return <p key={future} className="lifenum__meta">No data for {year}{futures.length > 1 && `, ${title}`}.</p>;
        return (
          <Fragment key={future}>
            <p>
              <strong className="lifenum__value">{withUnit(point.value, def?.unit ?? '')}</strong> <ConfidenceChip confidence={point.confidence} />
            </p>
            <p className="lifenum__meta">{year}{named && `, ${title}`}</p>
            {point.source && <p className="lifenum__meta">Source: <SourceLink data={sim} id={point.source} /></p>}
            {!point.source && assumption && <p className="lifenum__meta">Assumption: <NoteWithSources data={sim} text={assumption} /></p>}
            {point.note && <p className="lifenum__meta"><NoteWithSources data={sim} text={point.note} /></p>}
          </Fragment>
        );
      })}
    </li>
  );
}

/** As finely as the three futures give it: a mix has no more digits than what it is made of. */
function asFineAs(value: number, points: number[]): number {
  let step = 100_000;
  while (step > 0.001 && points.some((p) => Math.abs(p / step - Math.round(p / step)) > 1e-6)) step /= 10;
  return Number((Math.round(value / step) * step).toFixed(3));
}

/** The same in a drawn world: its own value, and those it is a mix of. */
function DrawnNumber({ sim, drawn, year, indicator, level }: Pick<CityProps, 'sim' | 'year' | 'indicator' | 'level'> & { drawn: DrawnWorld }) {
  const def = sim.manifest.indicators.find((i) => i.id === indicator);
  const value = worldValue(sim, drawn, level, indicator, year);
  const written = sim.manifest.futures.flatMap((f) => {
    const point = getIndicator(sim, f.id, level, indicator, year);
    return point ? [{ name: f.shortTitle, value: point.value }] : [];
  });
  const each = written.map((w) => `${w.name} ${withUnit(w.value, def?.unit ?? '')}`);
  return (
    <li className="lifenum__row">
      <p className="lifenum__what">{def?.label ?? indicator}, {LEVEL_NAMES[level]}</p>
      {value === undefined ? <p className="lifenum__meta">No data for {year}.</p> : (
        <>
          <p>
            <strong className="lifenum__value">{withUnit(asFineAs(value, written.map((w) => w.value)), def?.unit ?? '')}</strong> <ConfidenceChip confidence="speculative" />
          </p>
          <p className="lifenum__meta">{year}, in this drawn world. In the three written futures: {each.join('; ')}.</p>
        </>
      )}
    </li>
  );
}
