import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { SimEntry } from '../../src/ui/SimEntry';
import { clearSimulationCache } from '../../src/data/load';

// Real loader, fetch answers 404: the manifest is missing, so the load rejects.
describe('SimEntry error state', () => {
  it('shows an alert and "Simulation not found", with no big buttons', async () => {
    clearSimulationCache();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('Not found', { status: 404 }));
    render(
      <MemoryRouter initialEntries={['/sim/nope']}>
        <Routes>
          <Route path="/sim/:id" element={<SimEntry />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/Check the link/);
    expect(screen.getByRole('alert')).not.toHaveTextContent(/manifest/);
    expect(screen.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Watch a future/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Explore freely/ })).toBeNull();
  });
  it('a failed download says to check the connection, not the link', async () => {
    clearSimulationCache();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      throw new TypeError('Failed to fetch');
    });
    render(
      <MemoryRouter initialEntries={['/sim/offline']}>
        <Routes>
          <Route path="/sim/:id" element={<SimEntry />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/Check your connection/);
    expect(screen.getByRole('heading', { level: 1, name: 'Could not load the simulation' })).toBeInTheDocument();
  });
});
