import { realityBadge } from '../../src/sim/realityCheck';

describe('realityBadge', () => {
  it('close up to and including 5% off', () => {
    expect(realityBadge(105, 100)).toBe('close');
    expect(realityBadge(95, 100)).toBe('close');
    expect(realityBadge(100, 100)).toBe('close');
  });
  it('off just above 5%, up to and including 15%', () => {
    expect(realityBadge(105.01, 100)).toBe('off');
    expect(realityBadge(115, 100)).toBe('off');
    expect(realityBadge(85, 100)).toBe('off');
  });
  it('way-off above 15%', () => {
    expect(realityBadge(115.01, 100)).toBe('way-off');
    expect(realityBadge(84.99, 100)).toBe('way-off');
    expect(realityBadge(300, 100)).toBe('way-off');
  });
  it('exact boundaries are not lost to floating point (1.05 vs 1 is 5.000000000000004%)', () => {
    expect(realityBadge(1.05, 1)).toBe('close');
    expect(realityBadge(0.95, 1)).toBe('close');
    expect(realityBadge(0.85, 1)).toBe('off');
    expect(realityBadge(-1.15, -1)).toBe('off');
  });
  it('actual 0 uses absolute error: <= 0.05 close, <= 0.15 off, else way-off', () => {
    expect(realityBadge(0, 0)).toBe('close');
    expect(realityBadge(0.05, 0)).toBe('close');
    expect(realityBadge(-0.05, 0)).toBe('close');
    expect(realityBadge(0.06, 0)).toBe('off');
    expect(realityBadge(0.15, 0)).toBe('off');
    expect(realityBadge(0.16, 0)).toBe('way-off');
    expect(realityBadge(-0.16, 0)).toBe('way-off');
  });
  it('returns undefined when either value is not finite', () => {
    expect(realityBadge(NaN, 1)).toBeUndefined();
    expect(realityBadge(1, Infinity)).toBeUndefined();
    expect(realityBadge(undefined as unknown as number, 1)).toBeUndefined();
  });
  it('works for negative actual values', () => {
    expect(realityBadge(-105, -100)).toBe('close');
    expect(realityBadge(-110, -100)).toBe('off');
    expect(realityBadge(-120, -100)).toBe('way-off');
    expect(realityBadge(100, -100)).toBe('way-off');
  });
});
