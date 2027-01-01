/*
 * The Money panel: the month, the last year, the years and the children inside the game; and, with all that its caller can give it, the
 * plan for saving. Read at both sizes, in both themes, with text at double size and by keyboard.
 */
import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, watchErrors } from './checks';
import { live, without3d } from './life-session';
import { useRealFonts } from './realFonts';

// The numbers of the app itself: this is about how real amounts fit.
test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await without3d(page);
});

/** A loan, two children at home, one who studies elsewhere for some years, and parents of an age at which many need help. */
const FULL = { age: 45, pay: 2300, partner: true, partnerPay: 1500, children: [18, 9, 3], home: 'loan', savings: 20_000, parents: { mother: 84, father: 88 } };
const month = (page: Page, year: number) => page.getByRole('table', { name: `Money in a month of ${year}` });
const openMoney = (page: Page) => page.getByRole('navigation', { name: 'Your life' }).getByRole('button', { name: /^Money/ }).click();

/** The parts that look back are folded at first. */
async function unfold(page: Page) {
  for (const part of await page.locator('.money__fold:not([open]) > summary').all()) await expect(part).toBeVisible();
  while (await page.locator('.money__fold:not([open])').count()) await page.locator('.money__fold:not([open]) > summary').first().click();
}

/** The panel with everything its caller can give it, in place of the page. */
async function whole(page: Page) {
  await page.evaluate(async () => (await import(/* @vite-ignore */ '/simulations/tests/ui/life/moneyHarness.tsx' as string)).mount());
  await expect(page.getByRole('heading', { level: 2, name: 'Money' })).toBeVisible();
  await unfold(page);
}

/** The panel as long as it is, so that one picture holds all of it. */
async function picture(page: Page, path: string) {
  const size = page.viewportSize()!;
  const tall = await page.locator('.lsheet__body').evaluate((e) => e.scrollHeight);
  await page.setViewportSize({ width: size.width, height: Math.min(6000, tall + 40) });
  await page.locator('.lsheet').screenshot({ path });
  await page.setViewportSize(size);
}

test('in the game: a full house, a month whose bars start at one edge, and its sources', async ({ page }, info) => {
  const errors = watchErrors(page);
  await live(page, { year: 2032, names: { child1: 'Ana' } }, 'abc', FULL);
  await openMoney(page);
  await expect(month(page, 2032)).toBeVisible();
  for (const name of ['Food', 'Electricity', 'Heating', 'Loan payment and upkeep']) await expect(month(page, 2032).getByRole('rowheader', { name, exact: true })).toBeVisible();
  const bars = await month(page, 2032).locator('.money__bar').evaluateAll((all) => all.map((e) => {
    const b = e.getBoundingClientRect();
    return { left: Math.round(b.left), wide: b.width, cost: Number(e.closest('tr')!.querySelector('td')!.textContent!.replace(/[−€,]/g, '')) };
  }));
  expect(new Set(bars.map((b) => b.left)).size).toBe(1);
  const most = bars.reduce((a, b) => (b.cost > a.cost ? b : a));
  for (const b of bars) expect(Math.abs(b.wide - Math.max(2, (most.wide * b.cost) / most.cost))).toBeLessThan(1);
  await expect(page.locator('.money__chart')).toBeHidden();
  await unfold(page);
  await expect(page.locator('.money__chart')).toBeVisible();
  await page.getByRole('region', { name: 'What your children cost' }).getByText(/^Ana/).click();
  await expect(page.getByRole('table', { name: 'Ana' })).toBeVisible();
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await expectNoTextCutOff(page, '.money');
  await expectHeadingsInOrder(page);
  await page.getByRole('button', { name: /Where does this come from\? ?Money in a month/ }).click();
  const where = page.getByRole('dialog', { name: 'Where does this come from?' });
  await expect(where).toContainText('Food, as a share of the basic living costs of adults');
  await expect(where).toContainText('Heating, as a share of the energy bill');
  await page.screenshot({ path: info.outputPath(`money-where-${info.project.name}.png`) });
  expect(errors).toEqual([]);
});

test('the card of a child says what they cost', async ({ page }, info) => {
  await live(page, { year: 2032 }, 'abc', FULL);
  await page.getByRole('navigation', { name: 'Your life' }).getByRole('button', { name: /^Family/ }).click();
  await page.locator('[data-person=child3]').click();
  await expect(page.getByText(/^Costs you about €[\d,]+ a month now\. About €[\d,]+ in total for 2026 to 2032\.$/)).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.screenshot({ path: info.outputPath(`money-child-${info.project.name}.png`) });
});

test('2040: the whole panel in the dialog of the home', async ({ page }, info) => {
  const errors = watchErrors(page);
  await live(page, { year: 2040, stage: 'end' }, 'abc', FULL);
  await page.getByRole('list', { name: 'On the map' }).getByRole('button', { name: /home/i }).first().click();
  const dialog = page.getByRole('dialog', { name: 'On the map in 2040' });
  await expect(dialog.getByRole('table', { name: 'Money in a month of 2040' })).toBeVisible();
  await expectHeadingsInOrder(page, '[role=dialog]');
  await expectNoHorizontalScroll(page);
  await dialog.getByRole('heading', { name: 'Year by year' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath(`money-2040-${info.project.name}.png`) });
  expect(errors).toEqual([]);
});

const LIVES = {
  full: { who: FULL, session: { year: 2032, names: { child1: 'Ana' } } },
  alone: { who: { partner: false, partnerPay: 0, children: [], parents: undefined }, session: { year: 2031 } },
  five: { who: { ...FULL, children: [16, 12, 7, 3, 0], home: 'rent' }, session: { year: 2029 } },
  parents: { who: { age: 22, pay: 800, partner: false, partnerPay: 0, children: [], home: 'parents', savings: 500 }, session: { year: 2028 } },
  short: { who: { pay: 500, partner: false, partnerPay: 0, children: [6], savings: 0 }, session: { year: 2029 } },
  start: { who: { partner: false, partnerPay: 0, children: [] }, session: { year: 2026 } },
  abroad: { who: { savings: 30_000 }, session: { year: 2030, choices: { 2026: 'abroad', 2027: 'abroad', 2028: 'abroad' } } },
} as const;

for (const [name, { who, session }] of Object.entries(LIVES)) {
  test(`the whole panel, both themes: ${name}`, async ({ page }, info) => {
    const errors = watchErrors(page);
    await live(page, session, 'abc', who);
    await whole(page);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await expectContrast(page);
      await picture(page, info.outputPath(`money-${name}-${colorScheme}-${info.project.name}.png`));
    }
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
    await expectNoTextCutOff(page, '.money');
    expect(errors).toEqual([]);
  });
}

test('by keyboard: the plan changes with the arrows, holds from this year on, and shows in the year after', async ({ page }) => {
  await live(page, { year: 2028 }, 'abc', LIVES.alone.who);
  await whole(page);
  const usual = page.getByRole('radio', { name: /^As usual/ });
  await usual.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /^Nothing/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const half = page.getByRole('radio', { name: /^Half about €[\d,]+ a month, most people between €[\d,]+ and €[\d,]+ (Gives up €[\d,]+ a month of extras; €[\d,]+ is left for them|€[\d,]+ more a month for extras, €[\d,]+ in all|€[\d,]+ a month is left for extras)\.$/ });
  await expect(half).toBeFocused();
  await expect(half).toBeChecked();
  await expect(page.getByText(/^Of this, .* Your plan is to save half, and people keep only part of a plan\./)).toBeVisible();
  const go = (patch: object) => page.evaluate(async (patch) => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    s.updateSession('mankind-2040', patch);
  }, patch);
  await go({ year: 2029 });
  await expect(page.getByRole('radio', { name: /^Half/ })).toBeChecked();
  await go({ looking: 2028 });
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.getByText('In 2028 your plan was to save half of it. A year already lived can’t be changed.')).toBeVisible();
});

test('text at double size, down to 320 px: nothing is cut off, and the wide table scrolls by itself', async ({ page }, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 320, height: 640 });
  await live(page, LIVES.full.session, 'abc', FULL);
  await whole(page);
  await doubleText(page);
  await page.getByText('The numbers by year').click();
  await expectNoHorizontalScroll(page);
  // Text in the table of the years can be scrolled to; everything else has to fit.
  await page.locator('.money__scroll').evaluate((e) => e.setAttribute('inert', ''));
  await expectNoTextCutOff(page, '.money');
  await picture(page, info.outputPath(`money-large-${info.project.name}.png`));
  await page.locator('.money__scroll').evaluate((e) => e.removeAttribute('inert'));
  const table = page.getByRole('region', { name: 'Money by year' });
  await table.focus();
  await expect(table).toBeFocused();
});
