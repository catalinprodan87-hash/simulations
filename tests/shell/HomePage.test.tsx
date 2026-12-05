import { render, screen, within } from '@testing-library/react';
import { HashRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { HomePage } from '../../src/shell/HomePage';
import type { RegistryEntry } from '../../src/shell/HomePage';

const registry: RegistryEntry[] = [
  { id: 'mankind-2040', title: 'Mankind 2040', tagline: 'How the world could look in 2040', status: 'live' },
  { id: 'next', title: 'Next simulation', tagline: 'Another question about the future', status: 'soon' },
];

function mockRegistry(entries: RegistryEntry[]) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(entries), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  );
}

describe('HomePage', () => {
  it('renders a tile per registry entry; live tile links to #/sim/mankind-2040; soon tile shows "Coming soon" and is not a link', async () => {
    const fetchSpy = mockRegistry(registry);
    render(
      <HashRouter>
        <HomePage />
      </HashRouter>,
    );

    const tiles = await screen.findAllByRole('listitem');
    expect(tiles).toHaveLength(2);
    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining('simulations/registry.json'));

    const liveLink = within(tiles[0]).getByRole('link', { name: /Mankind 2040/ });
    expect(liveLink).toHaveAttribute('href', '#/sim/mankind-2040');
    expect(within(tiles[0]).getByText('How the world could look in 2040')).toBeInTheDocument();

    expect(within(tiles[1]).getByText('Next simulation')).toBeInTheDocument();
    expect(within(tiles[1]).getByText('Coming soon')).toBeInTheDocument();
    expect(within(tiles[1]).queryByRole('link')).toBeNull();
  });

  it('shows an error message when the registry cannot be loaded', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('nope', { status: 500 }));
    render(
      <HashRouter>
        <HomePage />
      </HashRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn.t load/i);
  });

  it('shows the error message when the registry has the wrong shape', async () => {
    mockRegistry([{ id: 'x', title: 'X' }] as unknown as RegistryEntry[]);
    render(
      <HashRouter>
        <HomePage />
      </HashRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn.t load/i);
  });
});
