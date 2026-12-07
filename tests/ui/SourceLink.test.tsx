import { render, screen } from '@testing-library/react';
import { NoteWithSources, SourceLink } from '../../src/ui/SourceLink';
import { makeData } from './makeData';

const data = makeData();

describe('SourceLink', () => {
  it('has no visible space after its text: the new-tab note carries its own space inside the hidden span', () => {
    render(<SourceLink data={data} id="s1" />);
    const link = screen.getByRole('link');
    const hidden = link.querySelector('.visually-hidden')!;
    expect(hidden.textContent).toBe(' (opens in a new tab)');
    const visible = [...link.childNodes].filter((n) => n !== hidden).map((n) => n.textContent).join('');
    expect(visible).toBe('World Happiness Report');
  });
  it('short: "(Publisher, year)" with the full title in title and the accessible name', () => {
    render(<p><SourceLink data={data} id="s1" short /></p>);
    const link = screen.getByRole('link');
    expect(link).toHaveTextContent(/^WHR, 2024$/);
    expect(link.parentElement).toHaveTextContent('(WHR, 2024)');
    expect(link).toHaveAttribute('title', 'World Happiness Report');
    expect(link).toHaveAccessibleName('World Happiness Report, WHR, 2024 (opens in a new tab)');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    // Inside running text: an ordinary inline link, not a 44px-tall target that pushes its line away from the others.
    expect(link).toHaveClass('source-link--inline');
  });
  it('a full-title link stays a standalone 44px target', () => {
    render(<SourceLink data={data} id="s1" />);
    expect(screen.getByRole('link')).not.toHaveClass('source-link--inline');
  });
  it('short uses only the first publisher, without brackets', () => {
    const d = makeData();
    d.sources[0].publisher = 'Our World in Data / UN DESA (mirror)';
    render(<p><SourceLink data={d} id="s1" short /></p>);
    expect(screen.getByRole('link')).toHaveTextContent(/^Our World in Data, 2024$/);
    expect(screen.getByRole('link')).toHaveAccessibleName('World Happiness Report, Our World in Data / UN DESA (mirror), 2024 (opens in a new tab)');
  });
  it('a lettered label is part of the accessible name, so 2025a and 2025b can be told apart', () => {
    render(<p><SourceLink data={data} id="s1" short bare label="WHR, 2024b" /></p>);
    expect(screen.getByRole('link')).toHaveAccessibleName('WHR, 2024b: World Happiness Report, WHR (opens in a new tab)');
    expect(screen.getByRole('link')).toHaveTextContent('WHR, 2024b');
  });
  it('NoteWithSources does not double the parentheses when the token is already inside some', () => {
    render(<p data-testid="p"><NoteWithSources data={data} text="Rose (2014-15 [s1]) and ([s1]) again." /></p>);
    expect(screen.getByTestId('p').textContent).toBe('Rose (2014-15; WHR, 2024) and (WHR, 2024) again.');
  });
  it('NoteWithSources turns [id] and (source id) into short links, leaves unknown ids as text, and merges touching tokens into one run', () => {
    render(<p data-testid="p"><NoteWithSources data={data} text="Raw (source s1) then [s1] [s1] and (source ghost)." /></p>);
    // The two touching tokens are one run, and a repeated source appears once.
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.getByTestId('p').textContent).toBe('Raw (WHR, 2024) then (WHR, 2024) and (source ghost).');
  });
});
