import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectNothingCovered, expectTouchTargets, watchErrors } from './checks';
import { live, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/* The six neighbourhoods on the real numbers: the question, moving, and the name of the one lived in on every page. */

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const where = (page: Page) => page.locator('.hud__where');
const suggested = (page: Page) => expect(page.locator('.changes__place')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
const QUESTION = 7;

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
  ['1280 px', { width: 1280, height: 800 }, false],
] as const) {
  test(`${name}: the question and the moves fit, in light and dark`, async ({ page }) => {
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

test('a move: the name follows it in every year, back in the past and at the end', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await live(page, { year: 2027 }, 'abc', { savings: 60_000, place: 'berceni' });
  await expect(where(page)).toContainText('in Berceni');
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
  await expect(page.locator('.events__did')).toContainText('Obor');
  await button(page, 'Look at 2027').click();
  await expect(where(page)).toContainText('in Berceni');
  await button(page, 'Back to 2028').click();
  await expect(where(page)).toContainText('in Obor');
  await page.evaluate(async () => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    s.updateSession('mankind-2040', { year: 2040, stage: 'end' });
  });
  await expect(page.locator('.end__title')).toContainText('Obor');
  await expect(page.getByText('Without your changes you would live in Berceni.')).toBeVisible();
  await expect(page.getByRole('row', { name: /^Where you live/ })).toContainText('Obor');
  // Nobody in this life ever lived there.
  await expect(page.locator('.end')).not.toContainText('Titan');
  await expectNoHorizontalScroll(page);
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
