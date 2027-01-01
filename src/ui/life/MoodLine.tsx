/* How the reader feels in this life, where it is known, with a help line while it is low. */
import type { YearRecord } from '../../life/types';
import { HelpLine } from './HelpLine';
import { moodWords } from './memoryWords';

/** `records`: every year from 2026 to the one on show. */
export function MoodLine({ records }: { records: YearRecord[] }) {
  const mood = moodWords(records);
  if (!mood) return null;
  return (
    <>
      <p>{mood.text}.</p>
      {mood.low && <HelpLine id="mood" />}
    </>
  );
}
