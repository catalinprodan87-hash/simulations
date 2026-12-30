import { cleanup, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { chartRange, LifeChart } from '../../../src/ui/twoLives/LifeChart';
import { openGame, playTo, press, title } from './game';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

const flat = (value: number) => [{ age: 0, value }, { age: 80, value }];
const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('the end', () => {
  it('comes after eleven answers, with the focus on its title', async () => {
    await openGame();
    playTo();
    expect(title()).toBe('You lived to 80. Twice.');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    expect(screen.getByText('How good life felt at each age. Happiness, calm, and safety and belonging together.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Line chart from birth to 80\. / })).toBeInTheDocument();
  });

  it('asks which life you would choose; the rest waits for that', async () => {
    await openGame();
    playTo();
    expect(screen.getByRole('heading', { level: 2, name: 'Which life would you choose?' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'What would you keep from each?' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Live again' })).toBeNull();
    press('Something in between');
    expect(pressed('Something in between')).toBe('true');
    expect(pressed('The village')).toBe('false');
    expect(screen.getByRole('heading', { name: 'What would you keep from each?' })).toBeInTheDocument();
    press('Bucharest');
    expect(pressed('Something in between')).toBe('false');
  });

  it('lets you keep things from each place, and let them go again', async () => {
    await openGame();
    playTo();
    press('The village');
    press('Neighbours who notice');
    press('A modern hospital');
    expect([pressed('Neighbours who notice'), pressed('A modern hospital'), pressed('Privacy')]).toEqual(['true', 'true', 'false']);
    press('A modern hospital');
    expect(pressed('A modern hospital')).toBe('false');
  });

  it('Live again starts at birth with other luck', async () => {
    const seeds = vi.spyOn(crypto, 'getRandomValues');
    await openGame();
    playTo();
    press('The village');
    const before = seeds.mock.calls.length;
    press('Live again');
    expect(title()).toBe('born title');
    expect(seeds.mock.calls.length).toBe(before + 1);
    expect(screen.queryByRole('button', { name: 'Go back one step' })).toBeNull();
  });
});

describe('the chart of both lives', () => {
  it('says where each life stands at 80', () => {
    render(<LifeChart lines={{ village: flat(51.6), bucharest: flat(48) }} />);
    expect(screen.getByRole('img')).toHaveAccessibleName('Line chart from birth to 80. At 80 the village stands at 51.5 and Bucharest at 48. 50 is the average adult in Romania.');
  });

  it('draws a small difference small: the scale is at least 10 points high', () => {
    const [low, high] = chartRange([50, 51]);
    expect(high - low).toBeGreaterThanOrEqual(10);
    expect([low < 50, high > 51]).toEqual([true, true]);
    const [lowest, highest] = chartRange([30, 62]);
    expect([lowest < 30, highest > 62]).toEqual([true, true]);
  });

  it('says so when the two lines lie over each other', () => {
    const same = 'The two lines lie almost on top of each other: in this life, the place made little difference.';
    const { rerender } = render(<LifeChart lines={{ village: flat(50.5), bucharest: flat(50) }} />);
    expect(screen.getByText(same)).toBeInTheDocument();
    rerender(<LifeChart lines={{ village: flat(52), bucharest: flat(50) }} />);
    expect(screen.queryByText(same)).toBeNull();
  });

  it('the names at the ends of the lines never overlap', () => {
    const { container } = render(<LifeChart lines={{ village: flat(50.1), bucharest: flat(50) }} />);
    const [a, b] = [...container.querySelectorAll('[data-name]')].map((t) => Number(t.getAttribute('y')));
    expect(Math.abs(a - b)).toBeGreaterThanOrEqual(18);
  });

  it('gives the same numbers as a table', () => {
    render(<LifeChart lines={{ village: flat(51.6), bucharest: flat(48) }} />);
    const rows = [...document.querySelectorAll('tbody tr')].map((r) => r.textContent);
    expect(rows).toEqual(['051.548', '8051.548']);
  });
});
