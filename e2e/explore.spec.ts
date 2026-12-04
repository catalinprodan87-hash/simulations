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
  await expect(page.getByRole('button', { name: /Watch a future/ })).toBeVisible();
  expect(errors).toEqual([]);
});
