import { useEffect, useState } from 'react';
import { getCharacterUpdate, getHeadlines, getIndicator, trendArrow } from '../data/query';
import type { SimulationData } from '../data/schema';
import type { TimelineState } from '../sim/timeline';
import { CharacterCard } from './CharacterCard';
import { IndicatorChart } from './IndicatorChart';
import { LEVEL_NAMES, formatValue } from './labels';
import './Panel.css';

const ARROW_WORDS = { '↑': 'rising', '↓': 'falling', '→': 'flat', '': '' } as const;

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet__backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet__head">
          <h3 className="sheet__title">{title}</h3>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Panel({ data, state }: { data: SimulationData; state: TimelineState }) {
  const { future, year, level } = state;
  const [chartId, setChartId] = useState<string>();
  const [charId, setCharId] = useState<string>();

  const headlines = getHeadlines(data, future, level, year);
  const present = new Set(
    Object.values(data.futures).flatMap((f) => f.indicators.filter((s) => s.level === level).map((s) => s.indicator)),
  );
  const indicators = data.manifest.indicators.filter((i) => present.has(i.id));
  const characters = data.futures[future].characters.filter((c) => c.level === level);
  const chartDef = data.manifest.indicators.find((i) => i.id === chartId);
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
              <button type="button" className="indicator" aria-label={`Open chart: ${def.label}`} onClick={() => setChartId(def.id)}>
                <span className="indicator__label">{def.label}</span>
                {point ? (
                  <span className="indicator__value">
                    {formatValue(point.value)} <small>{def.unit}</small>
                    {arrow && (
                      <span className="indicator__arrow" title={ARROW_WORDS[arrow]}>
                        {' '}
                        {arrow}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="indicator__value indicator__value--none">
                    — <small>no data</small>
                  </span>
                )}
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
