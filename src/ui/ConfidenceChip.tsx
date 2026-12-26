import type { Confidence } from '../data/schema';
import { CONFIDENCE_LABELS } from './labels';
import './ConfidenceChip.css';

/** How sure a number is, as a word plus a dot (filled, half, ring); the dot is CSS so it adds no text. */
export function ConfidenceChip({ confidence }: { confidence: Confidence }) {
  return <span className={`chip chip--${confidence}`}>{CONFIDENCE_LABELS[confidence]}</span>;
}
