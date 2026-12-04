import { describe, expect, it } from 'vitest';
import { LEVEL_VIEWS, levelForZoom } from '../../src/sim/level';

describe('levelForZoom', () => {
  it('maps zoom bands to levels: world < 5 ≤ romania < 9 ≤ bucharest', () => {
    expect(levelForZoom(4.9)).toBe('world');
    expect(levelForZoom(5)).toBe('romania');
    expect(levelForZoom(8.99)).toBe('romania');
    expect(levelForZoom(9)).toBe('bucharest');
  });

  it('each level view sits inside its own zoom band', () => {
    for (const level of ['world', 'romania', 'bucharest'] as const) {
      expect(levelForZoom(LEVEL_VIEWS[level].zoom)).toBe(level);
    }
  });
});
