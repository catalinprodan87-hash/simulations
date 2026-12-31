import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, tabTo, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { live, openYear, without3d } from './life-session';
import { useRealFonts } from './realFonts';

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
  await without3d(page);
});

const sheet = (page: Page) => page.getByRole('dialog', { name: 'And if?' });
const opener = (page: Page) => page.getByRole('button', { name: 'And if?', exact: true });
/** The life as the app holds it. */
const held = (page: Page) =>
  page.evaluate(async () => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    return JSON.stringify(s.getSession('mankind-2040'));
  });

/** The page never scrolls sideways and nothing in the sheet is cut off. */
async function fits(page: Page) {
  await expectNoHorizontalScroll(page);
  expect(await page.locator('.sheet').last().evaluate((el) => el.scrollWidth - el.clientWidth), 'the sheet scrolls sideways').toBeLessThanOrEqual(0);
  await expectNoTextCutOff(page, '.sheet');
}

test('asked in 2027 for 2030: the numbers add up, and the life is as it was', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await live(page, { year: 2027 });
  await openYear(page);
  await opener(page).scrollIntoViewIfNeeded().catch(() => {});
  const before = await held(page);
  await opener(page).click();
  await expect(sheet(page)).toContainText('100 lives like yours from 2027 on. What will happen in your own life is not shown.');
  await expect(sheet(page).locator('[aria-pressed="true"]')).toHaveCount(0);
  await sheet(page).getByRole('combobox', { name: 'In which year' }).selectOption('2030');
  await sheet(page).getByRole('button', { name: 'You lose your job' }).click();
  await sheet(page).getByRole('button', { name: 'Show what follows' }).click();
  const status = sheet(page).getByRole('status');
  await expect(status).toContainText('of the 100 lives count.', { timeout: 60_000 });
  // It opened below the question: the page has gone to it, and it has the focus.
  const answer = sheet(page).getByRole('heading', { name: 'You lose your job in 2030' });
  await expect(answer).toBeFocused();
  const fromTop = () => answer.evaluate((h) => Math.round(h.getBoundingClientRect().top - h.closest('.sheet')!.getBoundingClientRect().top));
  await expect.poll(fromTop).toBeLessThan(80);
  expect(await fromTop()).toBeGreaterThanOrEqual(0);
  const lives = Number(/^(\d+) of/.exec((await status.textContent())!)![1]);

  const splits = await sheet(page).getByRole('list', { name: 'Better or worse' }).locator('.tally > .visually-hidden').allTextContents();
  expect(splits.length).toBeGreaterThan(1);
  for (const said of splits) {
    const [, better, of, same, worse] = /better in (\d+) of (\d+) lives, about the same in (\d+), worse in (\d+)/.exec(said)!.map(Number);
    expect(of).toBe(lives);
    expect(better + same + worse).toBe(lives);
  }
  await expect(sheet(page)).toContainText(`of ${lives} lives:`);
  await sheet(page).locator('summary').first().click();
  const table = sheet(page).getByRole('table', { name: /Money left each month/ });
  await expect(table.getByRole('row')).toHaveCount(12);
  await expectTouchTargets(page);
  await expectHeadingsInOrder(page, '.sheet');
  await fits(page);
  await snapshot(page, info, 'andif');
  await sheet(page).locator('.andif__answer').screenshot({ path: info.outputPath('andif-answer.png') });

  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectContrast(page);
  }
  await page.emulateMedia({ colorScheme: 'dark' });
  await sheet(page).locator('.andif__answer').screenshot({ path: info.outputPath('andif-dark.png') });

  const where = sheet(page).getByRole('button', { name: 'Where does this come from?' });
  await where.click();
  await expect(page.getByRole('dialog', { name: 'Where does this come from?' })).toContainText('And if? You lose your job in 2030');
  await page.keyboard.press('Escape');
  await expect(where).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
  await expect(opener(page)).toBeFocused();
  expect(await held(page)).toBe(before);
  expect(errors).toEqual([]);
});

test('by keyboard only, and at 320 px with text twice the size', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await live(page, { year: 2027 });
  await tabTo(page, /^More about 2027$/);
  await page.keyboard.press('Enter');
  await tabTo(page, /^And if\?$/);
  await page.keyboard.press('Enter');
  await tabTo(page, /^2028/);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(sheet(page).getByRole('combobox')).toHaveValue('2030');
  await tabTo(page, /^You fall ill for a long time$/);
  await page.keyboard.press('Enter');
  await tabTo(page, /^Show what follows$/);
  await page.keyboard.press('Enter');
  await expect(sheet(page).getByRole('status')).toContainText('of the 100 lives', { timeout: 60_000 });
  await tabTo(page, /^The numbers by year/);
  await page.keyboard.press('Enter');
  await expect(sheet(page).getByRole('table').first()).toBeVisible();

  await page.setViewportSize({ width: 320, height: 640 });
  await fits(page);
  await expectTouchTargets(page);
  await doubleText(page);
  await fits(page);
  await expectTouchTargets(page);
  await snapshot(page, info, 'andif-large');
  await page.keyboard.press('Escape');
  await expect(opener(page)).toBeFocused();
  expect(errors).toEqual([]);
});

test('own words fill it in, and nothing is asked yet', async ({ page }) => {
  const errors = watchErrors(page);
  await live(page, { year: 2027 });
  const before = await held(page);
  await openYear(page);
  await page.getByRole('button', { name: 'Write my own' }).click();
  await page.getByRole('textbox', { name: 'What would you change in 2027?' }).fill('ce ar fi dacă îmi pierd jobul în 2030');
  await page.keyboard.press('Enter');
  await expect(sheet(page).getByRole('button', { name: 'You lose your job' })).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet(page).getByRole('combobox')).toHaveValue('2030');
  await expect(sheet(page).getByRole('button', { name: 'Show what follows' })).toBeVisible();
  await expect(sheet(page).getByRole('status')).toHaveCount(0);
  expect(await held(page)).toBe(before);
  expect(errors).toEqual([]);
});

test('from 2040 the own life stands beside the life as it was', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await live(page, { year: 2040, stage: 'end' });
  await expect(page.locator('.end__title')).toBeVisible();
  const before = await held(page);
  await opener(page).click();
  await sheet(page).getByRole('combobox').selectOption('2030');
  await sheet(page).getByRole('button', { name: 'You fall ill for a long time' }).click();
  await sheet(page).getByRole('button', { name: 'Show what follows' }).click();
  const own = sheet(page).getByRole('region', { name: 'Your own life with it' });
  await expect(own.getByRole('listitem', { name: 'Health' })).toContainText('As it was');
  await expect(sheet(page).getByRole('status')).toContainText('of the 100 lives', { timeout: 60_000 });
  await fits(page);
  await expectHeadingsInOrder(page, '.sheet');
  await snapshot(page, info, 'andif-end');
  await own.screenshot({ path: info.outputPath('andif-own.png') });
  await page.keyboard.press('Escape');
  await expect(opener(page)).toBeFocused();
  expect(await held(page)).toBe(before);
  expect(errors).toEqual([]);
});
