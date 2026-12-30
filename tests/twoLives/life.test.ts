import { describe, expect, it } from 'vitest';
import { drawOutcome, levelsNow, lifeAverage, lifeLine, playLife, type Answer } from '../../src/twoLives/life';
import { MOMENTS, PLACES, type Levels, type MomentId, type Outcome, type TwoLivesData } from '../../src/twoLives/schema';
import { makeTwoLives } from './makeTwoLives';

const all = (a: Answer): Answer[] => MOMENTS.map(() => a);
const seeds = Array.from({ length: 200 }, (_, i) => `s${i}`);
const index = (id: MomentId) => MOMENTS.findIndex(([m]) => m === id);

/** Certain data: nothing happens by chance and nothing changes, except what `effects` says for a moment (answer by answer). */
function certain(effects: Partial<Record<MomentId, [number, number]>>): TwoLivesData {
  return makeTwoLives((d) => {
    for (const m of d.moments)
      m.options.forEach((option, i) => {
        const e = effects[m.id]?.[i] ?? 0;
        for (const place of PLACES) for (const o of option[place].outcomes) o.effects = [e, e, e];
      });
  });
}
const at = (data: TwoLivesData, answers: Answer[], id: MomentId) => playLife(data, answers, 's').village[index(id)];

describe('the rules of a life', () => {
  it('draws by chance, from worst to best', () => {
    const o = [{ chance: 30 }, { chance: 50 }, { chance: 20 }] as Outcome[];
    expect([0, 0.2999, 0.3, 0.7999, 0.8, 0.9999].map((u) => o.indexOf(drawOutcome(o, u)))).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('the same answers and seed give the same life; every outcome turns up over many seeds', () => {
    const data = makeTwoLives();
    expect(playLife(data, all(0), 's1')).toEqual(playLife(data, all(0), 's1'));
    MOMENTS.forEach((_, i) => {
      const lows = seeds.filter((s) => playLife(data, all(0), s).village[i].outcome.text.endsWith('low')).length;
      expect(lows).toBeGreaterThan(70);
      expect(lows).toBeLessThan(130);
    });
  });

  it('answers may stop early', () => {
    expect(playLife(makeTwoLives(), [0, 1], 's').village.map((s) => s.id)).toEqual(['born', 'afternoon']);
    expect(playLife(makeTwoLives(), [], 's').village).toEqual([]);
  });

  it('an effect is whole at its moment and fades to its share by the next', () => {
    const data = certain({ afternoon: [6, 6] });
    const afternoon = at(data, all(0), 'afternoon');
    expect(afternoon.after[0] - afternoon.before[0]).toBe(6);
    expect(at(data, all(0), 'sad').before[0]).toBe(afternoon.before[0] + 3);
    expect(at(data, all(0), 'partner').before[0]).toBe(afternoon.before[0] + 3);
  });

  it('the answer at 40 replaces the answer at birth', () => {
    const data = certain({ born: [6, 6], now: [-4, -4] });
    const life = playLife(data, all(0), 's');
    expect(life.village[0]).toMatchObject({ before: [50, 50, 50], after: [56, 56, 56] });
    expect(life.village[index('now')]).toMatchObject({ before: [56, 56, 56], after: [46, 46, 46] });
    expect(levelsNow(data, life, 'village')).toEqual([46, 46, 46]);
  });

  it('levels stay between 20 and 80, and a hidden sum beyond the edge is not lost', () => {
    const data = certain({ born: [40, 40], afternoon: [-12, -12] });
    const [born, afternoon] = playLife(data, all(0), 's').village;
    expect(born.after).toEqual([80, 80, 80]);
    expect(afternoon.after).toEqual([78, 78, 78]); // 50 + 40 − 12, not 80 − 12
    expect(at(certain({ born: [-40, -40] }), all(0), 'born').after).toEqual([20, 20, 20]);
  });

  it('the same luck: changing one answer changes no other outcome, in either place', () => {
    const data = makeTwoLives();
    for (const seed of seeds)
      for (let i = 0; i < 11; i++) {
        const a = playLife(data, all(0), seed);
        const b = playLife(data, all(0).map((x, j) => (j === i ? 1 : x)) as Answer[], seed);
        for (const place of PLACES) a[place].forEach((s, j) => j !== i && expect(b[place][j].outcome).toBe(s.outcome));
      }
  });

  it('each answer has luck of its own, so the other answer can turn out better or worse', () => {
    const ends = (a: Answer) => seeds.map((s) => playLife(makeTwoLives(), all(a), s).village[2].outcome.text.split(' ').at(-1));
    const [first, second] = [ends(0), ends(1)];
    const count = (x: string, y: string) => first.filter((f, i) => f === x && second[i] === y).length;
    for (const [x, y] of [['low', 'low'], ['low', 'high'], ['high', 'low'], ['high', 'high']]) expect(count(x, y)).toBeGreaterThan(30);
  });

  it('both places share the luck', () => {
    for (const seed of seeds) {
      const life = playLife(makeTwoLives(), all(0), seed);
      life.village.forEach((s, i) => expect(s.outcome.text.split(' ').at(-1)).toBe(life.bucharest[i].outcome.text.split(' ').at(-1)));
    }
  });

  it('levels now: the start before any answer, then the next moment’s "before", or age 80', () => {
    const data = certain({ afternoon: [6, 6], partner: [-8, -8] });
    data.start.village.levels = [49, 50, 51];
    expect(levelsNow(data, playLife(data, [], 's'), 'village')).toEqual([49, 50, 51]);
    expect(levelsNow(data, playLife(data, [0, 0], 's'), 'village')).toEqual([52, 53, 54]);
    expect(levelsNow(data, playLife(data, all(0), 's'), 'village')).toEqual([48, 49, 50]);
  });

  it('the line runs from birth to 80 and its average is the area under it', () => {
    const flat = certain({});
    const line = lifeLine(flat, playLife(flat, all(0), 's'), 'village');
    expect(line).toHaveLength(23); // 11 × before and after, then 80
    expect([line[0].age, line.at(-1)!.age]).toEqual([0, 80]);
    expect(lifeAverage(line)).toBe(50);
    expect(lifeAverage([{ age: 0, value: 40 }, { age: 40, value: 40 }, { age: 40, value: 60 }, { age: 80, value: 60 }])).toBe(50);
    expect(lifeAverage([{ age: 0, value: 40 }, { age: 80, value: 60 }])).toBe(50);
  });

  it('a point of the line is the mean of the three measures', () => {
    const data = certain({});
    data.start.village.levels = [40, 50, 63] as Levels;
    expect(lifeLine(data, playLife(data, all(0), 's'), 'village')[0]).toEqual({ age: 0, value: 51 });
  });
});
