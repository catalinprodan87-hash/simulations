import type { Archetype } from '../../src/data/schema';
import { isExactMatch, matchArchetype } from '../../src/sim/archetype';

const fut = {
  snapshot: { job: 'j', incomeBand: 'middle' as const, home: 'h', family: 'f', health: 'ok', happiness: 6 },
  path: [{ year: 2030, text: 't' }],
};
const arch = (id: string, ageBand: Archetype['ageBand'], jobFamily: Archetype['jobFamily'], place: Archetype['place']): Archetype => ({
  id,
  ageBand,
  jobFamily,
  place,
  label: id,
  futures: { 'ai-boom': fut, fractured: fut, managed: fut },
});

describe('matchArchetype', () => {
  it('returns the exact match', () => {
    const list = [arch('a', '30-44', 'tech', 'world'), arch('b', '30-44', 'office', 'bucharest')];
    const input = { ageBand: '30-44' as const, jobFamily: 'office' as const, place: 'bucharest' as const };
    expect(matchArchetype(input, list).id).toBe('b');
    expect(isExactMatch(input, list[1])).toBe(true);
    expect(isExactMatch(input, list[0])).toBe(false);
  });

  it('prefers the same place over the same job', () => {
    const list = [arch('job', '30-44', 'office', 'world'), arch('place', '30-44', 'tech', 'bucharest')];
    expect(matchArchetype({ ageBand: '30-44', jobFamily: 'office', place: 'bucharest' }, list).id).toBe('place');
  });

  it('prefers an adjacent age band over a distant one', () => {
    const list = [arch('far', '60+', 'office', 'romania'), arch('near', '45-59', 'office', 'romania')];
    expect(matchArchetype({ ageBand: '30-44', jobFamily: 'office', place: 'romania' }, list).id).toBe('near');
  });

  it('weighs the same job above the same age band', () => {
    const list = [arch('age', '30-44', 'tech', 'romania'), arch('job', '60+', 'office', 'romania')];
    expect(matchArchetype({ ageBand: '30-44', jobFamily: 'office', place: 'romania' }, list).id).toBe('job');
  });

  it('gives ties to the first in the list', () => {
    const list = [arch('first', '18-29', 'tech', 'world'), arch('second', '18-29', 'tech', 'world')];
    expect(matchArchetype({ ageBand: '18-29', jobFamily: 'tech', place: 'world' }, list).id).toBe('first');
  });
});
