import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MapStage } from '../../../src/ui/life/MapStage';

vi.mock('../../../src/scene/LifeMap', () => ({ default: () => <p>The map</p> }));
afterEach(() => vi.unstubAllGlobals());

it('builds the map only after the year has been painted, also when its file is there already', async () => {
  await import('../../../src/scene/LifeMap');
  let paint: FrameRequestCallback = () => {};
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => ((paint = f), 1));
  render(<MapStage {...({ home: 'titan', place: { id: 'titan' } } as Parameters<typeof MapStage>[0])} />);
  await new Promise((r) => setTimeout(r, 30));
  expect(screen.queryByText('The map')).toBeNull();
  expect(screen.getByText('Loading the map of Titan…')).toBeVisible();
  paint(0);
  expect(await screen.findByText('The map')).toBeVisible();
});

type Props = Parameters<typeof MapStage>[0];
const insets = { top: 0, right: 0, bottom: 0, left: 0 };

it('says so when the map did not load, tries again, and still opens the home', () => {
  const onHome = vi.fn();
  const onAgain = vi.fn();
  render(<MapStage {...({ home: 'obor', failed: true, insets, onHome, onAgain } as unknown as Props)} />);
  expect(screen.getByRole('status')).toHaveTextContent('The map of Obor did not load.');
  fireEvent.click(screen.getByRole('button', { name: 'Your home and money' }));
  expect(onHome).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onAgain).toHaveBeenCalled();
  expect(document.querySelector('.game__stage')).toHaveFocus();
});

it('never shows the map of another neighbourhood, while the right one loads or after it failed', async () => {
  const props = { home: 'titan', place: { id: 'titan' }, insets } as unknown as Props;
  const { rerender } = render(<MapStage {...props} />);
  expect(await screen.findByText('The map')).toBeVisible();
  const hidden = () => document.querySelector('.game__drawn')!.hasAttribute('data-away');
  expect(hidden()).toBe(false);
  rerender(<MapStage {...props} home="obor" />);
  expect(hidden()).toBe(true);
  expect(screen.getByText('Loading the map of Obor…')).toBeVisible();
  rerender(<MapStage {...props} home="obor" failed />);
  expect(hidden()).toBe(true);
  expect(screen.getByText('The map of Obor did not load.')).toBeVisible();
});
