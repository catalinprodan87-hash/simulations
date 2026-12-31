import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectApart, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectNothingCovered, expectTouchTargets } from './checks';
import { useTestLife } from './life-data';
import { AREA_LABELS, areaButton, areaChanges, live, openArea, openYear, panel, suggested, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/* The game by keyboard, for a screen reader, on very small screens, with large text and in forced colours. */

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;
const year = (page: Page) => page.locator('.hud__year');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

/** Change the life in memory, as a press further on in the game would. */
const jump = (page: Page, patch: object) =>
  page.evaluate(async (patch) => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    s.updateSession('mankind-2040', patch);
  }, patch);

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
  await without3d(page);
});

test('the focus is never lost: looking on to this year, and the home on the map of 2040', async ({ page }) => {
  await live(page, { year: 2031 });
  await button(page, 'Look at 2030').press('Enter');
  // At the year being lived this arrow goes away.
  await button(page, 'Look at 2031').press('Enter');
  await expect(year(page)).toHaveText(/^2031/);
  await expect(year(page)).toBeFocused();

  await jump(page, { year: 2040, stage: 'end' });
  const home = page.locator('.maplabel[data-kind=home] button');
  await home.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'On the map in 2040' });
  await expect(dialog).toBeFocused();
  await expectHeadingsInOrder(page, '[role=dialog]');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(home).toBeFocused();
});

test('read aloud: how many suggestions there are, a result that was asked for, and the 100 lives, each once', async ({ page }) => {
  // The panel is open before the answer is there: its count is said when it comes.
  let arrive = () => {};
  const held = new Promise<void>((go) => (arrive = go));
  await page.route('**/src/life/livesWorker.ts*', async (route) => (await held, route.continue()));
  await live(page, { year: 2031 });
  await openYear(page);
  const changes = page.locator('.changes');
  await expect(changes.locator('.changes__place')).toHaveAttribute('aria-busy', 'true');
  arrive();
  await expect(changes.locator('> [role=status]')).toHaveText(/^(Suggestions for 2031: [123]\.|No change clearly helps)/, { timeout: 30_000 });
  // Those results stand there to be read; they do not speak by themselves.
  await expect(changes.locator('.changes__place [role=status]')).toHaveCount(0);
  await expectHeadingsInOrder(page);

  await openArea(page, 'Work');
  const others = areaChanges(page);
  // A suggested one has its result already, so one that is not.
  await others.locator('.change:not(:has(.change__suggested)) .change__open').first().click();
  await expect(others.locator('li').getByRole('status')).toContainText('Out of 100 lives like yours', { timeout: 30_000 });
  await others.getByRole('button', { name: /^More/ }).first().click();
  await expect(others.getByRole('heading', { name: 'In the other futures', level: 5 })).toBeVisible();
  await expectHeadingsInOrder(page);

  await jump(page, { year: 2040, stage: 'end' });
  await expect(page.locator('.end').getByRole('status')).toHaveText('The 100 lives like yours are ready.', { timeout: 30_000 });
  await expectHeadingsInOrder(page);
});

for (const [name, size, big] of [
  ['320 by 568 px', { width: 320, height: 568 }, false],
  ['320 by 568 px with 200% text', { width: 320, height: 568 }, true],
  ['390 by 844 px with 200% text', { width: 390, height: 844 }, true],
  ['a computer screen at 400% zoom', { width: 320, height: 256 }, false],
] as const) {
  test(`${name}: the map, the year, the areas, the meters and every button are in reach`, async ({ page }) => {
    test.skip(!isPhone(page), 'phone sizes');
    test.setTimeout(60_000);
    await page.setViewportSize(size);
    await live(page, { year: 2036, choices: { 2030: 'club' } });
    if (big) await doubleText(page);
    const box = async (q: string) => (await page.locator(q).boundingBox())!;
    const wayOn = async () => {
      await expect(button(page, 'Next year')).toBeInViewport({ ratio: 1 });
      await expect(button(page, 'Play')).toBeInViewport({ ratio: 1 });
      for (const area of AREA_LABELS) await expect(areaButton(page, area)).toBeInViewport({ ratio: 1 });
      await expectNothingCovered(page);
    };

    // The card lies between the bar and the areas; folded away it leaves the map.
    await wayOn();
    await expectTouchTargets(page);
    await expect(page.locator('.yearcard .event, .yearcard .events__did').first()).toBeInViewport();
    await expectApart(page, ['.hud', '.yearcard', '.areabar']);
    await expectNoTextCutOff(page, '.yearcard');
    await button(page, 'What happened in 2036').click();
    await expect(button(page, 'What happened in 2036')).toBeFocused();
    const line = await box('.yearcard');
    const bar = await box('.hud');
    expect(line.y - bar.y - bar.height, 'the map over the folded card').toBeGreaterThanOrEqual(size.height > 300 ? 80 : 40);
    if (size.height > 300) await expect(page.locator('.maplabel[data-kind=home]')).toBeVisible();
    await wayOn();
    await expectTouchTargets(page);
    await button(page, 'What happened in 2036').click();

    // A panel, at every height it can have.
    await openYear(page);
    await suggested(page);
    const sheet = panel(page);
    const handle = page.locator('.lsheet__handle');
    const seen: number[] = [];
    for (let press = 0; press < 3; press++) {
      await page.waitForTimeout(350); // the sheet has moved
      const free = Math.round((await box('.lsheet')).y) - Math.round(bar.y + bar.height);
      expect(free, 'the sheet lies over the bar').toBeGreaterThanOrEqual(0);
      seen.push(free);
      await wayOn();
      // Where half would leave no map there is one height, and the handle says so.
      if (await handle.isDisabled()) break;
      const before = (await sheet.boundingBox())!.height;
      await handle.click();
      // A press always changes something.
      await expect.poll(async () => (await sheet.boundingBox())!.height).not.toBe(before);
    }
    // With large text the bar ends within a pixel.
    expect(Math.min(...seen), 'the sheet made large').toBeLessThanOrEqual(1);
    if (seen.length > 1) expect(Math.max(...seen), 'the map over half a sheet').toBeGreaterThanOrEqual(80);

    await expectTouchTargets(page);
    await panel(page).getByRole('button', { name: /^Health/ }).click();
    await expect(page.getByRole('dialog', { name: 'Where does this come from?' })).toBeVisible();
    await expectNoTextCutOff(page, '[role=dialog]');
    await page.keyboard.press('Escape');
    for (const area of AREA_LABELS) {
      await openArea(page, area);
      await expectNoTextCutOff(page, '.lsheet');
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(page);
      await expectHeadingsInOrder(page);
    }

    await jump(page, { year: 2040, stage: 'end' });
    await expect(page.getByText(/lost a job at least once/)).toBeVisible({ timeout: 30_000 });
    await expectNoHorizontalScroll(page);
    await expectNothingCovered(page);
    await expectNoTextCutOff(page, '.story-years');
  });
}

test('while looking back the words beside the year break between words, and the bar stays one row', async ({ page }) => {
  test.skip(!isPhone(page), 'phone sizes');
  await live(page, { year: 2031, looking: 2030 });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const broken = await page.locator('.hud__where strong').evaluate((el) => {
      const text = el.firstChild as Text;
      return [...text.data.matchAll(/\S+/g)].filter((word) => {
        const range = document.createRange();
        range.setStart(text, word.index);
        range.setEnd(text, word.index + word[0].length);
        return range.getClientRects().length > 1;
      }).map((word) => word[0]);
    });
    expect(broken, `at ${width}px`).toEqual([]);
    await expectNoHorizontalScroll(page);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  const [leave, bar] = [(await page.getByRole('link', { name: 'Leave' }).boundingBox())!, (await year(page).boundingBox())!];
  expect(leave.y).toBeLessThan(bar.y + bar.height);
});

test('the map credit is as large to tap as any other link', async ({ page }) => {
  await live(page, { year: 2031 });
  const link = page.getByRole('link', { name: /OpenStreetMap/ });
  await expect(link).toBeVisible();
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
  // On a narrow map the credit takes two lines, and "Map:" stays whole.
  await page.setViewportSize({ width: 320, height: 568 });
  expect((await page.locator('.maplabels__credit > span').boundingBox())!.height).toBeLessThan(24);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`contrast, ${scheme}: a year and 2040 in each future, and a chosen answer`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme });
    await live(page, { year: 2036, choices: { 2030: 'club', 2036: 'club' } });
    for (const future of ['ai-boom', 'fractured', 'managed']) {
      await jump(page, { future, stage: 'year', year: 2036 });
      await expect(page.locator('.yearcard')).toBeVisible();
      await expectContrast(page);
      await openYear(page);
      await suggested(page);
      await expectContrast(page);
      for (const area of AREA_LABELS) {
        await openArea(page, area);
        await expectContrast(page);
      }
      await jump(page, { stage: 'end', year: 2040 });
      await expect(page.locator('.lives')).toBeVisible({ timeout: 30_000 });
      await expectContrast(page);
    }
    await jump(page, { stage: 'futures' });
    await expectContrast(page);
    await jump(page, { stage: 'questions', question: 13 });
    const chosen = page.getByRole('button', { name: 'Money', pressed: true });
    await expect(chosen).toBeVisible();
    await expectContrast(page);
    // Yellow beside white is hard to tell for some eyes: a tick in the colour of the words says it too.
    expect(await chosen.evaluate((e) => getComputedStyle(e, '::after').borderRightWidth)).toBe('3px');
  });
}

test('forced colours: the futures have an edge, and what is chosen has the system colour', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await live(page, { year: 2031 });
  await openYear(page);
  await suggested(page);
  const system = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.cssText = 'forced-color-adjust: none; background: Highlight';
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  });
  await openArea(page, 'Work');
  // The area that is open has it too.
  await expect(areaButton(page, 'Work')).toHaveCSS('background-color', system);
  await areaChanges(page).locator('.change__open').first().click();
  const choose = areaChanges(page).locator('.change__choose').first();
  await choose.click();
  // The pointer still stands on it.
  await expect(choose).toHaveCSS('background-color', system);
  await jump(page, { stage: 'futures' });
  await expect(page.locator('.create__band').first()).toHaveCSS('border-top-width', '2px');
});

test('leaving a life and coming back three times leaves one map and one set of helpers', async ({ page }) => {
  await live(page, { year: 2031 });
  await openYear(page);
  await suggested(page);
  const helpers = page.workers().length;
  expect(helpers).toBeGreaterThan(0);
  for (let time = 0; time < 3; time++) {
    await page.getByRole('link', { name: 'Leave' }).click();
    await expect(page.locator('.lifemap')).toHaveCount(0);
    await page.getByRole('link', { name: /Back to my life/ }).click();
    await openYear(page);
    await suggested(page);
  }
  await expect(page.locator('.lifemap')).toHaveCount(1);
  expect(page.workers().length).toBe(helpers);
});
