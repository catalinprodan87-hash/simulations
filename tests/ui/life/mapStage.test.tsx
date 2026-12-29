import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MapStage } from '../../../src/ui/life/MapStage';

vi.mock('../../../src/scene/LifeMap', () => ({ default: () => <p>The map</p> }));
afterEach(() => vi.unstubAllGlobals());

it('builds the map only after the year has been painted, also when its file is there already', async () => {
  await import('../../../src/scene/LifeMap');
  let paint: FrameRequestCallback = () => {};
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => ((paint = f), 1));
  render(<MapStage {...({} as Parameters<typeof MapStage>[0])} />);
  await new Promise((r) => setTimeout(r, 30));
  expect(screen.queryByText('The map')).toBeNull();
  expect(screen.getByText('Loading the map…')).toBeVisible();
  paint(0);
  expect(await screen.findByText('The map')).toBeVisible();
});
