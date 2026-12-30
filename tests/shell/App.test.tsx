import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { App, AppErrorBoundary } from '../../src/App';
import { loadSimulation, SimulationNotFoundError } from '../../src/data/load';
import { serveFiles } from '../ui/life/fromDisk';
import { makeData } from '../ui/makeData';
import { serveTwoLives } from '../ui/twoLives/game';

vi.mock('../../src/data/load', async (original) => ({
  ...(await original<typeof import('../../src/data/load')>()),
  loadSimulation: vi.fn(),
}));

beforeEach(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});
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
    expect(screen.getByRole('link', { name: 'Simulation home' })).toHaveAttribute('href', '#/sim/mankind-2040');
  });
});

describe('the life and the sample lives', () => {
  it('/you shows the life screen, loaded on demand behind a "Loading…" status', async () => {
    const { loadSimulation: load } = await vi.importActual<typeof import('../../src/data/load')>('../../src/data/load');
    vi.mocked(loadSimulation).mockImplementation(load);
    serveFiles();
    window.location.hash = '#/sim/mankind-2040/you';
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(screen.getByRole('heading', { level: 1, name: 'Your 2040' })).toBeInTheDocument();
    expect(document.title).toBe('Your 2040 – Mankind 2040');
    vi.unstubAllGlobals();
  });

  it('/samples shows Sample lives under that title', async () => {
    const data = makeData();
    data.archetypes = [];
    vi.mocked(loadSimulation).mockResolvedValue(data);
    window.location.hash = '#/sim/mini/samples';
    render(<App />);
    expect(document.title).toBe('Sample lives – Mini');
    expect(await screen.findByText('Sample lives are coming soon.')).toBeInTheDocument();
  });
});

describe('Two lives', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has screens of its own and asks for no file of another simulation', async () => {
    const fetcher = serveTwoLives();
    window.location.hash = '#/sim/two-lives';
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'born title' })).toBeInTheDocument();
    expect(document.title).toBe('Two lives');
    expect(fetcher.mock.calls.map(([url]) => String(url)).filter((url) => !url.includes('/two-lives/'))).toEqual([]);
    expect(vi.mocked(loadSimulation)).not.toHaveBeenCalledWith('two-lives');
  });

  it('has only the pages it has: a page of Mankind is not found here', () => {
    window.location.hash = '#/sim/two-lives/explore';
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Simulation home' })).toHaveAttribute('href', '#/sim/two-lives');
    expect(document.title).toBe('Page not found – Two lives');
  });
});

describe('route effects', () => {
  it('sets the document title per route and moves focus to the h1 on navigation, not on first load', async () => {
    window.location.hash = '#/sim/mankind-2040/nothing-here';
    render(<App />);
    expect(document.title).toBe('Page not found – Mankind 2040');
    expect(document.body).toHaveFocus(); // first load: focus is left alone
    act(() => {
      window.location.hash = '#/nothing-else';
    });
    await screen.findByRole('heading', { level: 1, name: 'Page not found' });
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('tabindex', '-1');
  });

  it('titles the How this works page and routes to it', async () => {
    const data = makeData();
    vi.mocked(loadSimulation).mockResolvedValue(data);
    window.location.hash = '#/sim/mini/about';
    render(<App />);
    expect(document.title).toBe('How this works – Mini');
    expect(await screen.findByRole('heading', { level: 1, name: 'How this works' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Keeping it honest' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Page not found' })).toBeNull();
  });

  it('titles a simulation that does not exist "Simulation not found", not after its address', async () => {
    vi.mocked(loadSimulation).mockRejectedValue(new SimulationNotFoundError('no-such-sim'));
    window.location.hash = '#/sim/no-such-sim';
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Simulation not found' })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Simulation not found – Simulations'));
  });

  it('titles a simulation that failed to load after the failure', async () => {
    vi.mocked(loadSimulation).mockRejectedValue(new Error('offline'));
    window.location.hash = '#/sim/mini/explore';
    render(<App />);
    await screen.findByRole('alert');
    await waitFor(() => expect(document.title).toBe('Could not load the simulation – Simulations'));
  });

  it('titles the home page "Simulations"', () => {
    window.location.hash = '#/';
    render(<App />);
    expect(document.title).toBe('Simulations');
  });

  it('does not steal focus or scroll again when only the query changes', async () => {
    window.location.hash = '#/nothing-here';
    render(<App />);
    const scroll = vi.mocked(window.scrollTo);
    scroll.mockClear();
    act(() => {
      window.location.hash = '#/nothing-here?x=1';
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(scroll).not.toHaveBeenCalled();
  });
});

describe('error boundary', () => {
  it('shows a message and a link home instead of a white page when a screen throws', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    // jsdom reports the uncaught render error through its own console reference, which the spy above
    // does not reach; marking the window error event handled keeps the test output clean.
    const handled = (e: ErrorEvent) => e.preventDefault();
    window.addEventListener('error', handled);
    const Boom = () => {
      throw new Error('kaboom');
    };
    render(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/Something went wrong/);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'go back to all simulations' })).toHaveAttribute('href', '#/');
    quiet.mockRestore();
    window.removeEventListener('error', handled);
  });

  it('shows the page of a new address, by its link or the Back button, and tries the home page again', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const handled = (e: ErrorEvent) => e.preventDefault();
    window.addEventListener('error', handled);
    let broken = '#/broken';
    const Screen = () => {
      if (window.location.hash === broken) throw new Error('kaboom');
      return <p>A page that works</p>;
    };
    window.location.hash = '#/broken';
    render(
      <AppErrorBoundary>
        <Screen />
      </AppErrorBoundary>,
    );
    const link = () => screen.getByRole('link', { name: 'go back to all simulations' });
    // The browser goes to the new address only after the click has been handled.
    fireEvent.click(link(), { cancelable: true });
    window.location.hash = '#/';
    act(() => void window.dispatchEvent(new HashChangeEvent('hashchange')));
    expect(screen.getByText('A page that works')).toBeInTheDocument();
    cleanup();

    broken = '#/';
    render(
      <AppErrorBoundary>
        <Screen />
      </AppErrorBoundary>,
    );
    broken = '';
    fireEvent.click(link());
    expect(screen.getByText('A page that works')).toBeInTheDocument();
    quiet.mockRestore();
    window.removeEventListener('error', handled);
  });
});
