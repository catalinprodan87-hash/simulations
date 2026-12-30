import { countWishes } from '../../twoLives/play';
import { MOMENTS } from '../../twoLives/schema';
import { once } from './shared';
import { useGame } from './TwoLives';

const ASKED = MOMENTS.filter(([, , kind]) => kind === 'unsaid').length;
const inMoments = (n: number) => (n === ASKED ? `In all ${n} moments` : `In ${n} of ${ASKED} moments`);

/** How far what you would do lies from what you wish, counted and not judged. */
export function gapText(other: number, unsure: number): string {
  if (!other && !unsure) return `In all ${ASKED} moments, you would do what you wish you would do.`;
  if (!other) return `${inMoments(unsure)}, you were not sure what you wished.`;
  return `${inMoments(other)}, you wished for something else.${unsure ? ` In ${unsure}, you were not sure.` : ''}`;
}

export function Gap() {
  const { play, act } = useGame();
  const { other, unsure } = countWishes(play);
  return (
    <section>
      <h2>What you would do, and what you wish</h2>
      <p>{gapText(other, unsure)}</p>
      {other > 0 && (
        <button type="button" className="two__wished" onClick={once(() => act({ do: 'liveWished' }))}>Live the life you wished for</button>
      )}
    </section>
  );
}
