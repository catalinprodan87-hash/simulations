/* A world nobody knows: choosing it, a year in it with a crisis and the news, the map of the city, and the course it took. */
import { expect, test, type Page } from '@playwright/test';
import { lifeContext } from '../src/life/world';
import { pathOf } from '../src/life/worlds';
import { readFileSync } from 'node:fs';
import type { SimulationData } from '../src/data/schema';
import { FUTURE_IDS } from '../src/data/years';
import type { LifeNumberId } from '../src/life/numbers';
import { doubleText, expectContrast, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, tabTo, watchErrors } from './checks';
import { testLifeData } from '../tests/life/testNumbers';
import { useTestLife } from './life-data';
import { areaChanges, begin, closePanel, live, openArea, openYear, panel, suggested, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/** The world moves as much as the research says, whatever the numbers about people are here. */
const MOVES: Partial<Record<LifeNumberId, number>> = {
  'world.drift': 0.8, 'world.recessionRate': 9.5, 'world.recessionUnemployment': 35, 'world.recessionGdp': -6, 'world.recessionYears': 7, 'world.energyRate': 8, 'world.energyPrice': 20, 'world.energyYears': 6,
};
const BASE = 'public/simulations/mankind-2040';
const read = (file: string) => JSON.parse(readFileSync(`${BASE}/${file}`, 'utf8'));
const sim = {
  manifest: read('manifest.json'),
  futures: Object.fromEntries(FUTURE_IDS.map((f) => [f, { indicators: read(`futures/${f}/indicators.json`), headlines: [] }])),
} as unknown as SimulationData;
const ctx = lifeContext(sim, testLifeData(MOVES), 'drawn');
/** A life whose world has a recession in 2030, half of which is gone before 2040, and an energy crisis later. */
const SEED = Array.from({ length: 5000 }, (_, k) => `w${k}`).find((s) => {
  const { recession, energy } = pathOf(ctx, s);
  return recession.begins.every((b, i) => b === (i === 4)) && energy.begins.filter(Boolean).length === 1 && energy.begins.indexOf(true) > 5;
})!;

const year = (page: Page) => page.locator('.hud__year');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
  await page.route('**/mankind-2040/life.json', (route) => route.fulfill({ json: testLifeData(MOVES) }));
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`choosing the world nobody knows, in ${colorScheme}`, async ({ page }, info) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme });
    await without3d(page);
    await live(page, { stage: 'futures' });
    const nobody = button(page, 'Nobody knows');
    await expect(nobody).toBeVisible();
    await expect(nobody).toHaveAccessibleDescription(/It starts as a mix of the three futures below, by how likely each one is: AI Boom \d+%/);
    await expect(button(page, /chance decide/)).toHaveCount(0);
    await expectContrast(page);
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
    await expectNoTextCutOff(page, '.create');
    await snapshot(page, info, `world-choice-${colorScheme}`);
    await tabTo(page, /^Nobody knows/);
    await page.keyboard.press('Enter');
    await expect(year(page)).toHaveText('2026, A drawn world');
    expect(errors).toEqual([]);
  });

  test(`a year with a crisis, the city and 2040, in ${colorScheme}`, async ({ page }, info) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme });
    await without3d(page);
    await live(page, {});
    await begin(page, { year: 2030 }, SEED, {}, 'drawn');
    await expect(year(page)).toHaveText('2030, A drawn world');
    await expect(page.locator('main')).toHaveAttribute('data-tone', '0');
    await expect(page.getByRole('list', { name: 'In this world' })).toContainText('A recession begins.');
    await expectContrast(page);
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
    await snapshot(page, info, `world-year-${colorScheme}`);

    await openYear(page);
    await suggested(page);
    await expect(panel(page)).toContainText('In this first year the recession raises it by about 35% of its level');
    await expect(panel(page)).toContainText(/In 2030 its numbers are a mix of the written futures: \d+% AI Boom/);
    await expectContrast(page);
    await panel(page).getByRole('heading', { name: 'In the news' }).scrollIntoViewIfNeeded();
    await snapshot(page, info, `world-news-${colorScheme}`);
    await panel(page).getByRole('button', { name: /^Where does this come from\?.*recession begins/ }).click();
    const where = page.getByRole('dialog', { name: 'Where does this come from?' });
    await expect(where).toContainText('This world is drawn.');
    await expectContrast(page);
    await snapshot(page, info, `world-where-${colorScheme}`);
    await page.keyboard.press('Escape');
    // A change is compared in the three written futures as well.
    await openArea(page, 'Work');
    await areaChanges(page).locator('.change__open').first().click();
    await areaChanges(page).getByRole('button', { name: /^More about/ }).first().click();
    const compared = areaChanges(page).getByText('In the three written futures').first();
    await expect(compared).toBeVisible({ timeout: 30_000 });
    await compared.scrollIntoViewIfNeeded();
    await snapshot(page, info, `world-change-${colorScheme}`);
    await closePanel(page);

    await begin(page, { year: 2040, stage: 'end' }, SEED, {}, 'drawn');
    const course = page.locator('section', { has: page.getByRole('heading', { name: 'The course this world took' }) }).last();
    await expect(course).toContainText('A recession began in 2030, and an energy crisis began in');
    await expect(page.locator('.lives')).toBeVisible({ timeout: 30_000 });
    await expectContrast(page);
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
    await course.scrollIntoViewIfNeeded();
    await snapshot(page, info, `world-course-${colorScheme}`);
    await page.getByRole('region', { name: 'Your 2040 in each future' }).scrollIntoViewIfNeeded();
    await snapshot(page, info, `world-futures-${colorScheme}`);
    await button(page, 'Replay in another drawn world').click();
    await expect(year(page)).toHaveText('2026, A drawn world');
    expect(errors).toEqual([]);
  });
}

test('the map in 3D, and of the whole city, in a drawn world', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await live(page, {});
  await begin(page, { year: 2036 }, SEED, {}, 'drawn');
  await expect(page.locator('.lifemap canvas')).toBeVisible({ timeout: 60_000 });
  await snapshot(page, info, 'world-map');
  await openArea(page, 'Home');
  await button(page, 'See the map of Bucharest').first().click();
  await expect(page.getByRole('group', { name: 'Map of Bucharest in 2036' })).toBeVisible();
  await expect(page.locator('.citymap')).toHaveAttribute('data-tone', '0');
  await snapshot(page, info, 'world-city');
  expect(errors).toEqual([]);
});

test('a life in a drawn world is saved and opened again as it was', async ({ page }) => {
  await without3d(page);
  await live(page, {});
  await begin(page, { year: 2031 }, SEED, {}, 'drawn');
  const said = await page.locator('.yearcard__said').innerText();
  await openYear(page);
  await button(page, 'Save this life on this device').click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  await page.reload();
  const go = button(page, 'Go on with your saved life');
  await expect(go).toHaveAccessibleDescription('You are in 2031, in a drawn world.');
  await go.click();
  await expect(year(page)).toHaveText('2031, A drawn world');
  expect(await page.locator('.yearcard__said').innerText()).toBe(said);
});

test('text twice as large still fits', async ({ page }, info) => {
  await without3d(page);
  await live(page, { stage: 'futures' });
  await doubleText(page);
  await expectNoHorizontalScroll(page);
  await expectNoTextCutOff(page, '.create');
  await snapshot(page, info, 'world-choice-large');
  await begin(page, { year: 2040, stage: 'end' }, SEED, {}, 'drawn');
  await expect(page.getByRole('heading', { name: 'The course this world took' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.locator('.course').scrollIntoViewIfNeeded();
  await snapshot(page, info, 'world-course-large');
});
