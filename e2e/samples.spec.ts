import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, expectTouchTargets, snapshot, watchErrors } from './checks';

/* Sample lives with the real archetypes: an exact match, then a choice with no exact match. */

async function choose(page: import('@playwright/test').Page, age: string, work: string, place: string) {
  await page.getByRole('group', { name: 'Your age today' }).getByText(age, { exact: true }).click();
  await page.getByRole('group', { name: 'Your work' }).getByText(work, { exact: true }).click();
  await page.getByRole('group', { name: 'Where you live' }).getByText(place, { exact: true }).click();
  await page.getByRole('button', { name: 'Show my 2040' }).click();
}

test('Sample lives show someone like you in all three futures, and stores nothing', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/samples');
  await expect(page.getByRole('heading', { level: 1, name: 'Sample lives' })).toBeVisible();
  await expect(page.getByText(/These are 40 written lives, also for Romania and the world/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Live your 2040' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'samples-form');

  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await choose(page, '30–44', 'Office and admin', 'Bucharest');
  const heading = page.getByRole('heading', { level: 2, name: /^Someone like you/ });
  await expect(heading).toBeFocused();
  await expect(heading).toContainText('aged 30–44 today, in Bucharest');
  await expect(page.locator('.you__col')).toHaveCount(3);
  for (const title of ['AI Boom', 'Fractured', 'Managed']) await expect(page.locator('.you__col').getByRole('heading', { name: new RegExp(title) })).toBeVisible();
  await expect(page.getByText(/so this is the closest/)).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  await snapshot(page, testInfo, 'samples-results');

  // A choice with no exact archetype says what differs. This depends on the content: the only world farming
  // archetype is 60+, so an 18–29 farmer elsewhere in the world gets it, with a note about age.
  await choose(page, '18–29', 'Farming', 'Elsewhere in the world');
  await expect(page.getByText(/so this is the closest/)).toContainText('age (you chose 18–29)');

  expect(requests.filter((u) => !u.startsWith('data:'))).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(page.url()).toMatch(/#\/sim\/mankind-2040\/samples$/);
  expect(errors).toEqual([]);
});
