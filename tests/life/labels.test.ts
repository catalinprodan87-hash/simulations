import { describe, expect, it } from 'vitest';
import { LIFE_NUMBERS } from '../../src/life/numbers';

describe('number labels', () => {
  const labels = Object.values(LIFE_NUMBERS).map((n) => n.what);
  it('each stand alone, as a source panel shows one by itself', () => {
    expect(labels.filter((what) => /^(the same|as above)/i.test(what))).toEqual([]);
  });
});
