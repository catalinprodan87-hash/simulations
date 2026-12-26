import { render, screen } from '@testing-library/react';
import { IndicatorChart } from '../../src/ui/IndicatorChart';
import { makeData } from './makeData';

describe('IndicatorChart source', () => {
  it('links the source title to its url in a new tab', () => {
    const data = makeData();
    const series = data.futures['ai-boom'].indicators.find((s) => s.indicator === 'happiness')!;
    series.values['2030'] = { ...series.values['2030'], source: 's1' };
    render(<IndicatorChart data={data} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    const link = screen.getByRole('link', { name: /^World Happiness Report ?\(opens in a new tab\)$/ });
    expect(link).toHaveAttribute('href', 'https://example.org');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows an assumption text with (source id) as a short source link', () => {
    const data = makeData();
    data.assumptions.find((a) => a.id === 'a1')!.text = 'Strong growth (source s1).';
    render(<IndicatorChart data={data} indicatorId="gdp" level="world" future="ai-boom" year={2031} />);
    expect(document.querySelector('.chart__source')!.textContent).toBe('Assumption: Strong growth (WHR, 2024).');
  });

  it('shows a (source id) in a note as a short source link, not the raw id', () => {
    const data = makeData();
    const series = data.futures['ai-boom'].indicators.find((s) => s.indicator === 'happiness')!;
    series.values['2030'] = { ...series.values['2030'], source: 's1', note: 'Also read (source s1) here.' };
    render(<IndicatorChart data={data} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    expect(document.querySelector('.chart__note')!.textContent).toBe('Also read (WHR, 2024) here.');
    expect(document.querySelector('.chart__note a')).toHaveAttribute('title', 'World Happiness Report');
  });
});

describe('IndicatorChart tones', () => {
  const group = (id: string) => document.querySelector(`[data-series="${id}"]`)!;
  it('keeps today\'s dash patterns and markers in the normal order', () => {
    render(<IndicatorChart data={makeData()} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    expect(group('ai-boom')).toHaveAttribute('data-tone', '1');
    expect(group('managed')).toHaveAttribute('data-tone', '3');
    const dash = (id: string) => group(id).querySelector('path')?.getAttribute('stroke-dasharray') ?? '';
    expect([dash('ai-boom'), dash('fractured'), dash('managed')]).toEqual(['', '8 5', '2 4']);
    expect(group('ai-boom').querySelector('circle')).not.toBeNull();
    expect(group('fractured').querySelector('rect')).not.toBeNull();
    expect(group('managed').querySelector('polygon')).not.toBeNull();
  });
  it('goes by position in the manifest, not by id', () => {
    const data = makeData();
    data.manifest.futures.reverse();
    render(<IndicatorChart data={data} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    expect(group('managed')).toHaveAttribute('data-tone', '1');
    expect(group('managed').querySelector('circle')).not.toBeNull();
    for (const id of ['ai-boom', 'fractured', 'managed']) {
      const li = document.querySelector(`.chart__legend li[data-tone="${group(id).getAttribute('data-tone')}"]`)!;
      expect(li).toHaveTextContent(data.manifest.futures.find((f) => f.id === id)!.title);
    }
  });
  it('keeps the headline text and puts the unit in its own element', () => {
    render(<IndicatorChart data={makeData()} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    const p = document.querySelector('.chart__value')!;
    expect(p.querySelector('strong')!.textContent).toMatch(/^[\d.,]+$/);
    expect(p.querySelector('.chart__unit')).not.toBeNull();
  });
});
