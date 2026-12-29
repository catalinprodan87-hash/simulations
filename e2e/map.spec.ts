import { expect, test } from '@playwright/test';
import { mapReady, openPanel, pointOf, settled, expectNoHorizontalScroll, snapshot, watchErrors } from './checks';

test('the map draws the crowd and the people, and zooming changes the level', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/explore');
  await openPanel(page); // phone: the panel starts at peek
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
  await openPanel(page); // phone: the panel starts at peek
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
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByText('Map unavailable', { exact: false })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Headlines' }).getByRole('listitem')).toHaveCount(3);
  await page.getByRole('button', { name: 'Romania' }).click();
  await expect(page.getByRole('heading', { level: 2, name: '2026: Romania' })).toBeVisible();
  await snapshot(page, testInfo, 'map-unavailable');
});

test("when the map's own file does not load, the notice shows and the panel still works", async ({ page }) => {
  const thrown: string[] = [];
  page.on('pageerror', (e) => thrown.push(e.message));
  await page.route(/maplibre-gl\.js/, (route) => route.abort());
  await page.goto('./#/sim/mankind-2040/explore');
  await openPanel(page);
  await expect(page.getByText('Map unavailable', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Romania' }).click();
  await expect(page.getByRole('heading', { level: 2, name: '2026: Romania' })).toBeVisible();
  expect(thrown).toEqual([]);
});

test('playing moves through the years while the crowd changes, with no errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/explore');
  await openPanel(page); // phone: the panel starts at peek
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
  await openPanel(page); // phone: the panel starts at peek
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
  await openPanel(page); // phone: the panel starts at peek
  await mapReady(page);
  await page.getByRole('button', { name: 'Meet someone in the crowd' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('not a real person');
});

test('the map tint follows the future', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/explore');
  await mapReady(page);
  const land = () => page.evaluate(() => (window as any).__map.getPaintProperty('background', 'background-color'));
  await expect.poll(land).toBe('#e9e9f8');
  await openPanel(page); // phone: the panel starts at peek
  await page.getByRole('button', { name: /Fractured/ }).first().click();
  await expect.poll(land).toBe('#fbeae4');
  await expect(page.getByText('Map unavailable')).toHaveCount(0);
  expect(errors).toEqual([]);
});
