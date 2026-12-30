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
    const same = 'The two lines lie almost on top of each other. That is so in every life here: the studies we found show little difference between the two places.';
    const { rerender } = render(<LifeChart lines={{ village: flat(50.5), bucharest: flat(50) }} />);
    expect(screen.getByText(same)).toBeInTheDocument();
    rerender(<LifeChart lines={{ village: flat(52), bucharest: flat(50) }} />);
    expect(screen.queryByText(same)).toBeNull();
  });

  it('beside the life you lived first, gives the numbers of both', () => {
    render(<LifeChart lines={{ village: flat(51.6), bucharest: flat(48) }} first={{ village: flat(49), bucharest: flat(47) }} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Line chart from birth to 80. At 80 the village stands at 51.5 and Bucharest at 48. In the life you lived first, the village stood at 49 and Bucharest at 47. 50 is the average adult in Romania.',
    );
    expect([...document.querySelectorAll('thead th')].map((h) => h.textContent)).toEqual(['Age', 'Village', 'Bucharest', 'Village, first life', 'Bucharest, first life']);
    expect([...document.querySelectorAll('tbody tr:first-child > *')].map((c) => c.textContent)).toEqual(['0', '51.5', '48', '49', '47']);
    expect(screen.getByText(/Dashed: the life you lived first\./)).toBeInTheDocument();
  });

  it.each([[50, 'This life gives the same line as the first one.'], [50.1, 'This life gives almost the same line as the first one.']])(
    'promises no dashed line where none can be seen (first life at %d)',
    (first, says) => {
      const { container } = render(<LifeChart lines={{ village: flat(50), bucharest: flat(50) }} first={{ village: flat(first), bucharest: flat(first) }} />);
      expect(screen.getByText(new RegExp(says))).toBeInTheDocument();
      expect(screen.queryByText(/Dashed/)).toBeNull();
      expect(container.querySelector('.two__line--first')).toBeNull();
    },
  );

  it('shows its scale, so that you can see how large a change is', () => {
    const { container, rerender } = render(<LifeChart lines={{ village: flat(52), bucharest: flat(50) }} />);
    const scale = () => [...container.querySelectorAll('[data-level]')].map((t) => t.textContent);
    expect(scale()).toEqual(['50', '55']);
    rerender(<LifeChart lines={{ village: flat(31), bucharest: flat(62) }} />);
    expect(scale()).toEqual(['30', '40', '50', '60']);
  });

  it.each([['16px', ['0', '20', '40', '60', '80']], ['24px', ['0', '40', '80']], ['32px', ['0', '80']]])('writes the ages that fit beside each other when the text is %s', (size, ages) => {
    document.documentElement.style.fontSize = size;
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(343);
    const { container } = render(<LifeChart lines={{ village: flat(52), bucharest: flat(50) }} />);
    expect([...container.querySelectorAll('[data-age]')].map((t) => t.textContent)).toEqual(ages);
    width.mockRestore();
    document.documentElement.style.fontSize = '';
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
