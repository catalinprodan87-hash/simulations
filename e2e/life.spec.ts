import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { useRealFonts } from './realFonts';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;
const year = (page: Page) => page.locator('.hud__year');

/** Without 3D the flat map stands in, which is quick everywhere. The first test below uses the 3D one. */
const without3d = (page: Page) =>
  page.addInitScript(() => void delete (window as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext);

/** A life under way, put in memory through the module the page itself uses. */
async function live(page: Page, session: object = {}, seed = 'abc') {
  await page.goto('./#/sim/mankind-2040/you');
  await expect(page.getByRole('button', { name: 'Create your character' })).toBeVisible();
  await page.evaluate(
    async ({ session, seed }) => {
      const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
      const character = {
        gender: 'woman', age: 34, work: 'office', pay: 1500, partner: true, partnerPay: 1000, children: [4, 7], parentsAlive: 2,
        home: 'rent', savings: 6000, matters: ['money', 'work', 'family', 'health'],
      };
      s.beginLife('mankind-2040', { character, seed }, 'fractured');
      s.updateSession('mankind-2040', session);
    },
    { session, seed },
  );
}

/** Tab until the focus is on something with this name. */
async function tabTo(page: Page, name: RegExp) {
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => (document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent) ?? '');
    if (name.test(at.trim())) return;
  }
  throw new Error(`Tab never reached ${name}`);
}

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
});

test('a year with the 3D map: home and its money, a thing in the city, where a number comes from', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await live(page, { year: 2036 });
  await expect(page.locator('.lifemap canvas')).toBeVisible({ timeout: 60_000 });
  await expect(year(page)).toHaveText('2036, Fractured World');
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  await snapshot(page, info, 'year');

  const home = page.locator('.maplabel[data-kind=home] button');
  await home.click();
  await expect(page.getByRole('table', { name: 'Money in a month of 2036' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(home).toBeFocused();

  await page.locator('.maplabel[data-kind=thing] button').first().dispatchEvent('click');
  await expect(page.getByText('It stands at an example spot on the map.')).toBeVisible();
  await page.getByRole('button', { name: 'Back to 2036' }).click();

  await page.getByRole('button', { name: /^Money/ }).click();
  await expect(page.getByRole('dialog', { name: 'Where does this come from?' })).toBeVisible();
  await expectNoTextCutOff(page, '[role=dialog]');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /^Money/ })).toBeFocused();
  expect(errors).toEqual([]);
});

test('a whole life by pressing Play', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await without3d(page);
  await live(page);
  await expect(page.locator('.lifemap--flat')).toBeVisible();
  await expect(page.getByText('Nothing has happened yet.', { exact: false }).last()).toBeVisible();
  const play = page.getByRole('button', { name: 'Play', exact: true });
  const last = page.locator('.end__title');
  while (!(await last.isVisible())) {
    await play.click();
    // It stops at a turning point, or at 2040.
    await expect(play.or(last)).toBeVisible({ timeout: 45_000 });
  }
  await expect(last).toContainText('You are 48');
  await expect(last).toBeFocused();
  await expect(page.getByText('You changed nothing in this life', { exact: false })).toBeVisible();
  await expect(page.getByText(/lost a job at least once/)).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  await snapshot(page, info, 'end');
  expect(errors).toEqual([]);
});

test('a life with changes: the end compares, a year can be lived again, Back and reload', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await without3d(page);
  await page.goto('./#/sim/mankind-2040');
  await live(page, { year: 2039, choices: { 2027: 'raise', 2030: 'club' }, notes: { 2029: 'adopt a cat' } });
  await page.getByRole('button', { name: 'Next year' }).click();
  await expect(page.locator('.end__title')).toBeFocused();
  await expect(page.getByText('Without your changes', { exact: true })).toHaveCount(4);
  await expect(page.locator('.story-years').getByText('adopt a cat')).toBeVisible();

  await page.getByRole('button', { name: 'Look at 2030' }).click();
  await expect(year(page)).toHaveText('2030, Fractured World');
  await page.getByRole('button', { name: 'Start again from 2030' }).click();
  const dialog = page.getByRole('dialog', { name: 'Start again from 2030?' });
  await expect(dialog.getByRole('listitem')).toHaveText(['2030: Join a neighbourhood club']);
  await dialog.getByRole('button', { name: 'Start again from 2030' }).click();
  await expect(year(page)).toBeFocused();
  // Choose the first change on offer.
  const choose = page.locator('.changes__list').getByRole('button', { name: /^Choose/ }).first();
  await expect(choose).toBeVisible({ timeout: 30_000 });
  await choose.click();
  await page.getByRole('button', { name: 'Next year' }).click();
  await expect(year(page)).toHaveText('2031, Fractured World');
  await expect(page.locator('.events__did')).toContainText('Your change in 2030:');

  // Leaving and coming back finds the life; the browser's Back button leaves the game.
  await page.goBack();
  await expect(page.getByRole('link', { name: /Back to my life/ })).toBeVisible();
  await page.getByRole('link', { name: /Back to my life/ }).click();
  await expect(year(page)).toHaveText('2031, Fractured World');

  await page.reload();
  await expect(page.getByRole('button', { name: 'Create your character' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('with the keyboard only, from the entry page to 2027', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await without3d(page);
  await page.goto('./#/sim/mankind-2040');
  await expect(page.getByRole('link', { name: 'Live your 2040' })).toBeVisible();
  await tabTo(page, /^Live your 2040/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Surprise me' })).toBeVisible();
  await tabTo(page, /^Surprise me/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'What matters most to you?' })).toBeFocused();
  await tabTo(page, /^Choose your future/);
  await page.keyboard.press('Enter');
  await tabTo(page, /Managed/);
  await page.keyboard.press('Enter');
  await expect(year(page)).toBeFocused();
  await expect(year(page)).toHaveText('2026, Managed Transition');
  await tabTo(page, /^Next year/);
  await page.keyboard.press('Enter');
  await expect(year(page)).toHaveText('2027, Managed Transition');
  await expect(page.getByRole('button', { name: 'Next year' })).toBeFocused();
  await expect(page.getByRole('status').first()).toContainText('2027');
  expect(errors).toEqual([]);
});

test('phone: the sheet grows and shrinks by button and by hand, and leaves its buttons in reach', async ({ page }) => {
  test.skip(!isPhone(page), 'the panel stands beside the map on a wide screen');
  await without3d(page);
  await live(page, { year: 2031 });
  const sheet = page.getByTestId('life-sheet');
  const next = page.getByRole('button', { name: 'Next year' });
  await expect(sheet).toHaveAttribute('data-snap', 'half');
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(sheet).toHaveAttribute('data-snap', 'full');
  // Never over the year and the meters.
  const bar = (await page.locator('.hud').boundingBox())!;
  await expect.poll(async () => Math.round((await sheet.boundingBox())!.y)).toBe(Math.round(bar.y + bar.height));
  await page.getByRole('button', { name: 'Show less' }).click();
  await expect(sheet).toHaveAttribute('data-snap', 'peek');
  await expect(next).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(400);
  const grip = (await page.locator('.lsheet__handle').boundingBox())!;
  const [x, y] = [grip.x + grip.width / 2, grip.y + 14];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 120, { steps: 6 });
  await page.mouse.move(x, 380, { steps: 6 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(sheet).toHaveAttribute('data-snap', 'half');
});

for (const [name, size, big] of [
  ['320 px', { width: 320, height: 640 }, false],
  ['a phone on its side', { width: 844, height: 390 }, false],
  ['a small phone on its side', { width: 667, height: 375 }, false],
  ['200% text', { width: 390, height: 844 }, true],
] as const) {
  test(`${name}: a year and 2040 fit, with nothing cut off`, async ({ page }) => {
    test.skip(!isPhone(page), 'phone sizes');
    await without3d(page);
    await page.setViewportSize(size);
    await live(page, { year: 2031, choices: { 2030: 'club' } });
    if (big) await doubleText(page);
    await expect(page.getByRole('button', { name: 'Next year' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeInViewport({ ratio: 1 });
    // Some of the life can be read without scrolling.
    await expect(page.getByRole('heading', { name: 'What happened' })).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalScroll(page);
    await expectNoTextCutOff(page, '.hud__row');
    await expectNoTextCutOff(page, '.lsheet');
    await page.evaluate(async () => {
      const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
      s.updateSession('mankind-2040', { year: 2040, stage: 'end' });
    });
    await expect(page.getByText(/lost a job at least once/)).toBeVisible();
    await expectNoHorizontalScroll(page);
    // The table of the three futures scrolls on its own when it has to.
    for (const part of ['.end__title', '.end__things', '.lives', '.story-years', '.end__next']) await expectNoTextCutOff(page, part);
  });
}

test('less motion: the years still pass, without animation', async ({ page }) => {
  await without3d(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await live(page);
  if (isPhone(page)) expect(await page.getByTestId('life-sheet').evaluate((e) => getComputedStyle(e).transitionDuration)).toMatch(/^0(\.0+1)?s|^1e-0\ds/);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(year(page)).toHaveText(/^2027/);
});
