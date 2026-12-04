import { useEffect, useState } from 'react';
import { getCharacterUpdate, getHeadlines, getIndicator, trendArrow } from '../data/query';
import type { SimulationData } from '../data/schema';
import type { TimelineState } from '../sim/timeline';
import { CharacterCard } from './CharacterCard';
import { IndicatorChart } from './IndicatorChart';
import { Sheet } from './Sheet';
import { LEVEL_NAMES, formatValue } from './labels';
import './Panel.css';

const ARROW_WORDS = { '↑': 'rising', '↓': 'falling', '→': 'steady', '': '' } as const;

function indicatorListed(data: SimulationData, level: TimelineState['level'], id: string): boolean {
  return Object.values(data.futures).some((f) => f.indicators.some((s) => s.level === level && s.indicator === id));
}

type PanelProps = {
  data: SimulationData;
  state: TimelineState;
  /** The open character card, when a parent controls it (a tap on the map opens the same card). */
  characterId?: string;
  onCharacterChange?: (id: string | undefined) => void;
};

export function Panel({ data, state, characterId, onCharacterChange }: PanelProps) {
  const { future, year, level } = state;
  const [chartId, setChartId] = useState<string>();
  const [ownCharId, setOwnCharId] = useState<string>();
  const controlled = onCharacterChange !== undefined;
  const charId = controlled ? characterId : ownCharId;
  const setCharId = controlled ? onCharacterChange : setOwnCharId;

  const chartListed = chartId !== undefined && indicatorListed(data, level, chartId);
  // Close the chart when its indicator does not exist at the newly chosen level.
  useEffect(() => {
    if (chartId !== undefined && !chartListed) setChartId(undefined);
  }, [chartId, chartListed]);

  const headlines = getHeadlines(data, future, level, year);
  const present = new Set(
    Object.values(data.futures).flatMap((f) => f.indicators.filter((s) => s.level === level).map((s) => s.indicator)),
  );
  const indicators = data.manifest.indicators.filter((i) => present.has(i.id));
  const characters = data.futures[future].characters.filter((c) => c.level === level);
  const chartDef = indicators.find((i) => i.id === chartId);
  const character = characters.find((c) => c.id === charId);

  return (
    <section className="panel">
      <h2 className="panel__title">
        {year}: {LEVEL_NAMES[level]}
      </h2>

      <ul className="headlines" aria-label="Headlines">
        {headlines.map((h) => (
          <li key={h.title} className="headline">
            <strong>{h.title}</strong>
            <span>{h.blurb}</span>
          </li>
        ))}
      </ul>
      {headlines.length === 0 && <p className="panel__empty">No headlines for this year.</p>}

      <h3 className="panel__sub">Indicators</h3>
      <ul className="indicators">
        {indicators.map((def) => {
          const point = getIndicator(data, future, level, def.id, year);
          const prev = getIndicator(data, future, level, def.id, year - 1);
          const arrow = trendArrow(prev?.value, point?.value);
          return (
            <li key={def.id}>
              <button type="button" className="indicator" onClick={() => setChartId(def.id)}>
                <span className="indicator__label">{def.label}</span>
                {point ? (
                  <span className="indicator__value">
                    {formatValue(point.value)} <small>{def.unit}</small>
                    {arrow && (
                      <span className="indicator__arrow">
                        {' '}
                        <span aria-hidden="true">{arrow}</span>
                        <span className="sr-only">, {ARROW_WORDS[arrow]}</span>
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="indicator__value indicator__value--none">
                    — <small>no data</small>
                  </span>
                )}
                <span className="sr-only">, open chart</span>
              </button>
            </li>
          );
        })}
      </ul>

      {characters.length > 0 && <h3 className="panel__sub">People</h3>}
      <ul className="people">
        {characters.map((c) => (
          <li key={c.id}>
            <button type="button" className="person" onClick={() => setCharId(c.id)}>
              <span className="person__name">
                {c.name}, {c.age2026 + year - data.manifest.firstYear}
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
