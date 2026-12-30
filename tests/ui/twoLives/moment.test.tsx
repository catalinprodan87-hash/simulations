import { cleanup, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { vi } from 'vitest';
import { App } from '../../../src/App';
import { clearTwoLivesCache } from '../../../src/twoLives/load';
import { goTo, openGame, playTo, press, title } from './game';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

describe('the moments', () => {
  it('opens with what the game is, and says that the village is invented', async () => {
    await openGame();
    expect(screen.getByText('Live one life twice: in a small village and in Bucharest. The village is invented.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'How this works' })).toHaveAttribute('href', '#/sim/two-lives/about');
    expect(screen.getByRole('link', { name: 'Back to all simulations' })).toHaveAttribute('href', '#/');
    expect(title()).toBe('born title');
    expect(screen.queryByText('What would you really do?')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Go back one step' })).toBeNull();
  });

  it('an answer shows what happens in both places, and what it changed', async () => {
    await openGame();
    press('born answer 1');
    expect(screen.getByText('You chose: born answer 1.')).toBeInTheDocument();
    for (const [name, place] of [['The village', 'village'], ['Bucharest', 'bucharest']]) {
      const heading = screen.getByRole('heading', { level: 2, name });
      expect(within(heading.parentElement!).getByText(new RegExp(`^born 1 ${place} (low|high)$`))).toBeInTheDocument();
    }
    for (const measure of ['Happiness', 'Calm', 'Safety and belonging']) {
      const rows = within(screen.getByRole('group', { name: measure })).getAllByRole('listitem');
      expect(rows).toHaveLength(2);
      for (const row of rows) expect(row).toHaveTextContent(/(−4|\+6)$/);
    }
    expect(screen.queryByRole('button', { name: 'born answer 2' })).toBeNull();
  });

  it('an ordinary moment goes on with Next and asks for no wish', async () => {
    await openGame();
    press('born answer 1');
    expect(screen.queryByText('And what do you wish you would do?')).toBeNull();
    press('Next');
    expect(title()).toBe('At 7, afternoon title');
    expect(screen.getByText('What would you really do?')).toBeInTheDocument();
  });

  it('an unsaid moment asks what you wish; one tap goes on', async () => {
    await openGame();
    playTo('sad');
    press('sad answer 2');
    expect(screen.getByRole('group', { name: 'And what do you wish you would do?' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    for (const wish of ['The same', 'The other one', 'Not sure']) expect(screen.getByRole('button', { name: wish })).toBeInTheDocument();
    press('Not sure');
    expect(title()).toBe('At 26, work title');
  });

  it('going back returns to the question before', async () => {
    await openGame();
    playTo('sad');
    press('sad answer 1');
    press('Go back one step');
    expect(title()).toBe('At 16, sad title');
    expect(screen.getByRole('button', { name: 'sad answer 2' })).toBeInTheDocument();
    press('Go back one step');
    expect(title()).toBe('At 7, afternoon title');
  });

  it('focus goes to the outcome after an answer and to the title after Next', async () => {
    await openGame();
    expect(document.body).toHaveFocus();
    press('born answer 1');
    expect(document.activeElement).toHaveTextContent(/born 1 village.*born 1 bucharest/s);
    press('Next');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  describe('a double tap', () => {
    /** One tap by hand: where and when (in milliseconds) it lands. Safari on a phone counts every tap as the first (detail 1). */
    const tap = (target: HTMLElement, at: number, { x = 100, y = 600, detail = 1 } = {}) => {
      const event = createEvent.click(target, { detail, clientX: x, clientY: y });
      Object.defineProperty(event, 'timeStamp', { value: at });
      fireEvent(target, event);
      return event;
    };
    const button = (name: string) => screen.getByRole('button', { name });

    it.each([1, 2])('does not press what appears under the finger (the browser counts it as tap %i)', async (detail) => {
      await openGame();
      playTo('sad');
      tap(button('sad answer 1'), 1000);
      tap(button('The other one'), 1120, { x: 104, y: 596, detail });
      expect(title()).toBe('At 16, sad title');
      expect(screen.getByText('You chose: sad answer 1.')).toBeInTheDocument();
    });

    it('does not leave the game by a link that appears there', async () => {
      await openGame();
      press('born answer 1');
      tap(button('Next'), 1000);
      expect(tap(screen.getByRole('link', { name: 'Back to all simulations' }), 1060).defaultPrevented).toBe(true);
      expect(title()).toBe('At 7, afternoon title');
    });

    it('does not choose a life at the end', async () => {
      await openGame();
      playTo('partner');
      press('partner answer 1');
      tap(button('See both lives'), 1000);
      tap(button('Bucharest'), 1060);
      expect(button('Bucharest')).toHaveAttribute('aria-pressed', 'false');
    });

    it('is not what two separate taps are: later, elsewhere, or by keyboard', async () => {
      await openGame();
      tap(button('born answer 1'), 1000);
      tap(button('Next'), 1400);
      expect(title()).toBe('At 7, afternoon title');
      tap(button('afternoon answer 1'), 2000, { y: 300 });
      tap(button('Next'), 2100, { y: 600 });
      expect(title()).toBe('At 16, sad title');
      tap(button('sad answer 1'), 3000, { x: 0, y: 0, detail: 0 });
      tap(button('The same'), 3100, { x: 0, y: 0, detail: 0 });
      expect(title()).toBe('At 26, work title');
    });
  });

  it('shows what to do in real life under every outcome of the moment that has it, and nowhere else', async () => {
    await openGame();
    playTo('chest');
    expect(screen.queryByText('In real life, do this.')).toBeNull();
    press('chest answer 2');
    expect(screen.getByText('In real life, do this.')).toBeInTheDocument();
    press('Next');
    press('father answer 1');
    expect(screen.queryByText('In real life, do this.')).toBeNull();
  });

  it('the last moment leads to both lives', async () => {
    await openGame();
    playTo('partner');
    press('partner answer 1');
    expect(screen.getByRole('button', { name: 'See both lives' })).toBeInTheDocument();
  });

  it('the life waits while you read another page of the game', async () => {
    await openGame();
    playTo('sad');
    press('sad answer 1');
    const before = screen.getAllByText(/^sad 1 /).map((e) => e.textContent);
    goTo('#/sim/two-lives/about');
    await screen.findByRole('heading', { level: 1, name: 'How this works' });
    goTo('#/sim/two-lives');
    await screen.findByRole('heading', { level: 1, name: 'At 16, sad title' });
    expect(screen.getAllByText(/^sad 1 /).map((e) => e.textContent)).toEqual(before);
  });

  it('says so when the data does not load', async () => {
    clearTwoLivesCache();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
    window.location.hash = '#/sim/two-lives';
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent("This simulation didn't load.");
    await waitFor(() => expect(document.title).toBe('Could not load the simulation – Simulations'));
  });
});
