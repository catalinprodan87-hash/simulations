import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, openPanel, snapshot, watchErrors } from './checks';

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
    await expect(choices.nth(i)).toContainText('Speculative');
  }
  await expect(page.getByRole('button', { name: /Why these likelihoods/ })).toHaveCount(1);
  await page.getByRole('button', { name: /Why these likelihoods/ }).click();
  await expect(page.locator('#why-shared')).toBeVisible();
  await expect(page.locator('#why-shared')).not.toBeEmpty();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry-futures');

  await page.getByRole('link', { name: /Explore freely/ }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=ai-boom&year=2026&level=world$/);
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('heading', { level: 2, name: '2026: World' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a story choice plays that story, and Jump into Explore here selects its future', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('button', { name: /Watch a future/ }).click();
  await page.locator('.entry__future').nth(2).getByRole('link').click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/story\/managed$/);
  await expect(page.getByText(/Scene 1 of \d+/)).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry-story');

  await page.getByRole('link', { name: 'Jump into Explore here' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=managed&year=2026&level=world$/);
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('button', { name: /Managed/ })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('Your 2040, Compare, Reality check and unknown pages do not crash', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/you');
  await expect(page.getByRole('heading', { level: 1, name: 'Your 2040' })).toBeVisible();
  await page.goto('./#/sim/mankind-2040/compare');
  await expect(page.getByRole('heading', { level: 1, name: 'Compare futures' })).toBeVisible();
  await page.goto('./#/sim/mankind-2040/reality');
  await expect(page.getByRole('heading', { level: 1, name: 'Reality check' })).toBeVisible();
  await page.goto('./#/sim/mankind-2040/nothing-here');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Simulation home' }).click();
  await expect(page.getByRole('button', { name: /Watch a future/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('coming-soon and not-found screens fit the screen and lead somewhere real', async ({ page }, testInfo) => {
  const errors = watchErrors(page);

  // A future without a story file, and a simulation without archetypes.json, fall back to coming soon. The dev server
  // answers a missing file with its HTML fallback (story.spec.ts covers a real 404). Both are routed before the first
  // load, because the app keeps the loaded data for the rest of the visit.
  const fallback = { status: 200, contentType: 'text/html', body: '<!doctype html><title>fallback</title>' };
  await page.route('**/futures/ai-boom/story.json', (route) => route.fulfill(fallback));
  await page.route('**/mankind-2040/archetypes.json', (route) => route.fulfill(fallback));
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await expect(page.getByText('Story mode is coming soon.')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'story-ai-boom');
  await page.getByRole('link', { name: 'Explore this future instead' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=ai-boom&year=2026&level=world$/);
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('button', { name: /AI Boom/ })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('./#/sim/mankind-2040/you');
  await expect(page.getByText('Your 2040 is coming soon.')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'you');
  await page.getByRole('link', { name: 'Explore the futures instead' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=ai-boom&year=2026&level=world$/);
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('heading', { level: 2, name: '2026: World' })).toBeVisible();

  await page.goto('./#/sim/mankind-2040/nothing-here');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'not-found-sim');

  // A story address with a future that does not exist says so and leads back to the simulation.
  await page.goto('./#/sim/mankind-2040/story/nope');
  await expect(page.getByText('Unknown future.')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'story-unknown-future');
  await page.getByRole('link', { name: 'Simulation home' }).click();
  await expect(page.getByRole('button', { name: /Watch a future/ })).toBeVisible();

  // An unknown address outside any simulation must not be a blank page.
  await page.goto('./#/nothing-here');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'not-found');
  await page.getByRole('link', { name: 'Back to all simulations' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Simulations' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a mistyped simulation address explains itself in plain words and leads home', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/no-such-sim');
  await expect(page.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeVisible();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText("We couldn't find this simulation. Check the link");
  await expect(alert).not.toContainText(/manifest|json/i);
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'unknown-simulation');
  await alert.getByRole('link', { name: 'go back to all simulations' }).click();
  await expect(page).toHaveURL(/#\/$/);
  expect(errors).toEqual([]);
});
