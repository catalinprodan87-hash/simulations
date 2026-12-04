import { render, screen } from '@testing-library/react';
import { App } from '../../src/App';

afterEach(() => {
  window.location.hash = '';
});

describe('App routes', () => {
  it('an unknown top-level address shows Page not found with a link home, not a blank page', () => {
    window.location.hash = '#/nothing-here';
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to all simulations' })).toHaveAttribute('href', '#/');
  });

  it('an unknown address under a simulation still links back to its entry screen', () => {
    window.location.hash = '#/sim/mankind-2040/nothing-here';
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the start' })).toHaveAttribute('href', '#/sim/mankind-2040');
  });
});
