import { createContext, useContext, useEffect, useReducer, useState } from 'react';
import type { ComponentType, Dispatch } from 'react';
import { useMatch } from 'react-router-dom';
import { newSeed } from '../../life/luck';
import { loadTwoLives } from '../../twoLives/load';
import { newPlay, reducePlay, type Action, type Play } from '../../twoLives/play';
import type { TwoLivesData } from '../../twoLives/schema';
import { Again } from './Again';
import { End } from './End';
import { HowItWorks } from './HowItWorks';
import { Moment } from './Moment';
import { useFocusOn, useOneTapAScreen } from './shared';
import { Waiting } from './Waiting';
import './TwoLives.css';

type Game = { data: TwoLivesData; play: Play; act: Dispatch<Action> };
const GameContext = createContext<Game | null>(null);

/** The game being played. Only for screens inside `TwoLives`. */
export function useGame(): Game {
  const game = useContext(GameContext);
  if (!game) throw new Error('useGame outside TwoLives');
  return game;
}

const SCREENS: Record<Play['stage'], ComponentType> = { life: Moment, end: End, again: Again, endAgain: End };

/** Holds the life being played, and shows its screen or "How this works". The life lasts until the game is left or reloaded. */
function GameScreens({ data }: { data: TwoLivesData }) {
  const [play, act] = useReducer((p: Play, a: Action) => reducePlay(data, p, a), undefined, () => newPlay(newSeed()));
  const reading = useMatch('/sim/two-lives/about');
  const at = `${play.stage} ${play.at} ${play.shown}`;
  useFocusOn(at);
  const onlyOneTap = useOneTapAScreen(`${at} ${!!reading}`);
  const Screen = reading ? HowItWorks : SCREENS[play.stage];
  return (
    <GameContext.Provider value={{ data, play, act }}>
      <div className="two__game" onClickCapture={onlyOneTap}>
        <Screen />
      </div>
    </GameContext.Provider>
  );
}

export function TwoLives() {
  const [state, setState] = useState<TwoLivesData | 'loading' | 'failed'>('loading');
  useEffect(() => {
    let here = true;
    loadTwoLives().then((data) => here && setState(data), () => here && setState('failed'));
    return () => {
      here = false;
    };
  }, []);
  if (typeof state === 'string') return <Waiting failed={state === 'failed'} />;
  return <GameScreens data={state} />;
}
