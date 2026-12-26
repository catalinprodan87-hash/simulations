import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, openPanel, snapshot, watchErrors } from './checks';

test('entry screen: three bands, pair with likelihoods, explore opens', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');

  await expect(page.getByRole('heading', { level: 1, name: 'Mankind 2040' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Explore freely/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Your 2040/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Compare the futures' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Reality check' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry');

  await expect(page.getByRole('heading', { level: 2, name: 'Watch a future' })).toBeVisible();
  const choices = page.locator('.band');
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

test('a band starts its future\'s story, and Jump into Explore here selects its future', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');
  await page.locator('.band__link').nth(1).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/story\/fractured$/);
  await expect(page.getByText(/Scene 1 of \d+/)).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry-story');

  await page.getByRole('link', { name: 'Jump into Explore here' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=fractured&year=2026&level=world$/);
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('button', { name: /Fractured/ })).toHaveAttribute('aria-pressed', 'true');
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
  await expect(page.getByRole('heading', { level: 2, name: 'Watch a future' })).toBeVisible();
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
  await expect(page.getByRole('heading', { level: 2, name: 'Watch a future' })).toBeVisible();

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

test('on a phone the band heights follow the likelihoods, 40 : 35 : 25', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 768, 'phone only');
  await page.goto('./#/sim/mankind-2040');
  await expect(page.locator('.band__link')).toHaveCount(3);
  // The ratio comes from the min-height rule; with the web fonts blocked the fallback face is wider, wraps the text
  // and grows a band, so take the text out to test the rule alone.
  await page.addStyleTag({ content: '.band__text { display: none; }' });
  const h = await page.locator('.band__link').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  const total = h[0] + h[1] + h[2];
  [0.4, 0.35, 0.25].forEach((share, i) => expect(Math.abs(h[i] / total - share)).toBeLessThan(0.03));
});

test('uneven likelihoods keep every band 100px or more, text inside, no sideways scroll', async ({ page }) => {
  // Routed before the first load: the app keeps loaded data for the rest of the visit.
  await page.route('**/mankind-2040/manifest.json', async (route) => {
    const res = await route.fetch();
    const m = await res.json();
    [90, 7, 3].forEach((p, i) => (m.futures[i].likelihood.percent = p));
    await route.fulfill({ response: res, json: m });
  });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('./#/sim/mankind-2040');
  const links = page.locator('.band__link');
  await expect(links).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    const box = await links.nth(i).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(99.5);
    for (const sel of ['.band__title', '.band__pct']) {
      const inner = await links.nth(i).locator(sel).boundingBox();
      expect(inner!.x).toBeGreaterThanOrEqual(box!.x);
      expect(inner!.x + inner!.width).toBeLessThanOrEqual(box!.x + box!.width + 0.5);
      expect(inner!.y).toBeGreaterThanOrEqual(box!.y);
      expect(inner!.y + inner!.height).toBeLessThanOrEqual(box!.y + box!.height + 0.5);
    }
  }
  await expectNoHorizontalScroll(page);
});
