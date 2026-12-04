import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { makeData } from './makeData';
import { SimEntry } from '../../src/ui/SimEntry';
import { ComingSoon } from '../../src/ui/ComingSoon';

vi.mock('../../src/data/load', () => ({ loadSimulation: vi.fn(async () => makeData()) }));

const renderEntry = () =>
  render(
    <MemoryRouter initialEntries={['/sim/mankind-2040']}>
      <Routes>
        <Route path="/sim/:id" element={<SimEntry />} />
      </Routes>
    </MemoryRouter>,
  );

describe('SimEntry', () => {
  it('shows the three big buttons with the right routes', async () => {
    renderEntry();
    expect(await screen.findByRole('heading', { level: 1, name: 'Mini' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Watch a future/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore freely/ })).toHaveAttribute('href', '/sim/mankind-2040/explore');
    expect(screen.getByRole('link', { name: /Your 2040/ })).toHaveAttribute('href', '/sim/mankind-2040/you');
    expect(screen.getByRole('link', { name: /Compare the futures/ })).toHaveAttribute('href', '/sim/mankind-2040/compare');
    expect(screen.getByRole('link', { name: /Reality check/ })).toHaveAttribute('href', '/sim/mankind-2040/reality');
    expect(screen.getByRole('link', { name: /Back to all simulations/ })).toHaveAttribute('href', '/');
  });

  it('"Watch a future" offers the 3 futures with likelihood, speculative and reasoning on tap', async () => {
    renderEntry();
    await userEvent.click(await screen.findByRole('button', { name: /Watch a future/ }));
    const boom = screen.getByRole('link', { name: /Boom title.*40% likely.*speculative/ });
    expect(boom).toHaveAttribute('href', '/sim/mankind-2040/story/ai-boom');
    expect(screen.getByRole('link', { name: /Fractured title/ })).toHaveAttribute('href', '/sim/mankind-2040/story/fractured');
    expect(screen.getByRole('link', { name: /Managed title/ })).toHaveAttribute('href', '/sim/mankind-2040/story/managed');
    expect(screen.getAllByText('speculative')).toHaveLength(3);
    expect(screen.queryByText(/Plain-English reasoning for odds/)).toBeNull();
    await userEvent.click(screen.getAllByRole('button', { name: /Why this likelihood/ })[0]);
    expect(screen.getByText(/Plain-English reasoning for odds/)).toBeInTheDocument();
  });
});

describe('ComingSoon', () => {
  it('story: honest message, explore link with the future, back link', () => {
    render(
      <MemoryRouter initialEntries={['/sim/mankind-2040/story/managed']}>
        <Routes>
          <Route path="/sim/:id/story/:future" element={<ComingSoon kind="story" />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Story mode is coming soon.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore this future instead' })).toHaveAttribute('href', '/sim/mankind-2040/explore?future=managed');
    expect(screen.getByRole('link', { name: /Back/ })).toHaveAttribute('href', '/sim/mankind-2040');
  });
  it('you: honest message and explore link', () => {
    render(
      <MemoryRouter initialEntries={['/sim/mankind-2040/you']}>
        <Routes>
          <Route path="/sim/:id/you" element={<ComingSoon kind="you" />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Your 2040 is coming soon.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore/ })).toHaveAttribute('href', '/sim/mankind-2040/explore');
  });
});
