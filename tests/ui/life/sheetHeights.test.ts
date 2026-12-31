import { describe, expect, it } from 'vitest';
import { LEAST_MAP, sheetHeights } from '../../../src/ui/life/LifeSheet';

describe('the heights of the sheet between the bar and the areas', () => {
  it('never leaves its room, and grows from small to large', () => {
    for (const room of [60, 118, 246, 400, 520, 664, 900]) {
      for (const line of [16, 20, 32]) {
        const { peek, half, full } = sheetHeights(room, line);
        expect(full, `${room}`).toBe(room);
        expect(peek).toBeLessThan(half);
        expect(half).toBeLessThanOrEqual(full);
      }
    }
  });

  it('half open, leaves enough of the map to use, or covers it whole where that would leave too little to read', () => {
    for (const room of [60, 118, 246, 300, 400, 520, 664, 900]) {
      for (const line of [16, 20, 32]) {
        const { half, full } = sheetHeights(room, line);
        if (half < full) expect(full - half, `${room}, ${line}`).toBeGreaterThanOrEqual(LEAST_MAP);
        expect(half).toBeGreaterThanOrEqual(Math.min(room, 11 * line));
      }
    }
    // A phone, and the same phone with text twice as large.
    expect(sheetHeights(664, 16)).toEqual({ peek: 96, half: 398, full: 664 });
    expect(sheetHeights(660, 32).half).toBe(396);
    expect(sheetHeights(118, 16)).toEqual({ peek: 24, half: 118, full: 118 });
  });
});
