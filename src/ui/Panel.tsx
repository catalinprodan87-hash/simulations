import { useEffect, useRef, useState } from 'react';
import { getCharacterUpdate, nameAndAge, getHeadlines, indicatorListed, indicatorsAtLevel } from '../data/query';
import type { SimulationData } from '../data/schema';
import type { TimelineState } from '../sim/timeline';
import { CharacterCard } from './CharacterCard';
import { IndicatorChart } from './IndicatorChart';
import { Sheet } from './Sheet';
import { FigureTile } from './FigureTile';
import { LEVEL_NAMES } from './labels';
import './Panel.css';

type PanelProps = {
  data: SimulationData;
  state: TimelineState;
  /** The open character card, when a parent controls it (a tap on the map opens the same card). */
  characterId?: string;
  onCharacterChange?: (id: string | undefined) => void;
  /**
   * The open chart, when a parent controls it. Explore does, so an open chart survives the switch between the phone
   * and desktop layouts (a phone turned sideways), which mounts a new Panel.
   */
  chartId?: string;
  onChartChange?: (id: string | undefined) => void;
};

export function Panel({ data, state, characterId, onCharacterChange, chartId: shownChartId, onChartChange }: PanelProps) {
  const { future, year, level } = state;
  const [ownChartId, setOwnChartId] = useState<string>();
  const chartControlled = onChartChange !== undefined;
  const chartId = chartControlled ? shownChartId : ownChartId;
  const setChartId = chartControlled ? onChartChange : setOwnChartId;
  const [ownCharId, setOwnCharId] = useState<string>();
  const controlled = onCharacterChange !== undefined;
  const charId = controlled ? characterId : ownCharId;
  const setCharId = controlled ? onCharacterChange : setOwnCharId;

  const headingRef = useRef<HTMLHeadingElement>(null);
  const chartListed = chartId !== undefined && indicatorListed(data, level, chartId);
  // Close the chart when its indicator does not exist at the newly chosen level.
  useEffect(() => {
    if (chartId !== undefined && !chartListed) {
      setChartId(undefined);
      // The opener is gone too, so focus would fall to the body: park it on the heading.
      headingRef.current?.focus();
    }
  }, [chartId, chartListed, setChartId]);

  const headlines = getHeadlines(data, future, level, year);
  const indicators = indicatorsAtLevel(data, level);
  const characters = data.futures[future].characters.filter((c) => c.level === level);
  const chartDef = indicators.find((i) => i.id === chartId);
  const character = characters.find((c) => c.id === charId);

  return (
    <section className="panel">
      <h2 className="panel__title" ref={headingRef} tabIndex={-1}>
        {year}: {LEVEL_NAMES[level]}
      </h2>

      <ul className="headlines" aria-label="Headlines">
        {headlines.map((h, i) => (
          <li key={`${i}-${h.title}`} className="headline">
            <strong>{h.title}</strong>
            <span>{h.blurb}</span>
          </li>
        ))}
      </ul>
      {headlines.length === 0 && <p className="panel__empty">No headlines for this year.</p>}

      <h3 className="panel__sub">Indicators</h3>
      <ul className="tiles">
        {indicators.map((def) => (
          <li key={def.id}>
            <FigureTile data={data} future={future} level={level} year={year} def={def} onOpen={setChartId} showStart />
          </li>
        ))}
      </ul>

      {characters.length > 0 && <h3 className="panel__sub">People</h3>}
      <ul className="people">
        {characters.map((c) => (
          <li key={c.id}>
            <button type="button" className="person" onClick={() => setCharId(c.id)}>
              <span className="person__name">
                {nameAndAge(c, year)}
              </span>
              <span className="person__update">{getCharacterUpdate(data, future, c.id, year) ?? 'No update this year.'}</span>
            </button>
          </li>
        ))}
      </ul>

      {chartDef && (
        <Sheet title={`${chartDef.label} (${chartDef.unit})`.replace(/ \(\)$/, '')} onClose={() => setChartId(undefined)}>
          <IndicatorChart data={data} indicatorId={chartDef.id} level={level} future={future} year={year} />
        </Sheet>
      )}
      {character && (
        <Sheet title={character.name} onClose={() => setCharId(undefined)}>
          <CharacterCard character={character} year={year} />
        </Sheet>
      )}
    </section>
  );
}
