import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectNothingCovered, expectTouchTargets, watchErrors } from './checks';
import { live, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/* The six neighbourhoods on the real numbers: the question, moving, and the name of the one lived in on every page. */

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const where = (page: Page) => page.locator('.hud__where');
const suggested = (page: Page) => expect(page.locator('.changes__place')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
const QUESTION = 8;

const ask = (page: Page, patch: object = {}) =>
  page.evaluate(async ({ question, patch }) => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    s.updateSession('mankind-2040', { stage: 'questions', question, ...patch });
  }, { question: QUESTION, patch });

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await without3d(page);
});

test('the question: six choices with their numbers, where they come from, and the rent of that place', async ({ page }) => {
  const errors = watchErrors(page);
  await live(page);
  await ask(page, { draft: { gender: 'woman', age: 36, work: 'office', pay: 1500, partner: false, children: [] } });
  const choices = page.getByRole('group', { name: 'Which neighbourhood do you live in?' }).getByRole('button');
  await expect(choices).toHaveCount(6);
  await expect(choices.filter({ hasText: 'Rahova' })).toContainText('trams, no metro');
  await expectTouchTargets(page);
  await expectHeadingsInOrder(page);
  await button(page, /^Where does this come from\?/).click();
  const dialog = page.getByRole('dialog', { name: 'Where does this come from?' });
  await expect(dialog).toContainText('Obor');
  await expect(dialog).not.toContainText(/NaN|undefined|No data/);
  await expectNoTextCutOff(page, '[role=dialog]');
  await page.keyboard.press('Escape');
  await expect(button(page, /^Where does this come from\?/)).toBeFocused();

  await button(page, /^Rahova/).press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'What is your home?' })).toBeFocused();
  await button(page, 'I rent').click();
  await expect(button(page, '€350 to €500')).toBeVisible();
  await expect(button(page, '€400 to €550')).toHaveCount(0);
  expect(errors).toEqual([]);
});

for (const [name, size, big] of [
  ['320 px', { width: 320, height: 568 }, false],
  ['320 px with 200% text', { width: 320, height: 568 }, true],
  ['a phone on its side', { width: 667, height: 375 }, false],
  ['1280 px', { width: 1280, height: 800 }, false],
] as const) {
  test(`${name}: the question and the moves fit, in light and dark`, async ({ page }, info) => {
    test.skip(size.width === 667 && info.project.name === 'desktop', 'phone sizes');
    test.setTimeout(60_000);
    await page.setViewportSize(size);
    await live(page, { year: 2028 }, 'abc', { savings: 40_000 });
    if (big) await doubleText(page);
    await suggested(page);
    await button(page, /^All other changes/).click();
    const group = page.getByRole('region', { name: 'Move to another neighbourhood' });
    await group.scrollIntoViewIfNeeded();
    await expectNoTextCutOff(page, '.changes__moves');
    await expectNoTextCutOff(page, '.hud__row');
    await expectNothingCovered(page);
    await expectTouchTargets(page);
    await expectHeadingsInOrder(page);
    await ask(page);
    await expect(page.locator('.place')).toHaveCount(6);
    await expectNoTextCutOff(page, '.create');
    await expectNoHorizontalScroll(page);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await expectContrast(page);
    }
  });
}

/** What the home on the map opens: the neighbourhood it names, and what housing takes from a month. */
async function homeNow(page: Page) {
  await page.locator('.maplabel[data-kind=home] button').press('Enter');
  const card = page.locator('.mapcard');
  const name = (await card.getByRole('heading', { name: /^Your home in/ }).textContent())!.replace('Your home in ', '');
  const housing = Number((await card.getByRole('row', { name: /^Housing/ }).getByRole('cell').textContent())!.replace(/\D/g, ''));
  await button(page, /^Back to \d{4}$/).last().click();
  await expect(card).toHaveCount(0);
  return { name, housing };
}

test('a move: name, map and money change together, and hold when looking back, leaving, at the end and when it is lived again', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const map = (name: string) => page.getByRole('group', { name: `Map of ${name}`, exact: true });
  await page.goto('./#/sim/mankind-2040');
  await live(page, { year: 2027 }, 'abc', { savings: 60_000, place: 'berceni', partner: false, partnerPay: 0, children: [] });
  await expect(where(page)).toContainText('in Berceni');
  await expect(map('Berceni')).toBeVisible();
  const before = await homeNow(page);
  expect(before.name).toBe('Berceni');
  await suggested(page);
  // Among the suggestions or among all other changes, whichever these lives give.
  const move = page.getByRole('heading', { name: /^Move to Obor/ });
  if (!(await move.isVisible())) await button(page, /^All other changes/).click();
  await expect(page.getByText('Not counted: reputation, schools, noise, safety, or leaving friends nearby.').first()).toBeVisible();
  const card = page.locator('.change').filter({ has: page.getByRole('heading', { name: /^Move to Obor/ }) });
  await expect(card).toContainText(/Trip to work: \d+ minutes shorter each way, on average/);
  const open = card.locator('.change__open');
  if (await open.count()) await open.click();
  await card.getByRole('button', { name: /^Choose/ }).click();
  await button(page, 'Next year').click();
  await expect(where(page)).toContainText('in Obor');
  await expect(map('Obor')).toBeVisible();
  await expect(page.locator('.events__did')).toContainText('Obor');
  const after = await homeNow(page);
  expect(after.name).toBe('Obor');
  // Someone alone who gave no rent pays the usual one of the neighbourhood, which the map of the city names.
  await button(page, 'See the map of Bucharest').click();
  const city = page.getByRole('dialog', { name: 'Bucharest in 2028' });
  await city.getByRole('button', { name: /^Obor/ }).click();
  const usual = Number((await city.locator('dd').first().textContent())!.match(/€([\d,]+)/)![1].replace(',', ''));
  expect(Math.abs(after.housing - usual)).toBeLessThanOrEqual(5);
  expect(after.housing).not.toBe(before.housing);
  await page.keyboard.press('Escape');

  await button(page, 'Look at 2027').click();
  await expect(where(page)).toContainText('in Berceni');
  await expect(map('Berceni')).toBeVisible();
  expect(await homeNow(page)).toEqual(before);
  await button(page, 'Back to 2028').click();
  await expect(where(page)).toContainText('in Obor');

  // The browser's Back button leaves the game, and the way back finds the same home.
  await page.goBack();
  await page.getByRole('link', { name: /Back to my life/ }).click();
  await expect(where(page)).toContainText('in Obor');
  await expect(map('Obor')).toBeVisible();
  expect(await homeNow(page)).toEqual(after);

  const jump = (patch: object) => page.evaluate(async (patch) => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    s.updateSession('mankind-2040', patch);
  }, patch);
  await jump({ year: 2040, stage: 'end' });
  await expect(page.locator('.end__title')).toContainText('Obor');
  await expect(page.getByText('Without your changes you would live in Berceni.')).toBeVisible();
  await expect(page.getByRole('row', { name: /^Where you live/ })).toContainText('Obor');
  // Nobody in this life ever lived there.
  await expect(page.locator('.end')).not.toContainText('Titan');
  await expectNoHorizontalScroll(page);

  // The year of the move once more, without it.
  await button(page, 'Look at 2027').click();
  await button(page, 'Start again from 2027').click();
  const dialog = page.getByRole('dialog', { name: 'Start again from 2027?' });
  await expect(dialog.getByRole('listitem')).toHaveText(['2027: Move to Obor']);
  await dialog.getByRole('button', { name: 'Start again from 2027' }).click();
  expect(await homeNow(page)).toEqual(before);
  await button(page, 'Next year').click();
  await expect(page.locator('.hud__year')).toHaveText(/^2028/);
  await expect(where(page)).toContainText('in Berceni');
  await expect(map('Berceni')).toBeVisible();
  const stayed = await homeNow(page);
  expect(stayed.name).toBe('Berceni');
  expect(stayed.housing).not.toBe(after.housing);

  // Nothing is kept on the device: a reload starts afresh, with no home left over.
  await page.reload();
  await expect(button(page, 'Create your character')).toBeVisible();
  await expect(page.locator('.lifemap')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('an owner reads what a move does to savings and home together, and what the price in Aviației stands for', async ({ page }) => {
  await live(page, { year: 2027 }, 'abc', { savings: 80_000, home: 'own', place: 'aviatiei' });
  await suggested(page);
  const card = page.locator('.change').filter({ has: page.getByRole('heading', { name: /^Move to Titan/ }) });
  if (!(await card.isVisible())) await button(page, /^All other changes/).click();
  const open = card.locator('.change__open');
  if (await open.count()) await open.click();
  await expect(card).toContainText('This result leaves out what you own: on average', { timeout: 30_000 });
  await expect(card).toContainText('part of the difference is the building');
  await expectTouchTargets(page);
  await expectNoTextCutOff(page, '.changes');
  await expectNoHorizontalScroll(page);
});

test('Rahova: no metro station is spoken of, in any year', async ({ page }) => {
  // The news of the city is about all of it, and may name metro stations.
  const own = () => page.locator('main').evaluate((main) => {
    const copy = main.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.news').forEach((n) => n.remove());
    return copy.textContent ?? '';
  });
  test.setTimeout(60_000);
  await live(page, { year: 2026 }, 'abc', { place: 'rahova' });
  for (let y = 2026; y < 2040; y++) {
    await expect(page.locator('.hud__year')).toHaveText(new RegExp(`^${y}`));
    expect(await own()).not.toMatch(/metro station|Titan/);
    await button(page, 'Next year').click();
  }
  await expect(page.locator('.end__title')).toContainText(/Rahova|western Europe/);
  expect(await own()).not.toMatch(/metro station|Titan/);
});
