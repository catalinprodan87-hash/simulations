import { describe, expect, it } from 'vitest';
import { sheetHeights } from '../../../src/ui/life/LifeSheet';

describe('the three heights of the sheet', () => {
  it('leaves the bar free and grows from small to large', () => {
    for (const vh of [390, 568, 667, 844, 932]) {
      for (const [top, line] of [[70, 16], [150, 16], [200, 32]]) {
        if (top > vh * 0.4) continue; // the bar is never higher than this
        const { peek, half, full } = sheetHeights(vh, top, line);
        expect(full, `${vh}, ${top}`).toBe(vh - top);
        expect(peek).toBeLessThanOrEqual(half);
        expect(half).toBeLessThanOrEqual(full);
      }
    }
  });

  it('half open, leaves 120 px of the map, or covers it whole where that would leave too little to read', () => {
    expect(sheetHeights(568, 200, 16)).toEqual({ peek: 224, half: 248, full: 368 });
    expect(sheetHeights(256, 69, 16)).toEqual({ peek: 102, half: 187, full: 187 });
  });

  it('small, shows no more than 14 lines', () => {
    expect(sheetHeights(844, 200, 16).peek).toBe(224);
    expect(sheetHeights(844, 200, 32).peek).toBe(338); // here 40% of the screen is less
  });
});
