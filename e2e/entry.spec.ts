import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, snapshot, watchErrors } from './checks';

test('entry screen: three buttons, future choice with likelihoods, explore opens', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');

  await expect(page.getByRole('heading', { level: 1, name: 'Mankind 2040' })).toBeVisible();
  const watch = page.getByRole('button', { name: /Watch a future/ });
  await expect(watch).toBeVisible();
  await expect(page.getByRole('link', { name: /Explore freely/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Your 2040/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Compare the futures' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Reality check' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry');

  await watch.click();
  const choices = page.locator('.entry__future');
  await expect(choices).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    await expect(choices.nth(i)).toContainText(/\d+% likely/);
    await expect(choices.nth(i)).toContainText('speculative');
  }
  await choices.first().getByRole('button', { name: /Why this likelihood/ }).click();
  await expect(choices.first().locator('.entry__why')).not.toBeEmpty();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry-futures');

  await page.getByRole('link', { name: /Explore freely/ }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore$/);
  await expect(page.getByRole('heading', { level: 2, name: '2026: World' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a story choice shows coming soon, and Explore this future instead selects it', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('button', { name: /Watch a future/ }).click();
  await page.locator('.entry__future').nth(2).getByRole('link').click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/story\/managed$/);
  await expect(page.getByText('Story mode is coming soon.')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry-coming-soon');

  await page.getByRole('link', { name: 'Explore this future instead' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=managed$/);
  await expect(page.getByRole('button', { name: /Managed/ })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('Your 2040, Compare and Reality check do not crash', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/you');
  await expect(page.getByText('Your 2040 is coming soon.')).toBeVisible();
  await page.goto('./#/sim/mankind-2040/compare');
  await expect(page.getByRole('heading', { level: 1, name: 'Compare futures' })).toBeVisible();
  await page.goto('./#/sim/mankind-2040/reality');
  await expect(page.getByRole('heading', { level: 1, name: 'Mankind 2040' })).toBeVisible();
  expect(errors).toEqual([]);
});
