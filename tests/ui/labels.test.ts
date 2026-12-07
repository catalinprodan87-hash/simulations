import { AGE_BANDS, JOB_FAMILIES } from '../../src/data/schema';
import { POP_AGE_LABELS, POP_JOB_LABELS, formatCompact, themeLabel } from '../../src/ui/labels';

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

describe('population-mix labels', () => {
  it('cover every age band and job family, with en dashes in ranges', () => {
    expect(POP_AGE_LABELS['0-17']).toBe('0–17');
    expect(POP_AGE_LABELS['60+']).toBe('60+');
    for (const k of AGE_BANDS) expect(POP_AGE_LABELS[k]).toBeTruthy();
    for (const k of JOB_FAMILIES) expect(POP_JOB_LABELS[k]).toBeTruthy();
    for (const k of ['child', 'unemployed', 'home', 'creative']) expect(POP_JOB_LABELS[k]).toBeTruthy();
    for (const label of Object.values(POP_AGE_LABELS)) expect(label).not.toMatch(/\d-\d/);
  });
});

describe('themeLabel', () => {
  it('gives display names for known themes, driver first in the plan', () => {
    expect(themeLabel('driver')).toBe('Main drivers');
    expect(themeLabel('cities-housing')).toBe('Cities and housing');
  });
  it('turns an unknown id into words', () => {
    expect(themeLabel('deep-sea-mining')).toBe('Deep sea mining');
  });
});
