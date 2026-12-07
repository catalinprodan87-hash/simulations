import { render, screen } from '@testing-library/react';
import { IndicatorChart } from '../../src/ui/IndicatorChart';
import { makeData } from './makeData';

describe('IndicatorChart source', () => {
  it('links the source title to its url in a new tab', () => {
    const data = makeData();
    const series = data.futures['ai-boom'].indicators.find((s) => s.indicator === 'happiness')!;
    series.values['2030'] = { ...series.values['2030'], source: 's1' };
    render(<IndicatorChart data={data} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    const link = screen.getByRole('link', { name: 'World Happiness Report (opens in a new tab)' });
    expect(link).toHaveAttribute('href', 'https://example.org');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
