import { expect, test } from '@playwright/test';
import { openPanel, expectNoHorizontalScroll, snapshot, watchErrors } from './checks';

test('explore screen: headlines, indicators, future switch keeps the year, chart opens', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/explore');
  await openPanel(page); // phone: the panel starts at peek

  await expect(page.getByRole('heading', { level: 2, name: '2026: World' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Headlines' }).getByRole('listitem')).toHaveCount(3);
  expect(await page.getByRole('button', { name: /open chart/i }).count()).toBeGreaterThan(5);

  await page.getByLabel('Year').fill('2033');
  await expect(page.getByRole('heading', { level: 2, name: '2033: World' })).toBeVisible();
  await page.getByRole('button', { name: /Fractured|Managed/ }).first().click();
  await expect(page.getByRole('heading', { level: 2, name: '2033: World' })).toBeVisible();
  await expect(page.getByLabel('Year')).toHaveValue('2033');

  await page.getByRole('button', { name: /open chart/i }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  expect(await dialog.locator('[data-series]').count()).toBe(3);
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'explore-chart');
  await dialog.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Bucharest' }).click();
  await expect(page.getByRole('heading', { level: 2, name: '2033: Bucharest' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'explore');
  expect(errors).toEqual([]);
});

test('switching future while playing keeps the year advancing, not reset', async ({ page }) => {
  await page.goto('./#/sim/mankind-2040/explore');
  await openPanel(page); // phone: the panel starts at peek
  await page.getByLabel('Year').fill('2030');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /Fractured|Managed/ }).first().click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect.poll(async () => Number(await page.getByLabel('Year').inputValue()), { timeout: 15000 }).toBeGreaterThan(2030);
  expect(Number(await page.getByLabel('Year').inputValue())).toBeGreaterThanOrEqual(2031);
});

test('explore honours ?year= and ?level= and links back to the entry screen', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/explore?year=2033&level=bucharest');
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('heading', { level: 2, name: '2033: Bucharest' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bucharest', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Year')).toHaveValue('2033');
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'explore-deep-link');
  await page.getByRole('link', { name: 'Mankind 2040 home' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Watch a future' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('an open chart stays open when the layout switches between phone and desktop (a phone turned sideways)', async ({ page }) => {
  const errors = watchErrors(page);
  const start = page.viewportSize()!;
  const phone = start.width < 768;
  // A phone turned sideways is wider than 768 px and gets the desktop layout; a desktop window narrowed below it gets the phone one.
  const other = phone ? { width: start.height, height: start.width } : { width: 390, height: 844 };
  await page.goto('./#/sim/mankind-2040/explore');
  await openPanel(page); // phone: the panel starts at peek

  await page.getByRole('button', { name: /^Population .*open chart/ }).click();
  const chart = page.getByRole('dialog');
  await expect(chart).toHaveAccessibleName(/^Population/);

  await page.setViewportSize(other);
  await expect(page.getByTestId('bottom-sheet')).toHaveCount(phone ? 0 : 1); // the other layout is showing
  await expect(chart).toBeVisible();
  await expect(chart).toHaveAccessibleName(/^Population/);

  await page.setViewportSize(start);
  await expect(page.getByTestId('bottom-sheet')).toHaveCount(phone ? 1 : 0);
  await expect(chart).toBeVisible();
  await expect(chart).toHaveAccessibleName(/^Population/);
  await chart.getByRole('button', { name: 'Close' }).click();
  await expect(chart).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('typing a new address while on Explore goes there and stays there', async ({ page }) => {
  // Explore mirrors its view in the URL. That write must never land on top of an address the reader just typed:
  // the router can re-render Explore once more before it notices the new hash, and that re-render must not write.
  const errors = watchErrors(page);
  for (let round = 0; round < 6; round++) {
    await page.goto('./#/sim/mankind-2040');
    await page.getByRole('link', { name: /Explore freely/ }).click();
    await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=/);
    await expect(page.getByRole('region', { name: 'Living map' })).toBeVisible();
    await page.goto('./#/sim/mankind-2040/compare');
    await expect(page.getByRole('heading', { level: 1, name: 'Compare futures' })).toBeVisible();
    await expect(page).toHaveURL(/#\/sim\/mankind-2040\/compare/);
  }
  expect(errors).toEqual([]);
});
