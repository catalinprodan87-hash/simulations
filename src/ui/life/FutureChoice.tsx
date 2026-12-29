/* The three futures as bands, sized by likelihood like the simulation's first page, and a way to let chance pick. */
import { useState, type CSSProperties, type RefObject } from 'react';
import { assumptionReasoning } from '../../data/query';
import type { FutureId, SimulationData } from '../../data/schema';
import { ConfidenceChip } from '../ConfidenceChip';
import { useIsPhone } from '../media';
import { futureTone } from '../tone';
import '../SimEntry.css';

/** A future drawn by the likelihoods. */
export function drawFuture(futures: SimulationData['manifest']['futures'], random: () => number = Math.random): FutureId {
  let at = random() * futures.reduce((sum, f) => sum + f.likelihood.percent, 0);
  return (futures.find((f) => (at -= f.likelihood.percent) < 0) ?? futures[futures.length - 1]).id;
}

type Props = {
  sim: SimulationData;
  heading: RefObject<HTMLHeadingElement>;
  onBack: () => void;
  onChoose: (future: FutureId) => void;
};

export function FutureChoice({ sim, heading, onBack, onChoose }: Props) {
  const phone = useIsPhone();
  const [why, setWhy] = useState(false);
  const futures = sim.manifest.futures;
  const reasons = [...new Set(futures.map((f) => f.likelihood.assumption))];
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
      <button type="button" className="create__option create__option--centre create__chance"
        onClick={(e) => e.detail <= 1 && onChoose(drawFuture(futures))}>
        Let chance decide
      </button>
      <p className="create__note">Chance follows the likelihoods.</p>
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
