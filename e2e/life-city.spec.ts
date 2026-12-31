import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectApart, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectNothingCovered, expectTouchTargets, tabTo, watchErrors } from './checks';
import { begin, live, openArea, panel, without3d } from './life-session';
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
  const size = page.viewportSize()!;
  for (const [width, height, colorScheme] of [[320, 568, 'dark'], [667, 375, 'dark'], [size.width, size.height, 'light']] as const) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme });
    // Nothing of the map before it shows through, and the words are not under the bar, the card or the areas.
    await expect(page.locator('.maplabel').filter({ visible: true })).toHaveCount(0);
    // The card takes its height for the new size first.
    await expect(async () => {
      await expectApart(page, ['.game__nomap > p', '.hud', '.yearcard', '.areabar']);
      await expectApart(page, ['.game__nomap button', '.hud', '.yearcard', '.areabar']);
      await expectNothingCovered(page);
    }).toPass({ timeout: 5000 });
    await expectNoTextCutOff(page, '.game__nomap');
    await expectContrast(page);
  }
  // The game goes on.
  await button(page, 'Next year').click();
  await expect(page.locator('.hud__year')).toHaveText(/^2029/);
  down = false;
  await button(page, 'Try again').click();
  await expect(map(page, 'Obor')).toBeVisible();
  await expect(page.getByText('The map of Obor did not load.')).toHaveCount(0);
});

test('with the keyboard only: the question, the map of the city, a move and the year after it', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await live(page);
  await page.evaluate(async () => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    s.updateSession('mankind-2040', { stage: 'questions', question: 8, draft: { gender: 'woman', age: 36, work: 'office', pay: 1500, partner: false, children: [] } });
  });
  await expect(page.getByRole('heading', { level: 1, name: 'Which neighbourhood do you live in?' })).toBeVisible();
  await tabTo(page, /^Rahova/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'What is your home?' })).toBeFocused();

  await begin(page, { year: 2028 }, 'abc', rich);
  await expect(map(page, 'Titan')).toBeVisible();
  await tabTo(page, /^Home$/);
  await page.keyboard.press('Enter');
  const way = button(page, 'See the map of Bucharest');
  await tabTo(page, /^See the map of Bucharest/);
  await page.keyboard.press('Enter');
  await expect(city(page)).toBeFocused();
  await expect(city(page).getByRole('group', { name: 'Map of Bucharest in 2028' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(city(page)).toHaveCount(0);
  await expect(way).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(city(page).getByRole('group', { name: 'Map of Bucharest in 2028' })).toBeVisible();
  await tabTo(page, /^Obor/);
  await page.keyboard.press('Enter');
  await expect(city(page).getByRole('heading', { name: 'Obor' })).toBeFocused();
  await expect(city(page)).toContainText(/Usual rent.*€[\d,]+.*Usual price.*€[\d,]+.*Trip to work.*minutes/);
  await tabTo(page, /^See the move to Obor/);
  await page.keyboard.press('Enter');
  await expect(city(page)).toHaveCount(0);
  await expect(panel(page).getByRole('heading', { level: 2, name: 'Home' })).toBeAttached();
  const card = page.locator('[data-change="move-obor"]');
  await expect.poll(() => card.evaluate((c) => c.contains(document.activeElement)), { timeout: 30_000 }).toBe(true);
  await expect(card).toBeInViewport();
  // Nothing was chosen on the way.
  const choose = card.getByRole('button', { name: /^Choose/ });
  await expect(choose).toHaveAttribute('aria-pressed', 'false');
  await tabTo(page, /^Choose/);
  await expect(choose).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(card.locator('[aria-pressed=true]')).toBeFocused();
  await tabTo(page, /^Next year/);
  await page.keyboard.press('Enter');
  await expect(page.locator('.hud__where')).toContainText('in Obor');
  await expect(map(page, 'Obor')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the city that does not load says so, and can be tried again', async ({ page }) => {
  let down = true;
  await page.route('**/city.json', (route) => (down ? route.fulfill({ status: 404 }) : route.continue()));
  await live(page, { year: 2028 }, 'abc', rich);
  await openArea(page, 'Home');
  await button(page, 'See the map of Bucharest').click();
  await expect(city(page).getByText('The map of Bucharest did not load.')).toBeVisible();
  down = false;
  await city(page).getByRole('button', { name: 'Try again' }).click();
  await expect(city(page).getByRole('group', { name: /^Map of Bucharest/ })).toBeVisible();
});

test('where the life without changes went on is said in the year and at the end', async ({ page }) => {
  await live(page, { year: 2030, choices: { 2027: 'move-obor' } }, 'abc', rich);
  const said = page.getByText('Without your changes you would live in Titan.');
  await openArea(page, 'Home');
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
  ['a phone on its side', { width: 667, height: 375 }, false],
  ['1280 px', { width: 1280, height: 800 }, false],
] as const) {
  test(`${name}: the city and a neighbourhood in it fit, in light and dark`, async ({ page }, info) => {
    test.skip(size.width === 667 && info.project.name === 'desktop', 'phone sizes');
    await page.setViewportSize(size);
    await live(page, { year: 2030, choices: { 2027: 'move-obor' } }, 'abc', rich);
    if (big) await doubleText(page);
    await openArea(page, 'Home');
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
