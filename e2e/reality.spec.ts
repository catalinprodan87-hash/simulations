import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, snapshot, watchErrors } from './checks';

test('reality check: loads, launch notice, rows with sources, no sideways scroll', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/reality');
  await expect(page.getByRole('heading', { level: 1, name: 'Reality check' })).toBeVisible();
  await expect(page.getByText('Starts in 2027: the 2026 baseline is real data.')).toBeVisible();
  const rows = page.getByRole('listitem');
  await expect(rows).toHaveCount(10);
  await expect(rows.first()).toContainText('Source:');
  await expect(rows.first().getByText('Close').first()).toBeVisible();
  await expect(page.locator('body')).not.toContainText('NaN');
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'reality');
  expect(errors).toEqual([]);
});

test('the entry screen links to the reality check', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('link', { name: 'Reality check' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/reality$/);
  await expect(page.getByText('Starts in 2027: the 2026 baseline is real data.')).toBeVisible();
  await page.getByRole('link', { name: /home$/ }).click();
  await expect(page.getByRole('button', { name: /Watch a future/ })).toBeVisible();
  expect(errors).toEqual([]);
});
