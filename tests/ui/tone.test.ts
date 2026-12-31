import { futureTone, worldTone } from '../../src/ui/tone';

describe('worldTone', () => {
  it('is the colour of a written future, and none of the three in a drawn world', () => {
    const futures = ['a', 'b', 'c'].map((id) => ({ id }));
    expect(['a', 'b', 'c', 'drawn'].map((id) => worldTone(futures, id))).toEqual([1, 2, 3, 0]);
  });
});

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
