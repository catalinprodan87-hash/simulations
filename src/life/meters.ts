/* What matters to the reader: a score for comparing lives, and words for the screen. */
import type { LifeView, Matter } from './types';
import { eur, isShort, percent, plain } from './words';

export const MATTER_LABELS: Record<Matter, string> = {
  money: 'Money',
  work: 'Work',
  time: 'Free time',
  home: 'A home of my own',
  health: 'Health',
  family: 'Family',
  friends: 'Friends',
  learning: 'Learning',
  safety: 'Feeling safe',
};

/** Higher = closer to what matters; null = does not apply to this person now. */
export function score(matter: Matter, view: LifeView): number | null {
  switch (matter) {
    case 'money':
      return view.money.left - (view.money.oneOff ?? 0) / 12;
    case 'work': {
      const { status, chance, lossRisk } = view.work;
      if (status === 'student' || status === 'retired') return null;
      return chance ?? (lossRisk === null ? 0 : 100 - lossRisk);
    }
    case 'time':
      // Hours that are free because there is no job are no gain: a full-time week is counted instead.
      return view.freeAsIfWorking ?? view.free;
    case 'home':
      return view.home.owned;
    case 'health':
      return view.health.ill ? 0 : 100;
    default:
      return view.levels[matter];
  }
}

type LevelStep = 0 | 1 | 2 | 3 | 4;
export const LEVEL_WORDS: Record<'family' | 'friends' | 'learning' | 'safety', readonly [string, string, string, string, string]> = {
  family: ['Very distant', 'Distant', 'Fairly close', 'Close', 'Very close'],
  friends: ['Very distant', 'Distant', 'Fairly close', 'Close', 'Very close'],
  learning: ['Very little', 'A little', 'Some', 'A lot', 'A great deal'],
  safety: ['Not safe', 'Not very safe', 'Fairly safe', 'Safe', 'Very safe'],
};

const housing = (view: LifeView) =>
  view.home.tenure === 'parents' && !view.home.wasParents
    ? 'What you pay there is part of your basic costs'
    : view.money.income <= 0
    ? 'Nothing comes in to pay for housing'
    : view.home.share >= 100
      ? 'Housing takes more than all that comes in'
      : `Housing takes ${percent(view.home.share)} of what comes in`;

export function describe(matter: Matter, view: LifeView): { main: string; detail?: string; level?: LevelStep } {
  switch (matter) {
    case 'money': {
      const { left, savings } = view.money;
      return {
        main: `About ${eur(left)} ${isShort(left) ? 'short' : 'left'} each month`,
        detail: savings < 0 ? `You owe ${eur(savings)}` : savings < 2.5 ? 'Nothing saved' : `${eur(savings)} saved`,
      };
    }
    case 'work': {
      const { status, pay, lossRisk, chance } = view.work;
      if (status === 'student') return { main: 'Studying', detail: `${eur(pay)} a month` };
      if (status === 'retired') return { main: 'Retired', detail: `${eur(pay)} a month` };
      if (status === 'out') {
        return { main: 'Out of work', detail: chance ? `${percent(chance)} chance of work within a year` : `Not looking, because of ${chance === null ? 'the care for a parent' : 'illness'}` };
      }
      return { main: `${percent(lossRisk ?? 0)} chance of losing the job in a year`, detail: `${eur(pay)} a month` };
    }
    case 'time':
      return { main: `${plain(view.free)} free hours a week` };
    case 'home': {
      const main = view.home.tenure === 'own' ? 'You own your home' : view.home.tenure === 'loan' ? `${percent(view.home.owned)} of your home is yours` : view.home.wasParents ? "You live in the home that was your parents'" : view.home.tenure === 'parents' ? "You live in your parents' home" : 'You rent';
      return { main, detail: housing(view) };
    }
    case 'health':
      return { main: view.health.ill ? 'A long-lasting illness' : 'No long-lasting illness' };
    default: {
      const level = Math.max(0, Math.min(4, Math.floor(view.levels[matter] / 20))) as LevelStep;
      return { main: LEVEL_WORDS[matter][level], level };
    }
  }
}
