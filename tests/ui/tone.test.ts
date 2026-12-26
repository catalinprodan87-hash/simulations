import { futureTone } from '../../src/ui/tone';

describe('futureTone', () => {
  const futures = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  it('goes by position in the manifest and cycles after three', () => {
    expect(futures.map((f) => futureTone(futures, f.id))).toEqual([1, 2, 3, 1]);
  });
  it('gives an unknown id the first colour', () => {
    expect(futureTone(futures, 'zzz')).toBe(1);
    expect(futureTone([], 'a')).toBe(1);
  });
});
