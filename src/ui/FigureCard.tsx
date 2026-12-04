import './Panel.css';

export type FigureCardProps = { ageBand: string; jobFamily: string; mood: string };

/** A short generated profile. Never a real person: it is built from that year's statistics. */
export function FigureCard({ ageBand, jobFamily, mood }: FigureCardProps) {
  return (
    <aside className="figure">
      <p className="figure__tag">A generated example built from this year's statistics, not a real person.</p>
      <p className="figure__line">
        Age {ageBand} · {jobFamily} · feeling {mood}
      </p>
    </aside>
  );
}
