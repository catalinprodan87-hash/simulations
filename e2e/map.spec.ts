import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalScroll, snapshot, watchErrors } from './checks';

/** The dev build exposes the map as window.__map so a test can find where a person or a dot is drawn. */
async function mapReady(page: Page) {
  await expect(page.locator('.map__canvas canvas')).toBeVisible();
  await page.waitForFunction(() => {
    const m = (window as unknown as { __map?: { loaded(): boolean; getSource(id: string): unknown } }).__map;
    return !!m && m.loaded() && !!m.getSource('figures');
  });
}

/** Screen point (relative to the page) of the first rendered feature on a layer. */
async function pointOf(page: Page, layer: string) {
  return page.evaluate((layerId) => {
    type F = { geometry: { coordinates: [number, number] }; properties: Record<string, unknown> };
    const m = (window as unknown as {
      __map: { queryRenderedFeatures(o: { layers: string[] }): F[]; project(c: [number, number]): { x: number; y: number }; getCanvas(): HTMLCanvasElement };
    }).__map;
    const rect = m.getCanvas().getBoundingClientRect();
    const inside = m
      .queryRenderedFeatures({ layers: [layerId] })
      .map((f) => ({ f, p: m.project(f.geometry.coordinates) }))
      .find(({ p }) => p.x > 30 && p.y > 30 && p.x < rect.width - 60 && p.y < rect.height - 30);
    return inside ? { x: rect.left + inside.p.x, y: rect.top + inside.p.y, props: inside.f.properties } : null;
  }, layer);
}

test('the map draws the crowd and the people, and zooming changes the level', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/explore');
  await mapReady(page);
  await expect.poll(() => page.evaluate(() => (window as any).__map.queryRenderedFeatures({ layers: ['figures'] }).length)).toBeGreaterThan(100);
  await expect.poll(() => page.evaluate(() => (window as any).__map.queryRenderedFeatures({ layers: ['characters'] }).length)).toBeGreaterThan(3);
  await snapshot(page, testInfo, 'map-world');

  // Zoom in with the + button until the Romania band (zoom 5): the panel follows.
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  for (let i = 0; i < 5; i++) {
    await zoomIn.click();
    await page.waitForTimeout(400);
  }
  await expect(page.getByRole('heading', { level: 2, name: /: Romania$/ })).toBeVisible();

  // The Bucharest button flies the map into the city.
  await page.getByRole('button', { name: 'Bucharest' }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__map.getZoom())).toBeGreaterThanOrEqual(9);
  await page.waitForFunction(() => !(window as any).__map.isMoving());
  await expect(page.getByRole('heading', { level: 2, name: /: Bucharest$/ })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'map-bucharest');
  expect(errors).toEqual([]);
});

test('tapping a person opens their card; tapping a dot opens a generated profile', async ({ page }) => {
  await page.goto('./#/sim/mankind-2040/explore');
  await mapReady(page);
  await page.getByRole('button', { name: 'Bucharest' }).click();
  await page.waitForFunction(() => (window as any).__map.getZoom() >= 9 && !(window as any).__map.isMoving());
  await page.waitForTimeout(300);

  const person = await pointOf(page, 'characters');
  expect(person).not.toBeNull();
  await page.mouse.click(person!.x, person!.y);
  const card = page.getByRole('dialog');
  await expect(card).toBeVisible();
  await expect(card.getByRole('listitem')).toHaveCount(15);
  await card.getByRole('button', { name: 'Close' }).click();

  const dot = await pointOf(page, 'figures');
  expect(dot).not.toBeNull();
  await page.evaluate(() => (window as any).__map.setLayoutProperty('characters-halo', 'visibility', 'none'));
  await page.evaluate(() => (window as any).__map.setLayoutProperty('characters', 'visibility', 'none'));
  await page.mouse.click(dot!.x, dot!.y);
  await expect(page.getByRole('dialog')).toContainText('not a real person');
});

test('when the map tiles cannot load, a notice shows and the panel still works', async ({ page }, testInfo) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
  await page.goto('./#/sim/mankind-2040/explore');
  await expect(page.getByText('Map unavailable', { exact: false })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Headlines' }).getByRole('listitem')).toHaveCount(3);
  await page.getByRole('button', { name: 'Romania' }).click();
  await expect(page.getByRole('heading', { level: 2, name: '2026: Romania' })).toBeVisible();
  await snapshot(page, testInfo, 'map-unavailable');
});

test('playing moves through the years while the crowd changes, with no errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/explore');
  await mapReady(page);
  const moods = () =>
    page.evaluate(() =>
      (window as any).__map
        .queryRenderedFeatures({ layers: ['figures'] })
        .map((f: { properties: { id: string; mood: string } }) => `${f.properties.id}:${f.properties.mood}`)
        .sort()
        .join(','),
    );
  const before = await moods();
  await page.getByRole('button', { name: '2x' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('heading', { level: 2, name: /^202[89]: World$/ })).toBeVisible({ timeout: 10_000 });
  await expect.poll(moods, { timeout: 5_000 }).not.toBe(before);
  await page.getByRole('button', { name: 'Pause' }).click();
  expect(errors).toEqual([]);
});
