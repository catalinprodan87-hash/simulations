import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LoadError, loadFailure, loadFailureTitle } from '../../src/ui/LoadError';
import { SimulationNotFoundError } from '../../src/data/load';

describe('loadFailure', () => {
  it('tells a missing simulation apart from any other failure', () => {
    expect(loadFailure(new SimulationNotFoundError('nope'))).toBe('not-found');
    expect(loadFailure(new TypeError('Failed to fetch'))).toBe('failed');
    expect(loadFailure(new Error('manifest.json: bad field'))).toBe('failed');
    expect(loadFailure('weird')).toBe('failed');
  });
  it('gives each kind a heading', () => {
    expect(loadFailureTitle('not-found')).toBe('Simulation not found');
    expect(loadFailureTitle('failed')).toBe('Could not load the simulation');
  });
});

describe('LoadError', () => {
  const renderIt = (kind: 'not-found' | 'failed') =>
    render(
      <MemoryRouter>
        <LoadError kind={kind} />
      </MemoryRouter>,
    );
  it('not found: plain words, a link home, no file names', () => {
    renderIt('not-found');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent("We couldn't find this simulation. Check the link, or go back to all simulations.");
    expect(alert).not.toHaveTextContent(/manifest|json/i);
    expect(screen.getByRole('link', { name: 'go back to all simulations' })).toHaveAttribute('href', '/');
  });
  it('failed: suggests the connection, not the link', () => {
    renderIt('failed');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent("This simulation didn't load. Check your connection and reload the page, or go back to all simulations.");
    expect(screen.getByRole('link', { name: 'go back to all simulations' })).toHaveAttribute('href', '/');
  });
});
