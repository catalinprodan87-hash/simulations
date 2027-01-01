/* A random life whose reader answers what it asks. */
import { liveTo } from '../../src/life/engine';
import { luck } from '../../src/life/luck';
import { momentOf, type Answers } from '../../src/life/moments';
import type { Choices, Life, LifeContext, YearRecord } from '../../src/life/types';

/** Four questions of five are answered, each answer that is possible as likely as another. */
export function answered(life: Life, context: LifeContext, choices: Choices): { life: Life; lived: YearRecord[] } {
  const answers: Partial<Record<number, Answers>> = {};
  let now = life;
  for (let y = 2027; y < 2040; y++) {
    const asks = liveTo(now, context, choices, y as never).at(-1)!.asks;
    for (const ask of asks ?? []) {
      const can = momentOf(ask.moment).asks!.answers.filter((a) => !ask.not?.[a.id]);
      const u = luck(life.seed, `says ${ask.key}`, y);
      if (u < 0.8) answers[y] = { ...answers[y], [ask.key]: can[Math.floor((u / 0.8) * can.length)].id };
    }
    now = { ...life, answers };
  }
  return { life: now, lived: liveTo(now, context, choices, 2040) };
}
