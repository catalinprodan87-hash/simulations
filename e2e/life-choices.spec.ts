// More than one change in a year, in a real browser: choosing, the list beside "Next year", the set tried together, and 100 lives each way.
import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, tabTo, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { areaButton, areaChanges, closePanel, freeMap, live, openArea, openYear, panel, suggested, without3d, type AreaName } from './life-session';
import { useRealFonts } from './realFonts';

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
  await without3d(page);
});

/** Alone, with the money and the hours for more than one change. */
const WHO = { savings: 30_000, partner: false, partnerPay: 0, children: [], parents: {} };
const list = (page: Page) => page.getByRole('button', { name: /^\d changes? in \d{4}/ });
const card = (page: Page, id: string) => panel(page).locator(`[data-change="${id}"]`);
const chosen = (page: Page) =>
  page.evaluate(async () => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    return s.getSession('mankind-2040').choices;
  });

/** Opens a card of an area and chooses it. */
async function choose(page: Page, area: AreaName, id: string) {
  await openArea(page, area);
  await card(page, id).locator('.change__open').click();
  await card(page, id).getByRole('button', { name: /^Choose ?: / }).click();
  await expect(card(page, id)).toHaveAttribute('data-chosen', 'true');
}

async function fits(page: Page, root: string) {
  await expectNoHorizontalScroll(page);
  await expectNoTextCutOff(page, root);
  await expectTouchTargets(page);
}

/** The open panel or sheet, from its top to its end, one file. */
async function look(page: Page, what: string, path: string) {
  await page.locator(what).last().screenshot({ path });
}

test('two changes are chosen, listed, tried together, and both are made', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await live(page, { year: 2027 }, 'abc', WHO);
  const open = await freeMap(page);
  const heightOf = () => page.locator('.areabar').evaluate((e) => e.getBoundingClientRect().height);
  const height = await heightOf();
  const nextAt = async () => (await page.getByRole('button', { name: 'Next year' }).boundingBox())!;
  const before = await nextAt();

  await choose(page, 'You', 'hobby');
  await expect(list(page)).toHaveAccessibleName('1 change in 2027');
  await choose(page, 'Work', 'course');
  await expect(card(page, 'course')).toContainText('Counted beside “Take a hobby course”.');
  await expect(list(page)).toHaveAccessibleName('2 changes in 2027');
  await snapshot(page, info, 'chosen-card');
  await closePanel(page);
  // The line beside "Next year" takes nothing from the map, and "Next year" still lies under the same finger.
  expect(await heightOf()).toBe(height);
  expect(await freeMap(page)).toBeCloseTo(open, 2);
  const after = await nextAt();
  expect(after.x + after.width / 2).toBeGreaterThan(before.x);
  expect(after.x + after.width / 2).toBeLessThan(before.x + before.width);
  await snapshot(page, info, 'chosen-bar');

  await list(page).click();
  await expect(panel(page).getByRole('heading', { level: 2, name: 'Your changes in 2027' })).toBeFocused();
  const items = panel(page).getByRole('list', { name: 'In this order' }).getByRole('listitem');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText('Take a hobby course');
  await expect(items.nth(1)).toContainText('Take an evening course');
  await expect(panel(page)).toContainText(/Left for more changes this year: about €[\d,]+ and \d+ free hours a week\./);
  await expect(panel(page).getByRole('heading', { name: '100 lives like yours with these 2 changes together' })).toBeAttached();
  await expect(panel(page).locator('.chosen__together .tally').first()).toBeVisible({ timeout: 60_000 });
  await expectHeadingsInOrder(page, '.lsheet');
  await fits(page, '.lsheet');
  await snapshot(page, info, 'chosen-list');
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectContrast(page);
    if (colorScheme === 'dark') await snapshot(page, info, 'chosen-list-dark');
  }
  await panel(page).getByRole('heading', { name: 'For each thing that matters to you' }).scrollIntoViewIfNeeded();
  await snapshot(page, info, 'chosen-list-end');

  await page.getByRole('button', { name: 'Next year' }).click();
  await expect(page.locator('.events__did')).toContainText(/^Your changes in 2027: Take a hobby course\. .+ Take an evening course in digital skills\. .+/);
  await expect(list(page)).toHaveCount(0);
  await snapshot(page, info, 'chosen-told');
  expect(errors).toEqual([]);
});

test('taking one back says that a later one is not possible any more', async ({ page }, info) => {
  const errors = watchErrors(page);
  await live(page, { year: 2027, choices: { 2027: ['sell', 'abroad'] } }, 'abc', { home: 'own', savings: 0, pay: 600, partner: false, children: [], parents: {} });
  await list(page).click();
  await expect(panel(page)).not.toContainText('Not possible');
  await panel(page).getByRole('button', { name: /^Take back ?: Sell your flat and rent$/ }).click();
  await expect(panel(page)).toContainText(/Not possible as things stand: .+ Next year it would change nothing\./);
  await expect(panel(page).getByRole('status').first()).toContainText('Move to western Europe is not possible any more');
  await expect(list(page)).toHaveAccessibleName('1 change in 2027, 1 not possible');
  await expect(panel(page).getByRole('heading', { level: 2 })).toBeFocused();
  await fits(page, '.lsheet');
  await expectContrast(page);
  await snapshot(page, info, 'not-any-more');
  // The same on its card.
  await openArea(page, 'Home');
  await card(page, 'abroad').scrollIntoViewIfNeeded();
  await snapshot(page, info, 'not-any-more-card');
  expect(errors).toEqual([]);
});

test('one move instead of another is one tap', async ({ page }, info) => {
  await live(page, { year: 2027, choices: { 2027: 'move-obor' } }, 'abc', WHO);
  await openArea(page, 'Home');
  const instead = areaChanges(page).getByRole('button', { name: /^Choose this instead of “Move to Obor”.*Move to Rahova$/ });
  await instead.scrollIntoViewIfNeeded();
  await snapshot(page, info, 'instead');
  await expectTouchTargets(page);
  await instead.click();
  expect(await chosen(page)).toEqual({ 2027: 'move-rahova' });
  await expect(card(page, 'move-rahova').locator('.change__open')).toBeFocused();
});

test('a suggestion is chosen with one tap and stays in its place', async ({ page }, info) => {
  test.setTimeout(120_000);
  await live(page, { year: 2027 }, 'abc', WHO);
  await openYear(page);
  await suggested(page);
  const first = panel(page).locator('.changes__place .change').first();
  const id = await first.getAttribute('data-change');
  await first.getByRole('button', { name: /^Choose ?: / }).click();
  expect(await chosen(page)).toEqual({ 2027: id });
  await expect(first.getByRole('button', { name: /^Chosen ?: / })).toBeFocused();
  await suggested(page);
  await expect(panel(page).locator('.changes__place .change').first()).toHaveAttribute('data-change', id!);
  await expect(first.getByRole('button', { name: /^Chosen ?: / })).toBeFocused();
  await first.scrollIntoViewIfNeeded();
  await snapshot(page, info, 'suggestion-chosen');
});

test('100 lives each way: both sides alike, and the life as it was', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await live(page, { year: 2027, names: { child1: 'Ana' } }, 'abc', { savings: 30_000, parents: { mother: 66 } });
  await openArea(page, 'Home');
  await card(page, 'abroad').locator('.change__open').click();
  await expect(card(page, 'abroad').locator('.tally').first()).toBeVisible({ timeout: 60_000 });
  const opener = card(page, 'abroad').getByRole('button', { name: /each way/ });
  await opener.scrollIntoViewIfNeeded();
  await snapshot(page, info, 'each-opener');
  await opener.click();
  const sheet = page.getByRole('dialog', { name: '100 lives each way' });
  await expect(sheet.getByRole('status')).toContainText(/reach 2040 both ways/, { timeout: 60_000 });
  await expect(sheet.getByRole('heading', { name: 'Ana' })).toBeVisible();
  for (const row of await sheet.locator('.each__row:has(.each__bar)').all()) {
    const counts = await row.locator('dd:not(.each__bar)').allTextContents();
    expect(counts).toHaveLength(2);
    const of = counts.map((c) => /^(?:\d+|none) of (\d+) lives$/.exec(c)![1]);
    expect(of[0]).toBe(of[1]);
    const looks = await row.locator('.each__bar').evaluateAll((bars) => bars.map((b) => [getComputedStyle(b.firstElementChild!).backgroundColor, b.getBoundingClientRect().height, Math.round(b.getBoundingClientRect().width)].join()));
    expect(looks[0]).toBe(looks[1]);
  }
  await expectHeadingsInOrder(page, '.sheet');
  await fits(page, '.sheet');
  await snapshot(page, info, 'each');
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectContrast(page);
    if (colorScheme === 'dark') await snapshot(page, info, 'each-dark');
  }
  await sheet.getByText('This is a count').scrollIntoViewIfNeeded();
  await snapshot(page, info, 'each-end');
  const where = sheet.getByRole('button', { name: /^Where does this come from\?/ }).first();
  await where.click();
  await expect(page.getByRole('dialog', { name: 'Where does this come from?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(where).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  expect(await chosen(page)).toEqual({});
  expect(errors).toEqual([]);
});

test('by keyboard only, and with text twice the size', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await live(page, { year: 2027, choices: { 2027: ['hobby', 'course', 'check'] } }, 'abc', WHO);
  await tabTo(page, /^3 changes in 2027$/);
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('heading', { level: 2 })).toBeFocused();
  await tabTo(page, /^Take back ?: Take an evening course/);
  await page.keyboard.press('Enter');
  expect(await chosen(page)).toEqual({ 2027: ['hobby', 'check'] });
  await expect(panel(page).getByRole('heading', { level: 2 })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeFocused();

  await doubleText(page);
  const inside = () => list(page).evaluate((b) => b.scrollWidth <= b.clientWidth);
  await fits(page, '.areabar');
  expect(await inside(), 'the words on the button stay inside it').toBe(true);
  await snapshot(page, info, 'large-bar');
  await list(page).click();
  await fits(page, '.lsheet');
  await snapshot(page, info, 'large-list');
  await openArea(page, 'Home');
  await card(page, 'abroad').locator('.change__open').click();
  await card(page, 'abroad').getByRole('button', { name: /each way/ }).click();
  const sheet = page.getByRole('dialog', { name: '100 lives each way' });
  await expect(sheet.getByRole('status')).toContainText(/reach 2040 both ways/, { timeout: 60_000 });
  await fits(page, '.sheet');
  await look(page, '.sheet', info.outputPath('large-each.png'));
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 320, height: 640 });
  await fits(page, '.areabar');
  expect(await inside(), 'the words on the button stay inside it').toBe(true);
  await snapshot(page, info, 'large-narrow');
  expect(errors).toEqual([]);
});

test('a plan for saving says what it gives up', async ({ page }, info) => {
  await live(page, { year: 2027 }, 'abc', WHO);
  await openArea(page, 'Money');
  const plans = panel(page).getByRole('region', { name: 'What you do with it' });
  await plans.scrollIntoViewIfNeeded();
  await expect(plans).toContainText(/more a month for extras, /);
  await fits(page, '.lsheet');
  await expectContrast(page);
  await plans.screenshot({ path: info.outputPath('plans.png') });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expectContrast(page);
});
