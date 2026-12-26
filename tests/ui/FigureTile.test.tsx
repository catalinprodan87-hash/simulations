import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FigureTile, numeralSize } from '../../src/ui/FigureTile';
import { withUnit } from '../../src/ui/labels';
import type { IndicatorDef } from '../../src/data/schema';
import { makeData } from './makeData';

const data = makeData();
const def = (id: string): IndicatorDef => data.manifest.indicators.find((d) => d.id === id)!;
const tile = (over: Partial<Parameters<typeof FigureTile>[0]> = {}) => (
  <FigureTile data={data} future="ai-boom" level="world" year={2030} def={def('happiness')} onOpen={() => {}} showStart {...over} />
);

describe('withUnit', () => {
  it('joins a value and its unit', () => {
    expect(withUnit(6.5, '%')).toBe('6.5%');
    expect(withUnit(22370, 'USD (2021 PPP)')).toBe('22,370 USD (2021 PPP)');
    expect(withUnit(3, '')).toBe('3');
  });
});

describe('FigureTile', () => {
  it('names value, trend, confidence, the 2026 start and the chart', () => {
    render(tile());
    expect(screen.getByRole('button', { name: /^Happiness.*5\.4.*\/10.*rising.*Projection.*2026: 5 \/10.*open chart$/ })).toBeInTheDocument();
  });

  it('leaves out the 2026 line in 2026, without showStart, or with no 2026 value', () => {
    const a = render(tile({ year: 2026 }));
    expect(a.container.textContent).not.toContain('2026:');
    a.unmount();
    const b = render(tile({ showStart: false }));
    expect(b.container.textContent).not.toContain('2026:');
    b.unmount();
    const d = makeData();
    for (const f of Object.values(d.futures)) f.indicators = f.indicators.map((s) => (s.indicator === 'happiness' ? { ...s, values: { ...s.values, 2026: undefined as never } } : s));
    const c = render(tile({ data: d }));
    expect(c.container.textContent).not.toContain('2026:');
  });

  it('shows a dash and "no data", with no chip, when this year has no value', () => {
    const { container } = render(tile({ def: def('gdp'), future: 'managed' }));
    const b = screen.getByRole('button');
    expect(b).toHaveTextContent('—');
    expect(b).toHaveTextContent('no data');
    expect(container.querySelector('.chip')).toBeNull();
    expect(container.textContent).not.toContain('2026:');
  });

  it('calls onOpen with the indicator id', async () => {
    const onOpen = vi.fn();
    render(tile({ onOpen }));
    await userEvent.click(screen.getByRole('button'));
    expect(onOpen).toHaveBeenCalledWith('happiness');
  });
});

describe('numeralSize', () => {
  it('shrinks from 8 characters and again from 10', () => {
    expect(numeralSize('1,234.5')).toBeUndefined(); // 7
    expect(numeralSize('1,234,567')).toBe('l'); // 9
    expect(numeralSize('12,345.67')).toBe('l'); // 9
    expect(numeralSize('1234,567')).toBe('l'); // 8
    expect(numeralSize('8,300,678,000')).toBe('xl');
    expect(numeralSize('123,456,78')).toBe('xl'); // 10
  });
});

describe('FigureTile text', () => {
  it('puts the percent in the numeral and spaces the parts apart', () => {
    render(tile({ def: def('jobs'), year: 2026 }));
    const b = screen.getByRole('button');
    expect(b.querySelector('.tile__num')).toHaveTextContent('100%');
    expect(b.querySelector('.tile__unit')).toBeNull();
    expect(b.textContent).not.toMatch(/ , /);
  });
  it('says number, unit and trend in that order, with no stray space before the trend word', () => {
    render(tile());
    expect(screen.getByRole('button')).toHaveAccessibleName('Happiness 5.4/10, rising Projection 2026: 5 /10, open chart');
  });
  it('keeps the trend arrow with its number, so a unit that wraps never leaves it on a line of its own', () => {
    const { container } = render(tile());
    expect(container.querySelector('.tile__figure')!.textContent).toBe('5.4 ↑');
    expect(readFileSync('src/ui/FigureTile.css', 'utf8')).toMatch(/\.tile__figure \{[^}]*white-space: nowrap;/);
  });
});
