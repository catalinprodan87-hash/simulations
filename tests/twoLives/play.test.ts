import { describe, expect, it } from 'vitest';
import { changedMoments, countWishes, newPlay, reducePlay, wishedAnswers, type Action, type Play, type Wish } from '../../src/twoLives/play';
import { makeTwoLives } from './makeTwoLives';

const data = makeTwoLives();
const run = (play: Play, ...actions: Action[]) => actions.reduce((p, a) => reducePlay(data, p, a), play);
const next: Action = { do: 'next' };
const answer = (a: 0 | 1): Action => ({ do: 'answer', answer: a });
const wish = (w: Wish): Action => ({ do: 'wish', wish: w });

/** Plays every moment with answer 0; the unsaid moments get these wishes in turn. */
function toEnd(wishes: Wish[], from = newPlay('luck')): Play {
  let play = from;
  let w = 0;
  for (const m of data.moments) play = run(play, answer(0), m.kind === 'unsaid' ? wish(wishes[w++]) : next);
  return play;
}

describe('playing a life', () => {
  it('answer, next, and on an unsaid moment a wish instead of next', () => {
    let play = run(newPlay('luck'), answer(1));
    expect(play).toMatchObject({ answers: [1], shown: true, at: 0, stage: 'life' });
    play = run(play, next);
    expect(play).toMatchObject({ shown: false, at: 1 });
    play = run(play, answer(0), next, answer(0));
    expect(play).toMatchObject({ at: 2, shown: true });
    expect(run(play, next)).toBe(play);
    expect(run(play, wish('other'))).toMatchObject({ at: 3, shown: false, wishes: { sad: 'other' } });
  });

  it('nothing is asked twice: an answer or a wish out of turn changes nothing', () => {
    const start = newPlay('luck');
    expect(run(start, next)).toBe(start);
    expect(run(start, wish('same'))).toBe(start);
    const shown = run(start, answer(0));
    expect(run(shown, answer(1))).toBe(shown);
    expect(run(shown, wish('same'))).toBe(shown);
  });

  it('back forgets the last answer and its wish', () => {
    const play = run(newPlay('luck'), answer(0), next, answer(0), next, answer(0), wish('other'));
    const back = run(play, { do: 'back' });
    expect(back).toMatchObject({ at: 2, shown: false, answers: [0, 0] });
    expect(back.wishes.sad).toBeUndefined();
    expect(countWishes(back)).toEqual({ other: 0, unsure: 0 });
    expect(run(back, answer(1), { do: 'back' })).toMatchObject({ at: 2, shown: false, answers: [0, 0] });
    const start = newPlay('luck');
    expect(run(start, { do: 'back' })).toBe(start);
  });

  it('the last moment leads to the end', () => expect(toEnd(['same', 'same', 'same', 'same'])).toMatchObject({ stage: 'end' }));

  it('wished answers flip only "other"', () => {
    const play = toEnd(['other', 'same', 'unsure', 'other']);
    expect(wishedAnswers(data, play)).toEqual([0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0]);
    expect(changedMoments(data, play)).toEqual([2, 9]);
    expect(countWishes(play)).toEqual({ other: 2, unsure: 1 });
  });

  it('the wished life has the seed, the answers and the wishes of the first, and asks again which life you choose', () => {
    const first = run(toEnd(['other', 'same', 'same', 'same']), { do: 'choose', chosen: 'village' });
    const again = run(first, { do: 'liveWished' });
    expect(again).toMatchObject({ stage: 'again', at: 0, seed: first.seed, answers: first.answers, wishes: first.wishes });
    expect(again.chosen).toBeUndefined();
  });

  it('liveWished does nothing when no wish differs, or before the end', () => {
    const play = toEnd(['same', 'unsure', 'same', 'same']);
    expect(run(play, { do: 'liveWished' })).toBe(play);
    const early = run(newPlay('luck'), answer(0));
    expect(run(early, { do: 'liveWished' })).toBe(early);
  });

  it('the replay goes through the changed moments only, then to the second end', () => {
    let play = run(toEnd(['other', 'same', 'other', 'same']), { do: 'liveWished' }, next);
    expect(play).toMatchObject({ stage: 'again', at: 1 });
    play = run(play, next);
    expect(play.stage).toBe('endAgain');
    expect(run(play, { do: 'liveWished' })).toBe(play);
  });

  it('back does nothing at the end and in the replay', () => {
    const end = toEnd(['other', 'same', 'same', 'same']);
    expect(run(end, { do: 'back' })).toBe(end);
    const again = run(end, { do: 'liveWished' });
    expect(run(again, { do: 'back' })).toBe(again);
  });

  it('you choose a life at the end only, and may change your mind', () => {
    const start = newPlay('luck');
    expect(run(start, { do: 'choose', chosen: 'village' })).toBe(start);
    const end = toEnd(['same', 'same', 'same', 'same']);
    expect(run(end, { do: 'choose', chosen: 'village' }, { do: 'choose', chosen: 'between' }).chosen).toBe('between');
  });

  it('what you keep can be picked and put back, and lasts into the replay', () => {
    const play = run(toEnd(['other', 'same', 'same', 'same']), { do: 'keep', id: 'a' }, { do: 'keep', id: 'b' }, { do: 'keep', id: 'a' }, { do: 'liveWished' });
    expect(play.keep).toEqual(['b']);
  });

  it('restart takes a new seed and forgets everything', () => {
    const play = run(toEnd(['other', 'same', 'same', 'same']), { do: 'keep', id: 'a' }, { do: 'restart', seed: 'other' });
    expect(play).toEqual(newPlay('other'));
  });
});
