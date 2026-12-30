/* The rules of a life: answers and a seed of luck give two lives, one in each place. Pure, so the game, the replay, the chart and
 * the evidence report all use the same rules. */
import { luck } from '../life/luck';
import { LAST_AGE, PLACES, SCALE, type Levels, type Moment, type MomentId, type Outcome, type PlaceKey, type TwoLivesData } from './schema';

export type Answer = 0 | 1;
export type Step = { id: MomentId; age: number; outcome: Outcome; before: Levels; after: Levels };
export type Life = Record<PlaceKey, Step[]>;
/** `value` is the mean of the three measures. */
export type LinePoint = { age: number; value: number };

const plus = (a: Levels, b: Levels, times = 1): Levels => [a[0] + b[0] * times, a[1] + b[1] * times, a[2] + b[2] * times];
const shown = (levels: Levels): Levels => levels.map((v) => Math.min(SCALE.max, Math.max(SCALE.min, v))) as Levels;

/** The outcome at a share `u` (0 to 1) of all chances, in the order of the list: worst to best. */
export function drawOutcome(outcomes: Outcome[], u: number): Outcome {
  let reached = 0;
  return outcomes.find((o) => u * 100 < (reached += o.chance)) ?? outcomes[outcomes.length - 1];
}

/**
 * Follows the levels through these outcomes, one for each moment. A setting replaces the one before it; any other effect is whole at
 * its moment and keeps its `stays` share afterwards. Levels are kept inside the scale only where they are shown. `now` is where
 * the life stands once the last moment has faded.
 */
function follow(data: TwoLivesData, place: PlaceKey, outcomes: Outcome[]) {
  let base = data.start[place].levels; // the start and what stays of past moments
  let setting: Levels = [0, 0, 0];
  const steps = outcomes.map((outcome, i) => {
    const before = plus(base, setting);
    let after: Levels;
    if (data.moments[i].kind === 'setting') {
      setting = outcome.effects;
      after = plus(base, setting);
    } else {
      after = plus(before, outcome.effects);
      base = plus(base, outcome.effects, outcome.stays);
    }
    return { before: shown(before), after: shown(after) };
  });
  return { steps, now: shown(plus(base, setting)) };
}

/** The outcome of one answer at one moment. Its luck depends only on the seed, the moment and the answer: it is the same in both
 * places, and an answer that is kept keeps its luck when another one changes. */
export const outcomeOf = ({ id, age, options }: Moment, answer: Answer, place: PlaceKey, seed: string): Outcome =>
  drawOutcome(options[answer][place].outcomes, luck(seed, `two-lives:${id}:${answer}`, age));

/** Plays the answers given so far. */
export function playLife(data: TwoLivesData, answers: Answer[], seed: string): Life {
  const play = (place: PlaceKey): Step[] => {
    const outcomes = answers.map((answer, i) => outcomeOf(data.moments[i], answer, place, seed));
    return follow(data, place, outcomes).steps.map((levels, i) => ({ id: data.moments[i].id, age: data.moments[i].age, outcome: outcomes[i], ...levels }));
  };
  return Object.fromEntries(PLACES.map((place) => [place, play(place)])) as Life;
}

/** Where a life stands after its last moment has faded: the next moment's `before`, or the level at 80. */
export const levelsNow = (data: TwoLivesData, life: Life, place: PlaceKey): Levels =>
  follow(data, place, life[place].map((s) => s.outcome)).now;

const mean = (levels: Levels) => (levels[0] + levels[1] + levels[2]) / 3;

/** Before and after each moment, then the level at 80. */
export function lifeLine(data: TwoLivesData, life: Life, place: PlaceKey): LinePoint[] {
  return [
    ...life[place].flatMap(({ age, before, after }) => [{ age, value: mean(before) }, { age, value: mean(after) }]),
    { age: LAST_AGE, value: mean(levelsNow(data, life, place)) },
  ];
}

/** The average level of a life: the area under its line, divided by its years. */
export function lifeAverage(line: LinePoint[]): number {
  let area = 0;
  for (let i = 1; i < line.length; i++) area += ((line[i].age - line[i - 1].age) * (line[i].value + line[i - 1].value)) / 2;
  return area / LAST_AGE;
}
