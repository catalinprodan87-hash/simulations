import type { Confidence } from '../data/schema';
import { ConfidenceChip } from './ConfidenceChip';

/** "40% likely" plus the confidence chip ("Speculative"), the same wherever a future is offered. */
export function LikelihoodOdds({ percent, confidence }: { percent: number; confidence: Confidence }) {
  return (
    <>
      {percent}% likely <ConfidenceChip confidence={confidence} />
    </>
  );
}
