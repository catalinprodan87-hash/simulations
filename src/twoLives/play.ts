/* Where the player is: the first life, its end, the replay with the wished answers, and the second end. */
import type { Answer } from './life';
import type { MomentId, TwoLivesData } from './schema';

export type Wish = 'same' | 'other' | 'unsure';
export type Chosen = 'village' | 'bucharest' | 'between';
export type Play = {
  seed: string;
  /** The answers of the first life. The replay leaves them as they are: both lives are shown side by side. */
  answers: Answer[];
  wishes: Partial<Record<MomentId, Wish>>;
  /** The outcome of the current moment is on show. */
  shown: boolean;
  stage: 'life' | 'end' | 'again' | 'endAgain';
  /** In the first life: the index of the moment. In the replay: the index within `changedMoments`. */
  at: number;
  chosen?: Chosen;
  /** Ids of what the player would keep from each place. */
  keep: string[];
};
export type Action =
  | { do: 'answer'; answer: Answer }
  | { do: 'wish'; wish: Wish }
  | { do: 'next' }
  | { do: 'back' }
  | { do: 'choose'; chosen: Chosen }
  | { do: 'keep'; id: string }
  | { do: 'liveWished' }
  | { do: 'restart'; seed: string };

export const newPlay = (seed: string): Play => ({ seed, answers: [], wishes: {}, shown: false, stage: 'life', at: 0, keep: [] });

/** The answers of the wished life: "the other one" flips an answer; the same, not sure and no wish keep it. */
export const wishedAnswers = (data: TwoLivesData, play: Play): Answer[] =>
  play.answers.map((a, i) => (play.wishes[data.moments[i].id] === 'other' ? (a === 0 ? 1 : 0) : a));

/** The moments whose answer the wishes change, as indexes into `data.moments`. */
export const changedMoments = (data: TwoLivesData, play: Play): number[] =>
  play.answers.flatMap((_, i) => (play.wishes[data.moments[i].id] === 'other' ? [i] : []));

export function countWishes(play: Play): { other: number; unsure: number } {
  const all = Object.values(play.wishes);
  return { other: all.filter((w) => w === 'other').length, unsure: all.filter((w) => w === 'unsure').length };
}

/** An action that does not fit where the player is returns the same play, so a double tap changes nothing. */
export function reducePlay(data: TwoLivesData, play: Play, action: Action): Play {
  const moment = data.moments[play.at];
  const inLife = play.stage === 'life';
  const atEnd = play.stage === 'end' || play.stage === 'endAgain';
  const onward = (): Play => (play.at + 1 < data.moments.length ? { ...play, shown: false, at: play.at + 1 } : { ...play, shown: false, stage: 'end' });

  switch (action.do) {
    case 'answer':
      return inLife && !play.shown ? { ...play, answers: [...play.answers, action.answer], shown: true } : play;
    case 'wish':
      return inLife && play.shown && moment.kind === 'unsaid' ? { ...onward(), wishes: { ...play.wishes, [moment.id]: action.wish } } : play;
    case 'next':
      if (play.stage === 'again') return play.at + 1 < changedMoments(data, play).length ? { ...play, at: play.at + 1 } : { ...play, stage: 'endAgain' };
      return inLife && play.shown && moment.kind !== 'unsaid' ? onward() : play;
    case 'back': {
      if (!inLife || play.answers.length === 0) return play;
      const at = play.answers.length - 1;
      const { [data.moments[at].id]: _forgotten, ...wishes } = play.wishes;
      return { ...play, answers: play.answers.slice(0, -1), wishes, shown: false, at };
    }
    case 'choose':
      return atEnd ? { ...play, chosen: action.chosen } : play;
    case 'keep':
      if (!atEnd) return play;
      return { ...play, keep: play.keep.includes(action.id) ? play.keep.filter((id) => id !== action.id) : [...play.keep, action.id] };
    case 'liveWished':
      return play.stage === 'end' && changedMoments(data, play).length > 0 ? { ...play, stage: 'again', at: 0, chosen: undefined } : play;
    case 'restart':
      return newPlay(action.seed);
  }
}
