import { useEffect, useRef, useState } from 'react';
import { getCharacterUpdate, getHeadlines, getIndicator, trendArrow } from '../data/query';
import type { SimulationData } from '../data/schema';
import type { TimelineState } from '../sim/timeline';
import { CharacterCard } from './CharacterCard';
import { IndicatorChart } from './IndicatorChart';
import { LEVEL_NAMES, formatValue } from './labels';
import './Panel.css';

const ARROW_WORDS = { '↑': 'rising', '↓': 'falling', '→': 'steady', '': '' } as const;

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // Keep the latest onClose without re-subscribing the key handler on every render.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    dialog?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return closeRef.current();
      if (e.key !== 'Tab' || !dialog) return;
      // Keep Tab inside the dialog.
      const items = Array.from(dialog.querySelectorAll<HTMLElement>('button, [href], input, [tabindex]:not([tabindex="-1"])'));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (opener && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <div className="sheet__backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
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

function indicatorListed(data: SimulationData, level: TimelineState['level'], id: string): boolean {
  return Object.values(data.futures).some((f) => f.indicators.some((s) => s.level === level && s.indicator === id));
}

export function Panel({ data, state }: { data: SimulationData; state: TimelineState }) {
  const { future, year, level } = state;
  const [chartId, setChartId] = useState<string>();
  const [charId, setCharId] = useState<string>();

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
