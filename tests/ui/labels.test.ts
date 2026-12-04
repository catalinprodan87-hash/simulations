import { formatCompact } from '../../src/ui/labels';

describe('formatCompact', () => {
  it('keeps up to 2 decimals for small values and tells close values apart', () => {
    expect(formatCompact(1.04)).toBe('1.04');
    expect(formatCompact(0.02)).toBe('0.02');
    expect(formatCompact(0.03)).toBe('0.03');
    expect(formatCompact(0.02)).not.toBe(formatCompact(0.03));
  });
  it('never shows negative zero', () => {
    expect(formatCompact(-0.04)).toBe('-0.04');
    expect(formatCompact(-0.001)).toBe('0');
    expect(formatCompact(-0)).toBe('0');
  });
  it('drops the decimal on 3-digit compact numbers so labels never clip', () => {
    expect(formatCompact(-123_400)).toBe('-123K');
    expect(formatCompact(123_400)).toBe('123K');
    expect(formatCompact(12_340)).toBe('12.3K');
    expect(formatCompact(8_700_000_000)).toBe('8.7B');
  });
});
