import { expect, test } from '@playwright/test';
import { CHANCES } from '../src/life/factors';
import { expectNoHorizontalScroll, expectTouchTargets, snapshot, watchErrors } from './checks';

test('how this works: opens from the entry screen, sections work, links are safe, no sideways scroll', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('link', { name: /How this works: sources, assumptions/ }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/about$/);
  const h1 = page.getByRole('heading', { level: 1, name: 'How this works' });
  await expect(h1).toBeVisible();
  await expect(h1).toBeFocused();
  await expect(page).toHaveTitle('How this works – Mankind 2040');
  for (const h of ['What you are looking at', 'How a life is calculated', 'What a life leaves out', 'Compared with real figures', 'How sure is each number?', 'The assumptions', 'Sources', 'Keeping it honest']) {
    await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible();
  }
  await expect(page.getByText(/Mankind 2040 shows three possible futures for 2026 to 2040/)).toBeVisible();
  await expect(page.locator('.about__label .chip')).toHaveCount(3);
  await expect(page.getByText(/[\d,]+ numbers in all\. The [\d,]+ for 2026 are the shared starting point/)).toBeVisible();
  await expect(page.getByText(/so (under 1|more than 99|\d+)% of them are speculative\./)).toBeVisible();

  // Main drivers is open; another theme opens on tap and shows a "Why".
  const themes = page.locator('details.about__theme');
  await expect(themes.first().locator(':scope > summary')).toHaveText('Main drivers');
  await expect(themes.first()).toHaveAttribute('open', '');
  const second = themes.nth(2); // after Main drivers and the starting point
  await expect(themes.nth(1).locator(':scope > summary')).toHaveText('The starting point');
  await expect(second).not.toHaveAttribute('open', '');
  await second.locator(':scope > summary').click();
  await expect(second).toHaveAttribute('open', '');
  const why = second.locator('.about__why').first();
  await why.locator('summary').click();
  await expect(why.locator('p')).toBeVisible();
  await expect(why.locator('p')).not.toBeEmpty();

  // Sources: links open in a new tab safely, with a count of numbers; the rest sit under "Also consulted".
  const first = page.getByRole('list', { name: 'Sources used' }).getByRole('listitem').first();
  await expect(first).toContainText(/used for [\d,]+ numbers?/);
  const link = first.getByRole('link').first();
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  await expect(page.getByText(/^Also consulted \(\d+\)$/)).toBeVisible();

  // The open/closed marker is drawn by the page, not the browser.
  const marker = await themes.first().locator(':scope > summary').evaluate((el) => getComputedStyle(el, '::before').content);
  expect(marker).toContain('\u25BE');
  await expect(page.getByText('Keeping it honest').first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Report it on GitHub/ })).toHaveAttribute('rel', 'noopener noreferrer');
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'about');

  for (const h of ['Where you live', 'Moving to another neighbourhood', 'Pensions after work abroad', 'Your partner', 'Your children', 'After a separation', 'Your parents, and care', 'What the app fills in about your people', 'And if?'])
    await expect(page.getByRole('heading', { level: 3, name: h })).toBeVisible();

  await page.getByText('More that is left out').click();
  await expect(page.getByText('Costs and rents abroad stay as they are in 2026.')).toBeVisible();
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  for (const [part, shot] of [['about-left', 'about-left-out'], ['about-compared', 'about-compared']]) {
    await page.locator(`section[aria-labelledby="${part}"]`).screenshot({ path: testInfo.outputPath(`${shot}-${testInfo.project.name}.png`) });
  }

  // The numbers behind a life are fetched only on asking. A short list stands in for the file, and a missing file says so.
  await page.route('**/mankind-2040/life.json', (route) => route.fulfill({ status: 404, body: '' }));
  const show = page.getByRole('button', { name: 'Show the numbers behind a life' });
  await show.click();
  await expect(page.getByText('The numbers are not available right now.')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await show.click();
  await page.unroute('**/mankind-2040/life.json');
  const number = { low: 700, mid: 1100, high: 1900, confidence: 'estimate', source: 'no-such-source', note: 'n' };
  await page.route('**/mankind-2040/life.json', (route) => route.fulfill({ json: { numbers: [{ id: 'pay.office', ...number }], droppedActions: [] } }));
  await page.route('**/mankind-2040/city-things.json', (route) => route.fulfill({ json: [] }));
  await page.route('**/mankind-2040/places/titan.json', (route) =>
    route.fulfill({
      json: {
        id: 'titan', name: 'Titan', attribution: 'test', centre: [26.16, 44.42], roads: [], parks: [], water: [], sector: 3, stop: { kind: 'metro', name: 'Titan', at: [0, 0] },
        buildings: [{ ring: [[0, 0], [1, 0], [1, 1]], height: 3 }], homes: { start: 0, cheaper: 0, bought: 0 },
      },
    }),
  );
  await show.click();
  await page.getByText('Pay (1)').click();
  await expect(page.getByText('1,100 € a month')).toBeVisible();
  await expect(page.getByText(/Range 700 to 1,900 € a month/)).toBeVisible();
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'about-life-numbers');
  await show.click();

  await page.getByRole('link', { name: 'Reality check' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/reality$/);
  await page.getByRole('link', { name: 'How this works' }).click();
  await expect(h1).toBeVisible();
  await page.getByRole('link', { name: 'Mankind 2040 home' }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'Watch a future' })).toBeVisible();
  expect(errors.filter((e) => !e.includes('status of 404'))).toEqual([]); // the 404 is the missing file asked for above
});

test('the shared "Why these likelihoods?" reasoning links to How this works', async ({ page }) => {
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('button', { name: /Why these likelihoods/ }).click();
  await page.getByRole('link', { name: 'More on how this works' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/about$/);
});

test('source links inside running text sit on the line like ordinary text', async ({ page }) => {
  await page.goto('./#/sim/mankind-2040/about');
  const ai = page.locator('summary', { hasText: 'Artificial intelligence' }).first();
  await ai.click();
  const link = page.locator('details.about__theme:has(> summary:has-text("Artificial intelligence")) .about__assumption > p .source-link').first();
  await expect(link).toBeVisible();
  const line = await link.evaluate((a) => parseFloat(getComputedStyle(a.parentElement!).lineHeight));
  const box = (await link.boundingBox())!;
  // An inline link is no taller than the paragraph's line; a 44px inline-flex box would push its line apart.
  expect(box.height).toBeLessThanOrEqual(line + 1);
});

test("a source link's accessible name in Chromium is '<title> (opens in a new tab)'", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'one size is enough for an accessibility-tree check');
  await page.goto('./#/sim/mankind-2040/about');
  const link = page.getByRole('list', { name: 'Sources used' }).getByRole('link').first();
  await expect(link).toBeVisible();
  const title = await link.evaluate((el) => el.firstChild!.textContent ?? '');
  // Read the name from Chromium's own accessibility tree (Playwright's matching is more lenient). Note: Chromium puts a space
  // before the absolutely positioned hidden span by itself, so this guards the name's wording, not the space in the markup;
  // the space stays inside the span for other engines and for jsdom.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Accessibility.enable');
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const names = nodes
    .filter((n) => n.role?.value === 'link' && typeof n.name?.value === 'string' && n.name.value.startsWith(title))
    .map((n) => n.name!.value as string);
  expect(names.length).toBeGreaterThan(0);
  expect(names[0]).toBe(`${title} (opens in a new tab)`);
});

test('how this works: the example of your odds and the split lists of shares read well at this size, light and dark', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('./#/sim/mankind-2040/about');
    await page.reload();
    await page.locator('#about-part-odds > summary').click();
    await page.getByRole('button', { name: 'Show an example with real numbers' }).click();
    const odds = page.getByRole('heading', { level: 3, name: 'Your odds' }).locator('..');
    await expect(odds).toContainText(/Of 1,000 people of 45 to 59, \d+ fall ill for long in a year\./);
    await expect(odds.locator('.lifenum__row')).toHaveCount(3);
    await expect(odds).not.toContainText(/undefined|NaN/);
    await expectNoHorizontalScroll(page);
    await expectTouchTargets(page);
    await odds.scrollIntoViewIfNeeded();
    await snapshot(page, testInfo, `about-odds-${scheme}`);
    await page.getByRole('button', { name: 'Show the numbers behind a life' }).click();
    const group = page.locator('.lifenum__group', { hasText: 'How much likelier things are in each group' });
    await group.locator(':scope > summary').click();
    await expect(group.getByRole('heading', { level: 4 })).toHaveCount(Object.keys(CHANCES).length);
    await expectNoHorizontalScroll(page);
    await group.scrollIntoViewIfNeeded();
    await snapshot(page, testInfo, `about-numbers-${scheme}`);
    await page.locator('#about-part-weakest > summary').click();
    await page.getByRole('heading', { level: 3, name: 'Where this is weak' }).scrollIntoViewIfNeeded();
    await snapshot(page, testInfo, `about-weak-${scheme}`);
    await page.locator('#about-part-compared > summary').click();
    await page.getByRole('heading', { level: 2, name: 'Compared with real figures' }).scrollIntoViewIfNeeded();
    await snapshot(page, testInfo, `about-compared-${scheme}`);
  }
  expect(errors).toEqual([]);
});

test('how this works: each topic is one line with the rest folded, and a link opens its part, light and dark', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('./#/sim/mankind-2040/about');
    await page.reload();
    await expect(page.getByRole('heading', { level: 2, name: 'How a life is calculated' })).toBeVisible();
    await expect(page.locator('details.about__more[open]')).toHaveCount(0);
    // The three parts about the life game were 17,417 pixels on a phone before their topics were folded.
    if (testInfo.project.name === 'phone') {
      const height = await page.evaluate(() => ['about-life', 'about-left', 'about-compared'].reduce((sum, id) => sum + document.querySelector(`[aria-labelledby="${id}"]`)!.getBoundingClientRect().height, 0));
      expect(height).toBeLessThan(17_417 / 2);
    }
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
    await snapshot(page, testInfo, `about-folded-${scheme}`);
    await page.getByRole('link', { name: 'weak', exact: true }).click();
    const weak = page.locator('#about-part-weakest');
    await expect(weak.locator(':scope > summary')).toBeFocused();
    await expect(weak.getByText(/numbers about couples and about answers/)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`about-part-${scheme}-${testInfo.project.name}.png`) });
    // By keyboard it folds again and opens.
    await page.keyboard.press('Enter');
    await expect(weak).not.toHaveAttribute('open', '');
    await page.keyboard.press('Enter');
    await expect(weak).toHaveAttribute('open', '');
  }
  // From elsewhere, straight into a part.
  await page.goto('./#/sim/mankind-2040');
  await page.goto('./#/sim/mankind-2040/about?part=answers');
  await expect(page.locator('#about-part-answers > summary')).toBeFocused();
  await expect(page.locator('#about-part-answers > summary')).toBeInViewport();
  await expect(page.locator('#about-part-answers')).toContainText('effects of answers on a chance');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
