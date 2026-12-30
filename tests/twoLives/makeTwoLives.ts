import { MOMENTS, PLACES, type Cell, type Outcome, type PlaceKey, type TwoLivesData } from '../../src/twoLives/schema';

/** A complete, valid set of data for tests. Every cell: two outcomes, 50% each, −4 and +6 on all three measures. */
export function makeTwoLives(change?: (d: TwoLivesData) => void): TwoLivesData {
  const refs = () => ({ confidence: 'estimate' as const, sources: ['test-source'], assumptions: ['a-test'] });
  const cell = (id: string, option: number, place: PlaceKey, stays: number): Cell => {
    const outcome = (effect: number, name: string): Outcome => ({
      chance: 50, effects: [effect, effect, effect], stays, text: `${id} ${option} ${place} ${name}`, ...refs(),
    });
    return { average: [1, 1, 1], note: 'Half of −4 and half of +6.', outcomes: [outcome(-4, 'low'), outcome(6, 'high')] };
  };
  const data: TwoLivesData = {
    start: Object.fromEntries(PLACES.map((p) => [p, { levels: [50, 50, 50], note: 'The average.', ...refs() }])) as TwoLivesData['start'],
    moments: MOMENTS.map(([id, age, kind]) => {
      const stays = kind === 'setting' ? 1 : 0.5;
      const option = (i: number) => ({
        label: `${id} answer ${i + 1}`, village: cell(id, i + 1, 'village', stays), bucharest: cell(id, i + 1, 'bucharest', stays),
      });
      return {
        id, age, kind, title: `${id} title`, situation: `${id} situation`,
        ...(kind === 'unsaid' ? { says: 0 as const } : {}), ...(id === 'chest' ? { care: 'In real life, do this.' } : {}), options: [option(0), option(1)],
      };
    }),
    sources: [{ id: 'test-source', title: 'A study', publisher: 'A journal', year: 2020, url: 'https://example.org/study' }],
    assumptions: [{ id: 'a-test', text: 'Something assumed.', reasoning: 'For the test.' }],
  };
  change?.(data);
  return data;
}
