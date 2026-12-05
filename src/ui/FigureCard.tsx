import { MOOD_LABELS, POP_AGE_LABELS, POP_JOB_LABELS } from './labels';
import './Panel.css';

export type FigureCardProps = {
  ageBand: string;
  jobFamily: string;
  mood: string;
  /** The year whose statistics the profile was built from (the year shown when it was picked). */
  year?: number;
};

/** "A child" reads "a child" mid-sentence; "Office and admin" reads "office and admin". */
const inSentence = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

/** A short generated profile. Never a real person: it is built from that year's statistics. */
export function FigureCard({ ageBand, jobFamily, mood, year }: FigureCardProps) {
  const age = POP_AGE_LABELS[ageBand] ?? ageBand;
  const job = inSentence(POP_JOB_LABELS[jobFamily] ?? jobFamily);
  const feeling = MOOD_LABELS[mood] ?? mood;
  return (
    <aside className="figure">
      <p className="figure__tag">
        A generated example built from {year ? `${year} ` : "this year's "}statistics, not a real person.
      </p>
      <p className="figure__line">{`Aged ${age}, ${job}, feeling ${feeling}`}</p>
    </aside>
  );
}
