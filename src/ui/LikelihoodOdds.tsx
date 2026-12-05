import type { Confidence } from '../data/schema';
import { CONFIDENCE_LABELS } from './labels';

/** "40% likely" plus the confidence badge ("Speculative"), the same wherever a future is offered. */
export function LikelihoodOdds({ percent, confidence }: { percent: number; confidence: Confidence }) {
  return (
    <>
      {percent}% likely <span className={`badge badge--${confidence}`}>{CONFIDENCE_LABELS[confidence]}</span>
    </>
  );
}
