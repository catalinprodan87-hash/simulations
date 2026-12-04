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

const settled = (page: Page) => page.waitForFunction(() => !(window as any).__map.isMoving());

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
      .find(({ p }) => {
        if (!(p.x > 30 && p.y > 30 && p.x < rect.width - 60 && p.y < rect.height - 30)) return false;
        // On a phone the bottom sheet covers the lower part of the map: only use points the finger can actually reach.
        const top = document.elementFromPoint(rect.left + p.x, rect.top + p.y);
        return !!top && m.getCanvas().parentElement!.contains(top);
      });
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
    await settled(page);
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
  await page.waitForFunction(() => (window as any).__map.loaded());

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
  // Moods by figure id, compared only for figures drawn both times, so drift alone cannot pass this.
  const moods = () =>
    page.evaluate(() =>
      Object.fromEntries(
        (window as any).__map
          .queryRenderedFeatures({ layers: ['figures'] })
          .map((f: { properties: { id: string; mood: string } }) => [f.properties.id, f.properties.mood]),
      ),
    ) as Promise<Record<string, string>>;
  const changed = (a: Record<string, string>, b: Record<string, string>) =>
    Object.keys(a).filter((id) => id in b && a[id] !== b[id]).length;
  const before = await moods();
  await page.getByRole('button', { name: '2x' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('heading', { level: 2, name: /^202[89]: World$/ })).toBeVisible({ timeout: 10_000 });
  await expect.poll(async () => changed(before, await moods()), { timeout: 5_000 }).toBeGreaterThan(10);
  await page.getByRole('button', { name: 'Pause' }).click();
  expect(errors).toEqual([]);
});

test('a level flight cut short does not flicker the level, and zooming in over France glides to Romania', async ({ page }) => {
  await page.goto('./#/sim/mankind-2040/explore');
  await mapReady(page);
  const levels: string[] = [];
  page.on('console', () => {});
  await page.getByRole('button', { name: 'Romania' }).click();
  await page.waitForTimeout(150); // mid-flight on purpose: this test is about interrupting the flight
  await page.getByRole('button', { name: 'Bucharest' }).click();
  for (let i = 0; i < 20; i++) {
    levels.push((await page.getByRole('heading', { level: 2 }).first().textContent()) ?? '');
    if (await page.evaluate(() => !(window as any).__map.isMoving())) break;
    await page.waitForTimeout(100);
  }
  await settled(page);
  expect(levels.filter((l) => !/Bucharest$/.test(l))).toEqual([]);
  await expect(page.getByRole('heading', { level: 2, name: /: Bucharest$/ })).toBeVisible();

  await page.evaluate(() => (window as any).__map.jumpTo({ center: [2.35, 48.86], zoom: 3 }));
  await settled(page);
  await expect(page.getByRole('heading', { level: 2, name: /: World$/ })).toBeVisible();
  await page.evaluate(() => (window as any).__map.zoomTo(6, { duration: 0 }));
  await expect(page.getByRole('heading', { level: 2, name: /: Romania$/ })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => { const c = (window as any).__map.getCenter(); return c.lng > 20 && c.lng < 30 && c.lat > 43 && c.lat < 49; }))
    .toBe(true);
});

test('the keyboard can meet someone in the crowd', async ({ page }) => {
  await page.goto('./#/sim/mankind-2040/explore');
  await mapReady(page);
  await page.getByRole('button', { name: 'Meet someone in the crowd' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('not a real person');
});
