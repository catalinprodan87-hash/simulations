import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, snapshot, watchErrors } from './checks';

test('homepage shows the live and coming-soon tiles and fits the screen', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./');

  await expect(page.getByRole('heading', { level: 1, name: 'Simulations' })).toBeVisible();
  const tiles = page.getByRole('listitem');
  await expect(tiles).toHaveCount(2);
  await expect(tiles.nth(0).getByRole('link', { name: /Mankind 2040/ })).toBeVisible();
  await expect(tiles.nth(1).getByText('Coming soon')).toBeVisible();
  await expect(tiles.nth(1).getByRole('link')).toHaveCount(0);

  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'home');
  expect(errors).toEqual([]);
});

test('the live tile opens the simulation', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: /Mankind 2040/ }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Mankind 2040' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'Watch a future' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to all simulations' })).toBeVisible();
});

test('the live tile is a comfortable touch target (≥ 44 px tall)', async ({ page }) => {
  await page.goto('./');
  const box = await page.getByRole('link', { name: /Mankind 2040/ }).boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
});
