/* Below the map: the five areas of a life, and the way on. */
import type { ReactNode } from 'react';
import { AREAS, AREA_NAMES, AREA_OF, type Area } from '../../life/areas';
import { and } from './lifeWords';
import type { Picked } from './yearNow';

/** Drawn with the same line as everything else on the page. */
const SIGNS: Record<Area, ReactNode> = {
  money: <><rect x="2" y="5" width="20" height="14" rx="1.5" /><circle cx="12" cy="12" r="3" /><path d="M5.5 9v6M18.5 9v6" /></>,
  work: <><rect x="2" y="7" width="20" height="13" rx="1.5" /><path d="M8.5 7V4h7v3M2 13h20" /></>,
  family: <><circle cx="8" cy="7" r="3.2" /><path d="M2 20.5v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3" /><circle cx="17.5" cy="11" r="2.4" /><path d="M17 16h1.5a3.5 3.5 0 0 1 3.5 3.5v1" /></>,
  home: <path d="M2.5 11.5 12 3.5l9.5 8M5 9.8v10.7h14V9.8M10 20.5v-6h4v6" />,
  you: <><circle cx="12" cy="7.5" r="4" /><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2" /></>,
};

type Props = {
  open?: Area;
  /** The changes chosen for the year. */
  chosen: readonly Picked[];
  /** A plan for saving made this year, in words. */
  plan?: string;
  /** A tap on the open area closes it. */
  onArea: (area: Area) => void;
  /** Next year and Play, or the ways out of looking back. */
  children: ReactNode;
};

export function AreaBar({ open, chosen, plan, onArea, children }: Props) {
  const titles = (area: Area) => chosen.filter((p) => AREA_OF[p.id] === area).map((p) => p.title);
  const made = (area: Area) => [titles(area).length > 0 && `change${titles(area).length > 1 ? 's' : ''} chosen: ${and(titles(area))}`, area === 'money' && plan].filter(Boolean).join(', ');
  return (
    <div className="areabar">
      <nav className="areabar__areas" aria-label="Your life">
        {AREAS.map((area) => (
          <button key={area} type="button" className="areabar__area" data-area={area} data-chosen={made(area) !== '' || undefined} aria-expanded={open === area}
            aria-label={made(area) ? `${AREA_NAMES[area]}, ${made(area)}` : undefined} onClick={() => onArea(area)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">{SIGNS[area]}</svg>
            <span>{AREA_NAMES[area]}</span>
          </button>
        ))}
      </nav>
      <div className="areabar__go">{children}</div>
    </div>
  );
}
