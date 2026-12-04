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
  it('actual 0 uses absolute error: <= 0.05 is close, above is not', () => {
    expect(realityBadge(0, 0)).toBe('close');
    expect(realityBadge(0.05, 0)).toBe('close');
    expect(realityBadge(-0.05, 0)).toBe('close');
    expect(realityBadge(0.06, 0)).not.toBe('close');
    expect(realityBadge(0.06, 0)).toBe('way-off');
  });
  it('works for negative actual values', () => {
    expect(realityBadge(-105, -100)).toBe('close');
    expect(realityBadge(-110, -100)).toBe('off');
    expect(realityBadge(-120, -100)).toBe('way-off');
    expect(realityBadge(100, -100)).toBe('way-off');
  });
});
