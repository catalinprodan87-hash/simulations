/*
 * The reader's people: a life made with a partner, a child and parents, by keyboard; a name for the child, shown beside what
 * happens to them and kept with a saved life; and the same screens on the narrowest phone with text at double size.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { START, SKIP, areaButton, live, openArea, openStep, panel, suggested, without3d } from './life-session';
import { useRealFonts } from './realFonts';

const year = (page: Page) => page.locator('.hud__year');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const list = (page: Page) => page.getByRole('region', { name: 'Your people' });
const parent = (page: Page, who: 'mother' | 'father') => page.getByRole('group', { name: `Your ${who}` });

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
  await without3d(page);
});

/** Tab until this has the focus. */
async function tabOnto(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 120; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab never reached ${target}`);
}

async function press(page: Page, target: Locator, key = 'Enter') {
  await tabOnto(page, target);
  await page.keyboard.press(key);
}

async function type(page: Page, target: Locator, text: string) {
  await tabOnto(page, target);
  await page.keyboard.type(text);
}

test('by keyboard: a partner, a child and parents; a name for the child, on the event, in the card and in a saved life', async ({ page }, info) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/you');
  const go = (name: string | RegExp) => press(page, button(page, name));
  await go('Create your character');
  await go(START);
  await go('Woman');
  await type(page, page.getByRole('spinbutton'), '36');
  await page.keyboard.press('Enter');
  await go(/^Titan/);
  await go('I rent');
  await press(page, page.getByRole('group', { name: 'What is your rent each month?' }).getByRole('button').nth(1));
  await go(SKIP);
  await go('Office');
  await go(SKIP);
  await go('€1,200 to €1,800');
  await go('€2,000 to €10,000');
  await go(START);
  await go('No');
  for (let i = 0; i < 6; i++) await go('Skip');
  await go(START);
  await go('Partner and children');
  await expect(page.getByRole('heading', { level: 1, name: 'How old is your partner?' })).toBeFocused();
  await type(page, page.getByRole('spinbutton'), '38');
  await page.keyboard.press('Enter');
  await go('€800 to €1,200');
  for (let i = 0; i < 6; i++) await go('Skip');
  await type(page, page.getByRole('spinbutton'), '5');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { level: 1, name: 'Are your parents living?' })).toBeFocused();
  await press(page, parent(page, 'mother').getByRole('button', { name: 'Living', exact: true }), 'Space');
  await type(page, page.getByLabel('Your mother’s age'), '68');
  await press(page, parent(page, 'father').getByRole('button', { name: 'Not living' }));
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await snapshot(page, info, 'people-parents');
  await go('Continue');
  await go(SKIP);
  await go('Nothing to leave out');
  await expect(page.getByRole('region', { name: 'This is you' })).toContainText('Your partner is 38.');
  await expect(page.getByRole('region', { name: 'This is you' })).toContainText('Your mother is living, aged 68. Your father is not living.');
  await go('Money');
  await go('Family');
  await go('Choose your future');
  await go(/^Fractured World/);

  await expect(year(page)).toHaveText('2026, Fractured World');
  await go('Family');
  await expect(list(page).getByRole('button')).toHaveText([/^Your partner38 · Lives with you/, /^Your child, 5Lives with you/, /^Your mother68 · Does not live with you/]);
  const child = list(page).locator('[data-person=child1]');
  await press(page, child);
  await expect(page.getByRole('heading', { name: 'Your child, 5' })).toBeFocused();
  await type(page, page.getByLabel('Name', { exact: true }), 'Ana');
  await expect(page.getByRole('heading', { name: 'Ana', exact: true })).toBeVisible();
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await expectHeadingsInOrder(page);
  await snapshot(page, info, 'people-card');
  await page.keyboard.press('Escape');
  await expect(child).toBeFocused();
  await expect(child).toContainText('AnaYour child, 5');
  // The same card opens from the map, and gives the focus back to it.
  await page.keyboard.press('Escape');
  await expect(areaButton(page, 'Family')).toBeFocused();

  // Six is the age of school: the sentence is about the child, and their name stands beside it.
  await go('Next year');
  await expect(year(page)).toHaveText(/^2027/);
  await expect(page.locator('.event', { hasText: 'age of school' }).locator('.event__who')).toHaveText('Ana');
  await expectTouchTargets(page);
  await snapshot(page, info, 'people-year');

  await go('More about 2027');
  await go('Save this life on this device');
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  await page.reload();
  await go('Go on with your saved life');
  await expect(page.locator('.event__who')).toHaveText('Ana');
  await go('Family');
  await expect(list(page).locator('[data-person=child1]')).toContainText('AnaYour child, 6');
  expect(errors).toEqual([]);
});

test('2040: the list, those who are gone, and a card in a dialog that gives the focus back; both themes', async ({ page }, info) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await live(page, { year: 2040, stage: 'end', names: { child1: 'Ana' } });
  await expect(page.locator('.end__title')).toBeVisible();
  const row = list(page).locator('[data-person=child1]');
  await expect(row).toContainText('Ana');
  await press(page, row);
  const dialog = page.getByRole('dialog', { name: 'Your people in 2040' });
  await expect(dialog.getByRole('heading', { name: 'Ana' })).toBeVisible();
  await expect(dialog.getByRole('listitem').first()).toContainText(/^20\d\d: /);
  await expectTouchTargets(page);
  await page.keyboard.press('Escape');
  await expect(row).toBeFocused();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectContrast(page);
    await list(page).scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`people-2040-${colorScheme}-${info.project.name}.png`) });
  }
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('320 px with text at double size: the questions, the list and a card', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the narrowest screen is a phone');
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./#/sim/mankind-2040/you');
  const ask = (question: string) =>
    openStep(page, question, { draft: { gender: 'woman', age: 36, work: 'office', pay: 1500, partner: true, partnerPay: 1000, children: [5], place: 'titan', home: 'rent', savings: 6000, parents: { mother: 68 } } });
  await expect(button(page, 'Create your character')).toBeVisible();
  await doubleText(page);
  for (const [question, name] of [['partnerAge', 'partner-age'], ['parents', 'parents']] as const) {
    await ask(question);
    await expect(page.locator('.create__question')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoTextCutOff(page);
    await expectTouchTargets(page);
    await snapshot(page, info, `people-320-${name}`);
  }

  // A new page: the life of the questions above is still in memory.
  await page.goto('about:blank');
  await live(page, { year: 2030, names: { partner1: 'Maximiliana-Alexandrina' } });
  await doubleText(page);
  await openArea(page, 'Family');
  await list(page).scrollIntoViewIfNeeded();
  await expectNoHorizontalScroll(page);
  await expectNoTextCutOff(page);
  await expectTouchTargets(page);
  await list(page).getByRole('button').first().click();
  await expect(page.getByLabel('Name', { exact: true })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoTextCutOff(page);
  await expectTouchTargets(page);
  await page.screenshot({ path: info.outputPath(`people-320-card-${info.project.name}.png`) });
  expect(errors).toEqual([]);
});

test('a parent who needs help: the two changes of care, with what they cost, and own words in Romanian', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  // A mother of 100 who already needs help in 2026, in this luck.
  await live(page, { year: 2026 }, 'abc', { parents: { mother: 100 }, children: [] });
  await expect(page.getByText('In this life your mother already needs help every day.').last()).toBeVisible();
  await expect(page.getByText(/Nothing has happened yet/)).toHaveCount(0);
  await openArea(page, 'Family');
  for (const name of ['Help your mother yourself', 'Pay for daily help for your mother']) {
    const card = page.locator('.change', { has: page.getByRole('heading', { name }) });
    await expect(card).toContainText(/Costs:.*(hours|a month)/);
  }
  await panel(page).getByRole('button', { name: 'Close' }).click();
  await button(page, 'More about 2026').click();
  await suggested(page);
  await button(page, /^Write my own/).click();
  await page.getByLabel('What would you change in 2026?').fill('o ajut pe mama');
  await button(page, 'Continue').click();
  await expect(page.getByText('Understood as: Help your mother yourself')).toBeVisible();
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
