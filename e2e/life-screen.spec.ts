import { expect, test, type Page } from '@playwright/test';
import { expectApart, expectNoHorizontalScroll, expectNothingCovered, expectTouchTargets, snapshot, tabTo, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { AREA_LABELS, areaButton, areaChanges, begin, closePanel, freeMap, live, openArea, openYear, panel, suggested, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/* The map is the screen: what stands on it when a year begins, the five areas and what they hold, and nothing but the map. */

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const year = (page: Page) => page.locator('.hud__year');
const mapOnly = (page: Page) => button(page, 'Map only');
const back = (page: Page) => button(page, 'Back to the game');
const FAMILY = { children: [4, 17], parents: { mother: 66, father: 70 }, savings: 60_000 };

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
  await without3d(page);
});

test('a year begins on the map: a card, five areas and the way on, and no panel', async ({ page }, info) => {
  const errors = watchErrors(page);
  await live(page);
  for (const [at, card] of [[2026, 'This is you'], [2031, 'What happened in 2031'], [2039, 'What happened in 2039']] as const) {
    await begin(page, { year: at });
    await expect(panel(page)).toHaveCount(0);
    await expect(page.getByRole('region', { name: card })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Map of Titan', exact: true })).toBeVisible();
    // The map lies under everything, to the edges of the screen.
    expect(await page.locator('.game__map').boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize()! });
    expect(await freeMap(page), `the free part of the map in ${at}`).toBeGreaterThanOrEqual(0.6);
    await expect(page.locator('.hud__where')).toContainText(/You, \d+ in Titan/);
    await expect(page.locator('.hud__where')).toContainText(/€[\d,]+ (left|short)/);
    await expect(page.locator('.hud__where')).toContainText(/\d+ h free/);
    for (const area of AREA_LABELS) await expect(areaButton(page, area)).toBeInViewport({ ratio: 1 });
    await expect(button(page, 'Next year')).toBeInViewport({ ratio: 1 });
    await expect(button(page, 'Play')).toBeInViewport({ ratio: 1 });
    await expectApart(page, ['.hud', '.yearcard', '.areabar']);
    // The home, the reader's own place on the map, is in the part that nothing covers.
    await expect(page.locator('.maplabel[data-kind=home] button')).toBeInViewport({ ratio: 1 });
    await expectNothingCovered(page);
    await expectNoHorizontalScroll(page);
    await expectTouchTargets(page);
    await snapshot(page, info, `begins-${at}`);
  }
  expect(errors).toEqual([]);
});

test('every change stands in exactly one area', async ({ page }) => {
  test.setTimeout(60_000);
  await live(page, { year: 2031 }, 'abc', FAMILY);
  const all = await page.evaluate(async () => {
    const url = (file: string) => `/simulations/src/life/${file}.ts` as string;
    const [{ ACTION_IDS }, { AREA_OF, AREA_NAMES }] = await Promise.all([import(/* @vite-ignore */ url('numbers')), import(/* @vite-ignore */ url('areas'))]);
    return (ACTION_IDS as string[]).map((id) => [id, AREA_NAMES[AREA_OF[id]] as string]);
  });
  const found: string[][] = [];
  for (const area of AREA_LABELS) {
    await openArea(page, area);
    const ids = await areaChanges(page).locator('[data-change]').evaluateAll((els) => els.map((e) => e.getAttribute('data-change')!));
    found.push(...ids.map((id) => [id, area]));
  }
  // Nobody moves to where they live already.
  expect(found.sort()).toEqual(all.filter(([id]) => id !== 'move-titan').sort());
});

test('with the keyboard only: from the map to an area, a change, and back to the map', async ({ page }) => {
  await live(page, { year: 2031 }, 'abc', FAMILY);
  // The way to work, the reader and the people on the map lead to their areas.
  await tabTo(page, /^You, \d+$/);
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('heading', { level: 2, name: 'You' })).toBeFocused();
  await expect(areaButton(page, 'You')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator('.maplabel[data-kind=you] button')).toBeFocused();

  await tabTo(page, /^Work$/);
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('heading', { level: 2, name: 'Work' })).toBeFocused();
  await tabTo(page, /^Take an evening course/);
  await page.keyboard.press('Enter');
  await tabTo(page, /^Choose/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: /starts next year\.$/ })).toHaveCount(1);
  // The area says which change is waiting, on the bar too.
  await expect(areaButton(page, 'Work')).toHaveAccessibleName(/^Work, change chosen: Take an evening course in digital skills$/);
  await page.keyboard.press('Escape');
  await expect(areaButton(page, 'Work')).toBeFocused();
  await expect(areaButton(page, 'Work')).toHaveAttribute('aria-expanded', 'false');
  // The same key opens it again, and a second press closes it.
  await page.keyboard.press('Enter');
  await expect(panel(page)).toBeVisible();
  await areaButton(page, 'Work').press('Enter');
  await expect(panel(page)).toHaveCount(0);
  await expect(areaButton(page, 'Work')).toBeFocused();
  await tabTo(page, /^Next year$/);
  await page.keyboard.press('Enter');
  await expect(year(page)).toHaveText(/^2032/);
  await expect(areaButton(page, 'Work')).toHaveAccessibleName('Work');
  await expect(page.locator('.events__did')).toContainText('Your change in 2031: Take an evening course');
});

test('someone on the map or in the list opens in Family, and the way back leads to where it came from', async ({ page }) => {
  await live(page, { year: 2031, names: { child1: 'Ana' } }, 'abc', FAMILY);
  await openArea(page, 'Family');
  const row = panel(page).locator('[data-person=child1]');
  await row.press('Enter');
  await expect(panel(page).getByRole('heading', { name: 'Ana' })).toBeFocused();
  await expect(areaButton(page, 'Family')).toHaveAttribute('aria-expanded', 'true');
  await button(page, 'All your people').press('Enter');
  await expect(row).toBeFocused();
  await closePanel(page);
  await expect(areaButton(page, 'Family')).toBeFocused();
});

for (const full of [true, false]) {
  test(`nothing but the map, and back, ${full ? 'where the browser fills the screen' : 'where it cannot, as on an iPhone'}`, async ({ page }, info) => {
    const errors = watchErrors(page);
    await page.addInitScript((full) => {
      if (!full) return void delete (Element.prototype as { requestFullscreen?: unknown }).requestFullscreen;
      (window as any).__asked = 0;
      const ask = Element.prototype.requestFullscreen;
      Element.prototype.requestFullscreen = function (...a) {
        (window as any).__asked++;
        return ask.apply(this, a);
      };
    }, full);
    await live(page, { year: 2031 });
    await mapOnly(page).click();
    await expect(back(page)).toBeFocused();
    if (full) expect(await page.evaluate(() => (window as any).__asked)).toBe(1);
    await expect(year(page)).toBeVisible();
    for (const gone of ['.yearcard', '.areabar', '.lsheet', '.hud__where', '.maplabels__only']) await expect(page.locator(gone)).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Leave' })).toHaveCount(0);
    expect(await freeMap(page)).toBeGreaterThanOrEqual(0.88);
    await expectNothingCovered(page);
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
    await snapshot(page, info, 'map-only');

    await back(page).click();
    await expect(mapOnly(page)).toBeFocused();
    await expect(page.getByRole('region', { name: 'What happened in 2031' })).toBeVisible();
    expect(await page.evaluate(() => document.fullscreenElement === null)).toBe(true);

    // By keyboard, and out again with Escape.
    await page.keyboard.press('Enter');
    await expect(back(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(back(page)).toHaveCount(0);
    await expect(mapOnly(page)).toBeFocused();

    // What is tapped on the map alone is shown in the game.
    await mapOnly(page).click();
    await page.locator('.maplabel[data-kind=home] button').press('Enter');
    await expect(panel(page).getByRole('heading', { name: 'Home', exact: true })).toBeVisible();
    await expect(back(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('Map only stops Play, on a phone on its side and with large text there is a way back', async ({ page }) => {
  await live(page);
  await button(page, 'Play').click();
  await mapOnly(page).click();
  const at = (await year(page).textContent())!;
  await page.waitForTimeout(3_000);
  await expect(year(page)).toHaveText(at);
  await page.addStyleTag({ content: 'html { font-size: 32px !important; }' });
  for (const size of [{ width: 844, height: 390 }, { width: 360, height: 640 }, { width: 320, height: 256 }]) {
    await page.setViewportSize(size);
    await expect(back(page)).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalScroll(page);
    await expectNothingCovered(page);
  }
  await back(page).click();
  await expect(button(page, 'Play')).toBeInViewport({ ratio: 1 });
});

test('the panel of the year holds everything else, and what is suggested is marked in its area', async ({ page }) => {
  await live(page, { year: 2031 });
  await openYear(page);
  await suggested(page);
  const sheet = panel(page);
  for (const name of ['What happened', 'What matters to you', 'Change something?', 'What could happen', 'Keep this life']) await expect(sheet.getByRole('heading', { level: 2, name })).toBeAttached();
  for (const name of ['And if?', 'Write my own', 'Save this life on this device']) await expect(sheet.getByRole('button', { name })).toBeAttached();
  await expect(sheet.getByRole('link', { name: 'How this works' })).toBeAttached();
  const offered = await sheet.locator('.changes__list [data-change]').evaluateAll((els) => els.map((e) => e.getAttribute('data-change')!));
  const marked: string[] = [];
  for (const area of AREA_LABELS) {
    await openArea(page, area);
    marked.push(...(await areaChanges(page).locator('[data-change]:has(.change__suggested)').evaluateAll((els) => els.map((e) => e.getAttribute('data-change')!))));
  }
  expect(offered.length).toBeGreaterThan(0);
  expect(marked.sort()).toEqual(offered.sort());
});
