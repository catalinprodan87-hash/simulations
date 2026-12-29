import { expect, test, type Page } from '@playwright/test';
import { openPanel, watchErrors } from './checks';

/* Moving between screens: where focus lands, and what happens when the reader edits the address or opens a link in this tab. */

const SIM = '#/sim/mankind-2040';
const H1 = { '/explore': 'Mankind 2040', '/story/ai-boom': 'AI Boom, Uneven Gains', '/compare': 'Compare futures', '/samples': 'Sample lives', '/reality': 'Reality check', '/about': 'How this works' };

/** Change the address the way the address bar does for another "#" part: no page load. */
const typeAddress = (page: Page, hash: string) => page.evaluate((h) => { window.location.hash = h; }, hash);

for (const [path, title] of Object.entries(H1)) {
  test(`arriving on ${path} puts focus on its title, and it is still there once the data has loaded`, async ({ page }) => {
    await page.goto('./#/nothing-here'); // nothing loaded yet, so the screen shows its loading title first
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route('**/mankind-2040/manifest.json', async (route) => { await held; await route.continue(); });
    await typeAddress(page, SIM + path);
    await expect(page.getByText('Loading the simulation…')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    release();
    await expect(page.getByText('Loading the simulation…')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeFocused();
  });
}

test('focus the reader has moved meanwhile is left where it is', async ({ page }) => {
  await page.goto('./#/nothing-here');
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/mankind-2040/manifest.json', async (route) => { await held; await route.continue(); });
  await typeAddress(page, `${SIM}/explore`);
  await page.getByRole('link', { name: 'Simulation home' }).focus();
  release();
  const home = page.getByRole('link', { name: 'Mankind 2040 home' });
  await expect(home).toBeFocused();
});

test('a wrong simulation in the address, then the right one, then a wrong one again: each shows its own page', async ({ page }) => {
  for (const [path, title] of Object.entries({ '': 'Mankind 2040', ...H1 })) {
    await page.goto(`./#/sim/no-such-sim${path}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeVisible();
    await typeAddress(page, SIM + path);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await typeAddress(page, `#/sim/no-such-sim${path}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(1);
  }
});

test('a link to another Explore view, opened while on Explore, shows that view, and Back returns to the last one', async ({ page }) => {
  const errors = watchErrors(page);
  const expectView = async (future: string, year: string, level: string) => {
    await expect(page.locator('.scrub__year')).toHaveText(year);
    await expect(page.locator('.split__seg[aria-pressed="true"]')).toContainText(future);
    await expect(page.locator('.levels [aria-pressed="true"]')).toHaveText(level);
  };
  await page.goto(`./${SIM}/explore?future=ai-boom&year=2027&level=world`);
  await openPanel(page, 'half');
  await page.getByRole('button', { name: 'Play' }).click();
  await typeAddress(page, `${SIM}/explore?future=managed&year=2035&level=romania`);
  await expectView('Managed', '2035', 'Romania');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible(); // the link names one year, so it does not play on
  await expect(page).toHaveURL(/explore\?future=managed&year=2035&level=romania$/);
  await page.goBack();
  await expectView('AI Boom', '2027', 'World');
  await expect(page).toHaveURL(/explore\?future=ai-boom&year=2027&level=world$/);
  expect(errors).toEqual([]);
});
