import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, watchErrors } from './checks';
import { AREA_LABELS, START, openArea, openYear, suggested, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/*
 * One whole life on the real numbers (public/simulations/mankind-2040/life.json); the other life tests use test values. The luck is
 * fixed, but the research can change any number, so nothing here depends on what happens in this life.
 */
test('the real numbers: from the questions to 2040 with one change', async ({ page }, info) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await useRealFonts(page);
  await without3d(page);
  await page.addInitScript(() => {
    crypto.getRandomValues = (<T extends ArrayBufferView | null>(list: T) => (list as Uint32Array).fill(2040) as unknown as T) as Crypto['getRandomValues'];
  });
  const press = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();
  const asks = (name: string) => expect(page.getByRole('heading', { level: 1, name })).toBeFocused();

  const numbers = page.waitForResponse('**/mankind-2040/life.json');
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('link', { name: 'Live your 2040' }).click();
  expect((await numbers).ok()).toBe(true);
  await press('Create your character');
  await asks('You');
  await press(START);
  await press('Woman');
  await asks('How old are you today?');
  await page.getByRole('spinbutton').fill('36');
  await press('Continue');
  await asks('Which neighbourhood do you live in?');
  await press(/^Titan/);
  await press('I rent');
  await press('€400 to €550');
  await press(START);
  await press('A university degree');
  await press('Office');
  await press('Permanent');
  await page.getByRole('spinbutton').fill('6');
  await press('Continue');
  await press(START);
  await press('€1,200 to €1,800');
  await press('€2,000 to €10,000');
  await press('€1,000 to €5,000');
  await press(START);
  await press('No');
  await asks('Do you smoke?');
  for (const answer of ['Every day', 'Once a week or more', 'Every week', 'Six hours or more', 'Skip', 'Often']) await press(answer);
  await press(START);
  await press('Partner and children');
  await asks('How old is your partner?');
  await page.getByRole('spinbutton').fill('38');
  await press('Continue');
  await asks('What comes in for your partner each month?');
  await press('€800 to €1,200');
  await press('High school or a trade school, with or without a course after it');
  await press('Permanent');
  await press('No');
  await asks('How many years have you lived together?');
  await page.getByRole('spinbutton').fill('9');
  await press('Continue');
  await press('Yes');
  await press('We often argue');
  await page.getByRole('spinbutton').fill('5');
  await press('Continue');
  await asks('Are your parents living?');
  for (const parent of ['Your mother', 'Your father']) await page.getByRole('group', { name: parent }).getByRole('button', { name: 'Living', exact: true }).click();
  await press('Continue');
  await press(START);
  await press('Good, or enough to get by');
  await press('Yes');
  await press('Nothing to leave out');
  await asks('What matters most to you?');
  for (const matter of ['Money', 'My work', 'Health', 'Family']) await press(matter);
  await press('Choose your future');
  await press(/^Fractured World/);

  const year = page.locator('.hud__year');
  await expect(year).toHaveText('2026, Fractured World');
  await openYear(page);
  const choose = page.locator('.changes__list').getByRole('button', { name: /^Choose/ }).first();
  await expect(choose).toBeVisible({ timeout: 45_000 });
  await choose.click();
  await suggested(page);
  for (const area of AREA_LABELS) {
    await openArea(page, area);
    await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/);
  }
  for (let y = 2027; y < 2040; y++) {
    await press('Next year');
    await expect(year).toHaveText(`${y}, Fractured World`);
    if (y === 2027) await expect(page.locator('.events__did')).toContainText('Your change in 2026:');
  }
  await press('Next year');

  await expect(page.locator('.end__title')).toContainText('You are 50');
  await expect(page.getByText('Without your changes', { exact: true })).toHaveCount(4);
  await expect(page.getByText(/lost a job at least once/)).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('.story-years').first()).toContainText('You chose:');
  await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/);
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  await snapshot(page, info, 'real-end');

  for (const about of ['100 lives like yours', 'Your 2040 in each future']) {
    await press(`Where does this come from? ${about}`);
    const dialog = page.getByRole('dialog', { name: 'Where does this come from?' });
    await expect(dialog.getByRole('heading', { name: 'Numbers about people' })).toBeVisible();
    await expect(dialog).not.toContainText(/NaN|undefined|for tests only|No data/);
    await expectNoTextCutOff(page, '[role=dialog]');
    await page.keyboard.press('Escape');
  }
  expect(errors).toEqual([]);
});
