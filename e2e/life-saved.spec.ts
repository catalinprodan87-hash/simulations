/* Saving a life on the device: nothing before the button, the same life after a reload, forgetting it, and a browser that refuses. */
import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, tabTo, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { live, openYear, without3d } from './life-session';
import { useRealFonts } from './realFonts';

const KEY = 'simulations.life.mankind-2040';
const year = (page: Page) => page.locator('.hud__year');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const what = (page: Page) => page.locator('.yearcard__said');
const kept = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEY);

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
  await without3d(page);
});

test('nothing is kept until asked; a saved life is there after a reload, and can be forgotten', async ({ page }, info) => {
  const errors = watchErrors(page);
  await live(page, { year: 2031, choices: { 2027: 'raise' }, notes: { 2029: 'adopt a cat' } });
  await expect(year(page)).toHaveText(/^2031/);
  await button(page, 'Next year').click();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);

  await openYear(page);
  const save = button(page, 'Save this life on this device');
  await expect(save).toHaveAccessibleDescription(/answers, including health and family if you gave them.*sent nowhere.*Anyone using this browser can open it/);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  // By keyboard.
  await tabTo(page, /^Save this life on this device$/);
  await page.keyboard.press('Enter');
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  await expect(button(page, 'Forget the saved life')).toBeFocused();
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await snapshot(page, info, 'saved-year');

  // Each further year is written by itself.
  await button(page, 'Next year').click();
  await expect(year(page)).toHaveText(/^2033/);
  expect(JSON.parse((await kept(page))!)).toMatchObject({ year: 2033 });
  const told = await what(page).innerText();

  await page.reload();
  await expect(button(page, 'Create your character')).toBeVisible();
  await expect(button(page, 'Go on with your saved life')).toHaveAccessibleDescription('You are in 2033, in Fractured World.');
  await page.goto('./#/sim/mankind-2040');
  const go = button(page, 'Go on with your saved life');
  await expect(go).toHaveAccessibleDescription('You are in 2033, in Fractured World.');
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await snapshot(page, info, 'saved-entry');
  await go.click();
  await expect(year(page)).toHaveText(/^2033/);
  expect(await what(page).innerText()).toBe(told);
  await openYear(page);
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  await expect(page.getByText(/numbers have changed/)).toHaveCount(0);

  await page.reload();
  await page.goto('./#/sim/mankind-2040');
  await button(page, 'Forget the saved life').click();
  const ask = page.getByRole('dialog', { name: 'Forget the saved life?' });
  await expectTouchTargets(page);
  await ask.getByRole('button', { name: 'Keep the saved life' }).click();
  await button(page, 'Forget the saved life').click();
  await ask.getByRole('button', { name: 'Forget the saved life' }).click();
  await expect(go).toHaveCount(0);
  await expect(page.locator('h1')).toBeFocused();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(errors).toEqual([]);
});

test('a life forgotten in one tab is not written back by the other', async ({ page }) => {
  await live(page, { year: 2031 });
  await openYear(page);
  await button(page, 'Save this life on this device').click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  const other = await page.context().newPage();
  await other.goto('./#/sim/mankind-2040');
  await button(other, 'Forget the saved life').click();
  await other.getByRole('dialog').getByRole('button', { name: 'Forget the saved life' }).click();
  await expect(button(page, 'Save this life on this device')).toBeVisible();
  await button(page, 'Next year').click();
  await expect(year(page)).toHaveText(/^2032/);
  expect(await kept(page)).toBeNull();
});

test('when the browser blocks storage, the page says the life is not saved and the game goes on', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await live(page, { year: 2031 });
  await openYear(page);
  await button(page, 'Save this life on this device').click();
  const lost = page.getByText('This life is not saved: the browser did not let the app write it to this device.');
  await expect(lost).toHaveCount(1);
  await expect(lost).toBeVisible();
  // With the panel closed it stands on the card.
  await page.keyboard.press('Escape');
  await expect(lost).toBeVisible();
  await button(page, 'Next year').click();
  await expect(year(page)).toHaveText(/^2032/);
  await page.goto('./#/sim/mankind-2040');
  await expect(page.getByRole('link', { name: 'Back to my life' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('at 320 px and with 200% text nothing is cut off', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the narrow screen');
  await page.setViewportSize({ width: 320, height: 640 });
  for (const big of [false, true]) {
    await live(page, { year: 2040, stage: 'end' });
    if (big) await doubleText(page);
    const save = button(page, 'Save this life on this device');
    if (await save.isVisible()) await save.click();
    else await expect(page.getByText('A life is already saved')).toBeVisible();
    await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
    await expectNoTextCutOff(page, 'section.end__part:has(button[aria-describedby])');
    await snapshot(page, info, `saved-end-320${big ? '-200' : ''}`);

    await page.reload();
    await page.goto('./#/sim/mankind-2040');
    if (big) await doubleText(page);
    await expect(button(page, 'Go on with your saved life')).toBeVisible();
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
    await expectNoTextCutOff(page, '.saved');
    await snapshot(page, info, `saved-entry-320${big ? '-200' : ''}`);
    await button(page, 'Forget the saved life').click();
    await expectNoTextCutOff(page, '[role=dialog]');
    await page.getByRole('dialog').getByRole('button', { name: 'Forget the saved life' }).click();
    await expect(button(page, 'Go on with your saved life')).toHaveCount(0);
  }
});
