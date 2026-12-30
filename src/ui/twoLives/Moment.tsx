import { useMemo } from 'react';
import { levelsNow, playLife, type Answer } from '../../twoLives/life';
import type { Wish } from '../../twoLives/play';
import type { Levels, PlaceKey } from '../../twoLives/schema';
import { Bars } from './Bars';
import { Scenes } from './Scenes';
import { Foot, Links, Outcomes, RESULT, asYou, both, titleOf } from './shared';
import { useGame } from './TwoLives';

const WISHES: [Wish, string][] = [['same', 'The same'], ['other', 'The other one'], ['unsure', 'Not sure']];

/** One moment of the life: first the question, then what happened in both places. */
export function Moment() {
  const { data, play, act } = useGame();
  const moment = data.moments[play.at];
  const life = useMemo(() => playLife(data, play.answers, play.seed), [data, play.answers, play.seed]);

  const step = (place: PlaceKey) => life[place][play.at];
  const levels = both((p) => (play.shown ? step(p).after : levelsNow(data, life, p)));
  const change = (p: PlaceKey) => step(p).after.map((v, i) => v - step(p).before[i]) as Levels;
  const last = play.at === data.moments.length - 1;

  return (
    <>
      <Scenes age={moment.age} belonging={both((p) => levels[p][2])} />
      <main className="two">
        {!play.at && !play.shown && (
          <>
            <p className="two__opening">Live one life twice: in a small village and in Bucharest. The village is invented.</p>
            <Links />
          </>
        )}
        <div className="two__progress" aria-hidden="true">
          {data.moments.map((m, i) => <i key={m.id} data-on={i <= play.at} />)}
        </div>
        <h1 tabIndex={-1}>{titleOf(moment)}</h1>

        {play.shown ? (
          <>
            <div id={RESULT} className="two__result" tabIndex={-1}>
              <p className="two__situation">You chose: {asYou(moment.options[play.answers[play.at]].label)}.</p>
              <Outcomes texts={both((p) => step(p).outcome.text)} />
              {moment.care && <p className="two__care">{moment.care}</p>}
            </div>
            <Bars levels={levels} change={both(change)} />
          </>
        ) : (
          <>
            <p className="two__situation">{moment.situation}</p>
            {moment.kind !== 'setting' && <p className="two__ask">What would you really do?</p>}
            <div className="two__answers">
              {moment.options.map((option, i) => (
                <button key={option.label} type="button" onClick={() => act({ do: 'answer', answer: i as Answer })}>
                  {option.label}
                </button>
              ))}
            </div>
            {play.at > 0 && <Bars levels={levels} />}
          </>
        )}

        {play.answers.length > 0 && (
          <Foot stays={!play.shown ? undefined : moment.kind === 'unsaid' ? 'wish' : 'always'}>
            {play.shown && moment.kind === 'unsaid' && (
              <div className="two__wish" role="group" aria-labelledby="two-wish">
                <p id="two-wish">And what do you wish you would do?</p>
                {WISHES.map(([wish, label]) => (
                  <button key={wish} type="button" onClick={() => act({ do: 'wish', wish })}>{label}</button>
                ))}
              </div>
            )}
            <button type="button" className="two__quiet" onClick={() => act({ do: 'back' })}>Go back one step</button>
            {play.shown && moment.kind !== 'unsaid' && (
              <button type="button" className="two__go" onClick={() => act({ do: 'next' })}>{last ? 'See both lives' : 'Next'}</button>
            )}
          </Foot>
        )}
        {(play.at > 0 || play.shown) && <Links />}
      </main>
    </>
  );
}
