import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, watchErrors } from './checks';
import { live, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/* The map of the neighbourhood lived in, and the map of the whole city, on the real numbers. */

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const map = (page: Page, name: string) => page.getByRole('group', { name: `Map of ${name}`, exact: true });
const city = (page: Page) => page.getByRole('dialog', { name: /^Bucharest in/ });
const tap = (page: Page, name: RegExp) => city(page).getByRole('list', { name: 'Neighbourhoods on the map' }).getByRole('button', { name }).click();
const rich = { savings: 60_000 };

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await without3d(page);
});

test('the map follows a move, a look back and the way to the present', async ({ page }) => {
  const errors = watchErrors(page);
  await live(page, { year: 2027, choices: { 2027: 'move-obor' } }, 'abc', rich);
  await expect(map(page, 'Titan')).toBeVisible();
  await button(page, 'Next year').click();
  await expect(map(page, 'Obor')).toBeVisible();
  await expect(map(page, 'Titan')).toHaveCount(0);
  await button(page, 'Look at 2027').click();
  await expect(map(page, 'Titan')).toBeVisible();
  await button(page, 'Back to 2028').click();
  await expect(map(page, 'Obor')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a map that does not load is said in words, and can be tried again', async ({ page }) => {
  let down = true;
  await page.route('**/places/obor.json', (route) => (down ? route.fulfill({ status: 404 }) : route.continue()));
  await live(page, { year: 2027, choices: { 2027: 'move-obor' } }, 'abc', rich);
  await expect(map(page, 'Titan')).toBeVisible();
  await button(page, 'Next year').click();
  await expect(page.getByText('The map of Obor did not load.')).toBeVisible();
  await expect(map(page, 'Titan')).toHaveCount(0);
  await expectTouchTargets(page);
  await expectContrast(page);
  // The game goes on.
  await button(page, 'Next year').click();
  await expect(page.locator('.hud__year')).toHaveText(/^2029/);
  down = false;
  await button(page, 'Try again').click();
  await expect(map(page, 'Obor')).toBeVisible();
  await expect(page.getByText('The map of Obor did not load.')).toHaveCount(0);
});

test('the city: from the keyboard to the card of a move, and nothing is chosen on the way', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await live(page, { year: 2028 }, 'abc', rich);
  const way = button(page, 'See the map of Bucharest');
  await way.press('Enter');
  await expect(city(page)).toBeFocused();
  await expect(city(page).getByRole('group', { name: 'Map of Bucharest in 2028' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(city(page)).toHaveCount(0);
  await expect(way).toBeFocused();

  await way.click();
  await tap(page, /Obor/);
  await expect(city(page).getByRole('heading', { name: 'Obor' })).toBeFocused();
  await expect(city(page)).toContainText(/Usual rent.*€[\d,]+.*Usual price.*€[\d,]+.*Trip to work.*minutes/);
  await city(page).getByRole('button', { name: 'See the move to Obor' }).click();
  await expect(city(page)).toHaveCount(0);
  const card = page.locator('[data-change="move-obor"]');
  await expect.poll(() => card.evaluate((c) => c.contains(document.activeElement)), { timeout: 30_000 }).toBe(true);
  await expect(card).toBeInViewport();
  await expect(card.getByRole('button', { name: /^Choose/ })).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('the city that does not load says so, and can be tried again', async ({ page }) => {
  let down = true;
  await page.route('**/city.json', (route) => (down ? route.fulfill({ status: 404 }) : route.continue()));
  await live(page, { year: 2028 }, 'abc', rich);
  await button(page, 'See the map of Bucharest').click();
  await expect(city(page).getByText('The map of Bucharest did not load.')).toBeVisible();
  down = false;
  await city(page).getByRole('button', { name: 'Try again' }).click();
  await expect(city(page).getByRole('group', { name: /^Map of Bucharest/ })).toBeVisible();
});

test('where the life without changes went on is said in the year and at the end', async ({ page }) => {
  await live(page, { year: 2030, choices: { 2027: 'move-obor' } }, 'abc', rich);
  const said = page.getByText('Without your changes you would live in Titan.');
  await expect(said).toBeVisible();
  await button(page, 'See the map of Bucharest').click();
  await tap(page, /Titan/);
  await expect(city(page)).toContainText('Without your changes you would live here.');
  await page.keyboard.press('Escape');
  await page.evaluate(async () => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    s.updateSession('mankind-2040', { year: 2040, stage: 'end' });
  });
  await expect(said).toBeVisible();
  await button(page, 'See the map of Bucharest').click();
  await expect(page.getByRole('dialog', { name: 'Bucharest in 2040' })).toBeVisible();
});

for (const [name, size, big] of [
  ['320 px', { width: 320, height: 568 }, false],
  ['320 px with 200% text', { width: 320, height: 568 }, true],
  ['1280 px', { width: 1280, height: 800 }, false],
] as const) {
  test(`${name}: the city and a neighbourhood in it fit, in light and dark`, async ({ page }) => {
    await page.setViewportSize(size);
    await live(page, { year: 2030, choices: { 2027: 'move-obor' } }, 'abc', rich);
    if (big) await doubleText(page);
    await button(page, 'See the map of Bucharest').click();
    await expect(city(page).getByRole('group', { name: /^Map of Bucharest/ })).toBeVisible();
    const check = async () => {
      await expectNoTextCutOff(page, '[role=dialog]');
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(page);
      await expectHeadingsInOrder(page);
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await expectContrast(page);
      }
    };
    await check();
    await tap(page, /Rahova/);
    await check();
  });
}
