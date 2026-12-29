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
  expect(screen.getByText('Loading the map…')).toBeVisible();
  paint(0);
  expect(await screen.findByText('The map')).toBeVisible();
});

it('says so when there is no map of the neighbourhood, and still opens the home', () => {
  const onHome = vi.fn();
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  render(<MapStage {...({ home: 'obor', insets, onHome } as unknown as Parameters<typeof MapStage>[0])} />);
  expect(screen.getByText('There is no map of Obor to show.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Your home and money' }));
  expect(onHome).toHaveBeenCalled();
});
