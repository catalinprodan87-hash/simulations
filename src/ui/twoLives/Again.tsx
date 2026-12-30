import { useMemo } from 'react';
import { playLife, type Answer } from '../../twoLives/life';
import { changedMoments, wishedAnswers } from '../../twoLives/play';
import { Scenes } from './Scenes';
import { Foot, Links, Outcomes, asYou, both, once, titleOf } from './shared';
import { useGame } from './TwoLives';

/** One moment you wished you had answered differently: what happened, and what would have. */
export function Again() {
  const { data, play, act } = useGame();
  const changed = changedMoments(data, play);
  const at = changed[play.at];
  const moment = data.moments[at];
  const { did, wished } = useMemo(() => {
    const of = (answers: Answer[]) => ({ answers, life: playLife(data, answers, play.seed) });
    return { did: of(play.answers), wished: of(wishedAnswers(data, play)) };
  }, [data, play]);

  return (
    <>
      <Scenes age={moment.age} belonging={both((p) => wished.life[p][at].after[2])} />
      <main className="two">
        <h1 tabIndex={-1}>{titleOf(moment)}</h1>
        <p className="two__situation">{moment.situation}</p>
        {([['What you did', did], ['What you wished', wished]] as const).map(([name, { answers, life }]) => (
          <section key={name}>
            <h2>{name}: {asYou(moment.options[answers[at]].label)}</h2>
            <Outcomes heading="h3" texts={both((p) => life[p][at].outcome.text)} />
          </section>
        ))}
        <Foot stays>
          <button type="button" className="two__go" onClick={once(() => act({ do: 'next' }))}>
            {play.at === changed.length - 1 ? 'See the life you wished for' : 'Next'}
          </button>
        </Foot>
        <Links />
      </main>
    </>
  );
}
