import { useMemo } from 'react';
import { newSeed } from '../../life/luck';
import { levelsNow, lifeLine, playLife, type Answer } from '../../twoLives/life';
import { wishedAnswers, type Chosen } from '../../twoLives/play';
import { LAST_AGE, type PlaceKey } from '../../twoLives/schema';
import { Gap } from './Gap';
import { LifeChart } from './LifeChart';
import { Scenes } from './Scenes';
import { Links, both, once, PLACE_NAMES } from './shared';
import { useGame } from './TwoLives';

const CHOICES: [Chosen, string][] = [['village', 'The village'], ['bucharest', 'Bucharest'], ['between', 'Something in between']];

export const KEEP: { id: string; place: PlaceKey; label: string }[] = [
  { id: 'neighbours', place: 'village', label: 'Neighbours who notice' },
  { id: 'hours', place: 'village', label: 'Shorter workdays' },
  { id: 'children', place: 'village', label: 'Children growing up together' },
  { id: 'privacy', place: 'bucharest', label: 'Privacy' },
  { id: 'hospital', place: 'bucharest', label: 'A modern hospital' },
  { id: 'different', place: 'bucharest', label: 'Freedom to be different' },
  { id: 'people', place: 'bucharest', label: 'More people to meet' },
  { id: 'money', place: 'bucharest', label: 'Earning more if I want' },
];

/** Both lives at 80: after the first life, and once more after the one you wished for. */
export function End() {
  const { data, play, act } = useGame();
  const again = play.stage === 'endAgain';
  const { lives, first } = useMemo(() => {
    const of = (answers: Answer[]) => playLife(data, answers, play.seed);
    const lived = of(play.answers);
    return { lives: again ? of(wishedAnswers(data, play)) : lived, first: again ? lived : undefined };
  }, [data, play, again]);

  return (
    <>
      <Scenes age={LAST_AGE} belonging={both((p) => levelsNow(data, lives, p)[2])} />
      <main className="two">
        <h1 tabIndex={-1}>{again ? 'The life you wished for' : 'You lived to 80. Twice.'}</h1>
        <p className="two__situation">
          {again && 'Only the answers you changed turned out differently. The rest happened as before. '}
          How good life felt at each age. Happiness, calm, and safety and belonging together.
        </p>
        <LifeChart lines={both((p) => lifeLine(data, lives, p))} first={first && both((p) => lifeLine(data, first, p))} />

        <section>
          <h2 id="two-choice">Which life would you choose?</h2>
          <div className="two__choice" role="group" aria-labelledby="two-choice">
            {CHOICES.map(([chosen, label]) => (
              <button key={chosen} type="button" aria-pressed={play.chosen === chosen} onClick={() => act({ do: 'choose', chosen })}>{label}</button>
            ))}
          </div>
        </section>

        {play.chosen && (
          <>
            {!again && <Gap />}
            <section>
              <h2>What would you keep from each?</h2>
              {(['village', 'bucharest'] as const).map((place) => (
                <div key={place} role="group" aria-labelledby={`two-keep-${place}`}>
                  <h3 id={`two-keep-${place}`}>{`From ${place === 'village' ? 'the village' : PLACE_NAMES[place]}`}</h3>
                  <div className="two__keep">
                    {KEEP.filter((k) => k.place === place).map(({ id, label }) => (
                      <button key={id} type="button" aria-pressed={play.keep.includes(id)} onClick={() => act({ do: 'keep', id })}>{label}</button>
                    ))}
                  </div>
                </div>
              ))}
            </section>
            <button type="button" className="two__go two__restart" onClick={once(() => act({ do: 'restart', seed: newSeed() }))}>Live again</button>
          </>
        )}
        <Links />
      </main>
    </>
  );
}
