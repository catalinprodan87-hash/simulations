/* The world of the life: drawn, because nobody knows which one comes, or one of the three written futures, as bands sized by likelihood. */
import { useState, type CSSProperties, type RefObject } from 'react';
import { assumptionReasoning } from '../../data/query';
import type { SimulationData } from '../../data/schema';
import type { WorldId } from '../../life/types';
import { ConfidenceChip } from '../ConfidenceChip';
import { useIsPhone } from '../media';
import { futureTone } from '../tone';
import '../SimEntry.css';

type Props = {
  sim: SimulationData;
  heading: RefObject<HTMLHeadingElement>;
  onBack: () => void;
  onChoose: (future: WorldId) => void;
};

export function FutureChoice({ sim, heading, onBack, onChoose }: Props) {
  const phone = useIsPhone();
  const [why, setWhy] = useState(false);
  const futures = sim.manifest.futures;
  const reasons = [...new Set(futures.map((f) => f.likelihood.assumption))];
  const odds = futures.map((f) => `${f.shortTitle} ${f.likelihood.percent}%`);
  return (
    <main className="create create--futures">
      <div className="create__bar">
        <button type="button" className="create__link" onClick={onBack}>
          Back
        </button>
      </div>
      <h1 className="create__question" ref={heading} tabIndex={-1}>
        Choose your future
      </h1>
      <p className="create__hint">The same life meets a different world in each one.</p>
      <button type="button" className="create__option create__unknown" aria-labelledby="unknown-title" aria-describedby="unknown-text" onClick={(e) => e.detail <= 1 && onChoose('drawn')}>
        <span className="create__unknown-title" id="unknown-title">Nobody knows</span>{' '}
        <span className="create__unknown-text" id="unknown-text">
          The world is drawn for this life. It starts as a mix of the three futures below, by how likely each one is: {odds.slice(0, -1).join(', ')} and {odds[odds.length - 1]}.
          Every year it moves, mostly by chance, and a recession or an energy crisis can come. Over the years most worlds come close to one of the three. Which one, you see only as you live it.
        </span>
      </button>
      <h2 className="create__compare">To compare</h2>
      <p className="create__hint">Three futures written from 2026 to 2040. Nothing in the world is left to chance in them, only your own luck.</p>
      <div className="create__likely">
        <span>How likely each one is</span>
        <ConfidenceChip confidence={futures[0].likelihood.confidence} />
      </div>
      <ul className="bands">
        {futures.map((f) => (
          <li key={f.id} className="band">
            <button type="button" className="band__link create__band" data-tone={futureTone(futures, f.id)}
              style={{ '--pct': f.likelihood.percent } as CSSProperties}
              onClick={(e) => e.detail <= 1 && onChoose(f.id)}>
              <span className="band__text">
                <span className="band__title">{f.title}</span>{' '}
                <span className="band__desc">{phone ? f.tagline : f.summary}</span>
              </span>
              <span className="band__odds">
                <span className="band__pct">{f.likelihood.percent}<span className="band__sign">%</span></span>{' '}
                <span className="band__likely">likely</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="create__link" aria-expanded={why} aria-controls="create-why" onClick={() => setWhy(!why)}>
        Why these likelihoods?
      </button>
      <div id="create-why" className="create__note" hidden={!why}>
        {reasons.map((id) => (
          <p key={id}>{assumptionReasoning(sim, id) ?? 'No reasoning recorded for these estimates.'}</p>
        ))}
      </div>
    </main>
  );
}
