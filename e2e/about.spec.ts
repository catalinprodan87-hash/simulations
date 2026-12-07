import { expect, test } from '@playwright/test';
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
  for (const h of ['What you are looking at', 'How sure is each number?', 'The assumptions', 'Sources', 'Keeping it honest']) {
    await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible();
  }
  await expect(page.getByText(/Mankind 2040 shows three possible futures for 2026 to 2040/)).toBeVisible();
  await expect(page.locator('.about__label .badge')).toHaveCount(3);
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

  await page.getByRole('link', { name: 'Reality check' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/reality$/);
  await page.getByRole('link', { name: 'How this works' }).click();
  await expect(h1).toBeVisible();
  await page.getByRole('link', { name: 'Mankind 2040 home' }).click();
  await expect(page.getByRole('button', { name: /Watch a future/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the shared "Why these likelihoods?" reasoning links to How this works', async ({ page }) => {
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('button', { name: /Watch a future/ }).click();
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
