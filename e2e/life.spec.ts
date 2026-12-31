import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectApart, expectNoHorizontalScroll, expectNoTextCutOff, expectNothingCovered, expectTouchTargets, snapshot, tabTo, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { areaButton, closePanel, freeMap, live, openArea, openYear, panel, suggested, without3d } from './life-session';
import { useRealFonts } from './realFonts';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;
const year = (page: Page) => page.locator('.hud__year');

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
});

test('a year with the 3D map: home, its money, a thing in the city, where a number comes from', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await live(page, { year: 2036 });
  await expect(page.locator('.lifemap canvas')).toBeVisible({ timeout: 60_000 });
  await expect(year(page)).toHaveText('2036, Fractured World');
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  expect(await freeMap(page), 'the part of the screen that shows the map').toBeGreaterThanOrEqual(0.6);
  await snapshot(page, info, 'year');

  const home = page.locator('.maplabel[data-kind=home] button');
  await home.click();
  await expect(panel(page).getByRole('heading', { name: 'Home', exact: true })).toBeFocused();
  await expect(panel(page).getByRole('heading', { name: /^Your home in/ })).toBeVisible();
  await expect(panel(page)).toContainText(/Housing costs €[\d,]+ a month/);
  await page.keyboard.press('Escape');
  await expect(home).toBeFocused();
  await openArea(page, 'Money');
  await expect(page.getByRole('table', { name: 'Money in a month of 2036' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(areaButton(page, 'Money')).toBeFocused();

  await page.locator('.maplabel[data-kind=thing] button').first().dispatchEvent('click');
  await expect(page.getByText('It stands at an example spot on the map.')).toBeVisible();
  await closePanel(page);

  await openYear(page);
  const meter = panel(page).getByRole('button', { name: /^Money/ });
  await meter.click();
  await expect(page.getByRole('dialog', { name: 'Where does this come from?' })).toBeVisible();
  await expectNoTextCutOff(page, '[role=dialog]');
  await page.keyboard.press('Escape');
  // It opened over the panel, which is still there.
  await expect(meter).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'More about 2036' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('a whole life by pressing Play', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await without3d(page);
  await live(page);
  await expect(page.locator('.lifemap--flat')).toBeVisible();
  await expect(page.locator('.yearcard').getByText('Each year, change something or press Play.')).toBeVisible();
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
  await openYear(page);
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
  await tabTo(page, /^Managed Transition/);
  await page.keyboard.press('Enter');
  await expect(year(page)).toBeFocused();
  await expect(year(page)).toHaveText('2026, Managed Transition');
  await tabTo(page, /^Next year/);
  await page.keyboard.press('Enter');
  await expect(year(page)).toHaveText('2027, Managed Transition');
  await expect(page.getByRole('button', { name: 'Next year' })).toBeFocused();
  await expect(page.getByRole('status').first()).toContainText('2027');
  // The new year is said in one place only.
  await expect(page.getByRole('status').filter({ hasText: '2027' })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('phone: the sheet grows and shrinks by button and by hand, closes when pulled down, and leaves the way on in reach', async ({ page }) => {
  test.skip(!isPhone(page), 'the panel stands beside the map on a wide screen');
  await without3d(page);
  await live(page, { year: 2031 });
  const sheet = panel(page);
  const ways = [page.getByRole('button', { name: 'Next year' }), page.getByRole('button', { name: 'Play', exact: true }), ...(['Money', 'Work', 'Family', 'Home', 'You'] as const).map((a) => areaButton(page, a))];
  const inReach = async () => {
    for (const way of ways) await expect(way).toBeInViewport({ ratio: 1 });
    await expectNothingCovered(page);
  };
  await openArea(page, 'Work');
  await expect(sheet).toHaveAttribute('data-snap', 'half');
  const top = async () => Math.round((await sheet.boundingBox())!.y);
  const settled = async () => {
    let last = -1;
    await expect.poll(async () => last === (last = await top()), { intervals: [120] }).toBe(true);
  };
  await settled();
  await inReach();
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(sheet).toHaveAttribute('data-snap', 'full');
  // Never over the bar with the year.
  const bar = (await page.locator('.hud').boundingBox())!;
  await expect.poll(top).toBe(Math.round(bar.y + bar.height));
  await inReach();
  await page.getByRole('button', { name: 'Show less' }).click();
  await expect(sheet).toHaveAttribute('data-snap', 'half');
  await settled();

  const pull = async (to: number) => {
    const grip = (await page.locator('.lsheet__handle').boundingBox())!;
    const [x, y] = [grip.x + grip.width / 2, grip.y + 14];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, (y + to) / 2, { steps: 6 });
    await page.mouse.move(x, to, { steps: 6 });
    await page.waitForTimeout(150);
    await page.mouse.up();
  };
  await pull(bar.y + bar.height + 20);
  await expect(sheet).toHaveAttribute('data-snap', 'full');
  await settled();
  await pull(380);
  await expect(sheet).toHaveAttribute('data-snap', 'half');
  await settled();
  // Pulled all the way down it closes, and the focus is back at what opened it.
  await pull((await page.locator('.areabar').boundingBox())!.y - 10);
  await expect(sheet).toHaveCount(0);
  await expect(areaButton(page, 'Work')).toBeFocused();
  await inReach();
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
    await expect(page.locator('.yearcard .event, .yearcard .events__did').first()).toBeInViewport();
    await expectNoHorizontalScroll(page);
    await expectNoTextCutOff(page, '.hud__row');
    await expectNoTextCutOff(page, '.yearcard');
    await expectNoTextCutOff(page, '.areabar');
    await expectApart(page, ['.hud', '.yearcard', '.areabar']);
    await expectNothingCovered(page);
    await openYear(page);
    await suggested(page);
    await expect(panel(page).getByRole('heading', { name: 'What happened' })).toBeInViewport({ ratio: 1 });
    await expectNoTextCutOff(page, '.lsheet');
    for (const area of ['Money', 'Work', 'Family', 'Home', 'You'] as const) {
      await openArea(page, area);
      await expectNoTextCutOff(page, '.lsheet');
      await expectNoHorizontalScroll(page);
    }
    await expect(page.getByRole('button', { name: 'Next year' })).toBeInViewport({ ratio: 1 });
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
  await openArea(page, 'You');
  if (isPhone(page)) expect(await page.getByTestId('life-sheet').evaluate((e) => getComputedStyle(e).transitionDuration)).toMatch(/^0(\.0+1)?s|^1e-0\ds/);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(year(page)).toHaveText(/^2027/);
  await expect(panel(page)).toHaveCount(0); // Play closed it
});
