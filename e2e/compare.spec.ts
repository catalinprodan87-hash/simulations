import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, openPanel, snapshot, watchErrors } from './checks';

test('compare view: columns, controls, highlights, chart', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/compare');

  // Defaults: 2040, World.
  await expect(page.getByRole('slider', { name: 'Year' })).toHaveValue('2040');
  await expect(page.getByRole('button', { name: 'World', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const cols = page.getByRole('region');
  await expect(cols).toHaveCount(3);
  for (const c of await cols.all()) await expect(c).toContainText(/\d+% likely/);

  const boxes = await Promise.all((await cols.all()).map((c) => c.boundingBox()));
  if (testInfo.project.name === 'desktop') {
    expect(new Set(boxes.map((b) => Math.round(b!.y))).size).toBe(1);
    expect(boxes[1]!.x).toBeGreaterThan(boxes[0]!.x + 100);
  } else {
    expect(boxes[1]!.y).toBeGreaterThan(boxes[0]!.y + boxes[0]!.height - 1);
    expect(boxes[2]!.y).toBeGreaterThan(boxes[1]!.y + boxes[1]!.height - 1);
  }
  // World 2040: exactly the top 3 differences are flagged in each column.
  for (const c of await cols.all()) await expect(c.getByText('Big difference')).toHaveCount(3);
  await expectNoHorizontalScroll(page);

  await page.getByRole('button', { name: /Why these likelihoods/ }).click();
  await expect(page.locator('#compare-why')).toBeVisible();

  await page.getByRole('slider', { name: 'Year' }).fill('2031');
  await expect(page).toHaveURL(/year=2031/);
  await page.getByRole('button', { name: 'Bucharest', exact: true }).click();
  await expect(page).toHaveURL(/level=bucharest/);
  await expect(page.getByRole('slider', { name: 'Year' })).toHaveValue('2031');
  await expect(page.getByRole('button', { name: 'Bucharest', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Explore this year' })).toHaveAttribute('href', /explore\?year=2031&level=bucharest/);
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'compare-bucharest');

  await page.getByRole('button', { name: 'World', exact: true }).click();
  await page.getByRole('region').first().getByRole('button', { name: /open chart/i }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  expect(await dialog.locator('[data-series]').count()).toBe(3);
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'compare-chart');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await snapshot(page, testInfo, 'compare');
  expect(errors).toEqual([]);
});

test('invalid params are ignored; Explore links to Compare carrying year and level', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/compare?year=1999&level=mars');
  await expect(page.getByRole('slider', { name: 'Year' })).toHaveValue('2040');
  await expect(page.getByRole('button', { name: 'World', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('./#/sim/mankind-2040/explore?year=2034&level=romania');
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('heading', { level: 2, name: '2034: Romania' })).toBeVisible();
  await page.getByRole('link', { name: 'Compare futures' }).click();
  await expect(page).toHaveURL(/compare\?future=ai-boom&year=2034&level=romania/);
  await expect(page.getByRole('slider', { name: 'Year' })).toHaveValue('2034');
  await expect(page.getByRole('button', { name: 'Romania', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region')).toHaveCount(3);
  expect(errors).toEqual([]);
});
