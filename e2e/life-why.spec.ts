/*
 * "Why?" and "Your chances this year": from the card, from "More about" and from the areas, back to the button they were opened with, with
 * the numbers of the app itself, at both sizes, in both themes, by keyboard and with text at double size.
 */
import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, watchErrors } from './checks';
import { live, openArea, openYear, panel, without3d } from './life-session';
import { useRealFonts } from './realFonts';

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await without3d(page);
});

/** Someone who told everything, each time what makes the most steps. */
const TOLD = {
  gender: 'woman', age: 44, work: 'services', pay: 1500, partner: true, partnerPay: 1000, partnerAge: 45, children: [18, 9, 3], parents: { mother: 76, father: 82 }, home: 'rent', savings: 1000, ill: false,
  start: {
    education: 'middle', contract: 'temporary', tenure: 2, debts: 3000, smoking: 'daily', alcohol: 'heavy', sport: 'little', sleep: 'short', mood: 'low', lonely: 'no', childhood: 'hard', help: true,
    partnerEducation: 'low', partnerContract: 'permanent', partnerIll: false, together: 6, married: 'no', closeness: 'tense', school: ['well', 'middling', null],
  },
};
const DEATH = ['parentDied', 'partnerDied'];

/** A luck with which something the test needs happens, found with the engine itself so that new numbers do not break the test. */
async function lived(page: Page, wanted: 'luck' | 'death') {
  const found = await page.evaluate(async ({ who, wanted, DEATH }) => {
    const get = (path: string) => import(/* @vite-ignore */ `/simulations/src/${path}` as string);
    const [{ loadLife, loadSimulation }, { liveTo }, { lifeContext }] = await Promise.all([get('data/load.ts'), get('life/engine/index.ts'), get('life/world.ts')]);
    const [sim, { life }] = await Promise.all([loadSimulation('mankind-2040'), loadLife('mankind-2040')]);
    const ctx = lifeContext(sim, life, 'fractured');
    for (let k = 0; k < 400; k++) {
      const records = liveTo({ character: { place: 'titan', matters: ['money', 'work', 'family', 'health'], ...who }, seed: `w${k}` }, ctx, {}, 2036);
      for (const { view, events } of records) {
        const luck = events.filter((e: { why?: { steps: unknown[] } }) => (e.why?.steps.length ?? 0) > 1);
        const deaths = luck.filter((e: { kind: string }) => DEATH.includes(e.kind));
        // The card asks about everything luck decided in the year, but for a death: one thing only, or none beside the death.
        const others = events.filter((e: { kind: string; why?: unknown }) => e.why && !DEATH.includes(e.kind));
        const hit = wanted === 'death' ? (others.length === 0 ? deaths[0] : undefined) : deaths.length === 0 && luck.length === 1 && others.length === 1 ? luck[0] : undefined;
        if (hit && view.year > 2027) return { seed: `w${k}`, year: view.year as number, text: hit.text as string };
      }
    }
    throw new Error('No such life');
  }, { who: TOLD, wanted, DEATH });
  await live(page, { year: found.year }, found.seed, TOLD);
  return found;
}
const start = async (page: Page) => {
  await page.goto('./#/sim/mankind-2040/you');
  await expect(page.getByRole('button', { name: 'Create your character' })).toBeVisible();
};
const why = (page: Page) => page.getByRole('dialog', { name: 'Why?' });
const where = (page: Page) => page.getByRole('dialog', { name: 'Where does this come from?' });

test('from the card, by keyboard: how likely it was, a step and its source, and back again', async ({ page }, info) => {
  const errors = watchErrors(page);
  await start(page);
  const { year, text } = await lived(page, 'luck');
  const button = page.locator('.yearcard').getByRole('button', { name: /^Why\?/ });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(why(page)).toContainText(text);
  await expect(why(page).getByText(/^Usually about (a third of|[\d,]+ (of|in) [\d,]+) .+\.$/)).toBeVisible();
  await expect(why(page).getByText(new RegExp(`^For .+ like .+ in ${year}: (also )?about (a third|[\\d,]+ (of|in) [\\d,]+)\\.$`))).toBeVisible();
  await expect(why(page).getByText(/^Luck decided: /)).toBeAttached();
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await expectHeadingsInOrder(page);
  await expectContrast(page);
  await page.screenshot({ path: info.outputPath(`why-${info.project.name}.png`) });

  // A long list starts with the five largest steps; "Show all" opens the rest by keyboard, and the product is of all.
  const more = why(page).locator('.whysheet__more > summary');
  if (await more.count()) {
    await expect(why(page).locator('.whysheet__step:visible')).toHaveCount(5);
    await more.focus();
    await page.keyboard.press('Enter');
    await expect(why(page).getByText(/^All \d+ together: /)).toBeAttached();
    await expectTouchTargets(page);
  }

  // Every bar starts at the line in the middle, up to the right and down to the left.
  const bars = await why(page).locator('.whysheet__bar').evaluateAll((all) => all.map((e) => {
    const [box, bar] = [e.getBoundingClientRect(), e.querySelector('i')!.getBoundingClientRect()];
    const middle = box.left + box.width / 2;
    return { up: e.querySelector('i')!.dataset.way === 'up', gap: e.querySelector('i')!.dataset.way === 'up' ? bar.left - middle : middle - bar.right, inside: bar.left >= box.left - 1 && bar.right <= box.right + 1, words: e.closest('button')!.textContent! };
  }));
  expect(bars.length).toBeGreaterThan(1);
  for (const b of bars) {
    expect(Math.abs(b.gap), b.words).toBeLessThan(2);
    expect(b.inside, b.words).toBe(true);
    expect(b.words).toMatch(b.up ? /more likely/i : /less likely/i);
  }

  const step = why(page).locator('.whysheet__step').last();
  await step.focus();
  await page.keyboard.press('Enter');
  await expect(where(page)).toBeVisible();
  await expect(where(page).locator('.lifenum__row').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(where(page)).toHaveCount(0);
  await expect(step).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(why(page)).toHaveCount(0);
  await expect(button).toBeFocused();
  expect(errors).toEqual([]);
});

test('from "More about", and looking back; Escape closes only the answer', async ({ page }) => {
  await start(page);
  const { year, text } = await lived(page, 'luck');
  await page.getByRole('button', { name: 'Next year' }).click();
  await page.getByRole('button', { name: `Look at ${year}` }).click();
  await expect(page.locator('.hud__year')).toContainText(String(year));
  await openYear(page);
  const button = panel(page).locator('.event', { hasText: text }).getByRole('button', { name: /^Why\?/ });
  await button.click();
  await expect(why(page)).toContainText(`in ${year}: `);
  await page.keyboard.press('Escape');
  await expect(why(page)).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  await expect(button).toBeFocused();
  // The year ahead of an earlier year has been lived.
  await openArea(page, 'Work');
  await expect(page.locator('.chances')).toHaveCount(0);
});

test('a death: nothing on the card, and under "More about" how likely it was', async ({ page }, info) => {
  await start(page);
  const { text } = await lived(page, 'death');
  await expect(page.locator('.yearcard')).toContainText(text);
  await expect(page.locator('.yearcard').getByRole('button', { name: /^(Why|How likely)/ })).toHaveCount(0);
  await openYear(page);
  await panel(page).locator('.event', { hasText: text }).getByRole('button', { name: /^How likely was this\?/ }).click();
  const dialog = page.getByRole('dialog', { name: 'How likely was this?' });
  await expect(dialog).toContainText('When someone dies is chance. Nothing you chose in this life changed it.');
  await expect(dialog).not.toContainText(/luck/i);
  await page.screenshot({ path: info.outputPath(`why-death-${info.project.name}.png`) });
});

for (const theme of ['light', 'dark'] as const) {
  test(`${theme}: the chances of the year, folded in their areas, with the same steps`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: theme });
    await live(page, {}, 'abc', TOLD);
    for (const [area, name, chance] of [['You', 'A long-lasting illness', 'getting a long-lasting illness'], ['Family', 'Separating', 'separating'], ['Work', 'Losing your job', 'losing a job']] as const) {
      await openArea(page, area);
      const fold = page.locator('.chances');
      await expect(fold.locator('summary')).toContainText(name);
      // Closed, it says what it is about and no number.
      await expect(fold.getByText(/in the year ahead: /).first()).toBeHidden();
      expect(await fold.locator('summary').textContent()).not.toMatch(/\d/);
      await fold.locator('summary').click();
      await expect(fold.getByText(/like you in the year ahead: about (a third|[\d,]+ (of|in) [\d,]+)\.$/).first()).toBeVisible();
      await expectTouchTargets(page);
      const button = fold.getByRole('button', { name: `Why? ${name}` });
      await button.click();
      await expect(why(page).getByRole('heading', { name: `The chance of ${chance}` })).toBeVisible();
      await expectContrast(page);
      await page.screenshot({ path: info.outputPath(`chances-${area}-${theme}-${info.project.name}.png`) });
      await page.keyboard.press('Escape');
      await expect(button).toBeFocused();
    }
  });
}

test('text at double size: nothing is cut off, and on a phone the bars stand under their words', async ({ page }, info) => {
  await live(page, {}, 'abc', TOLD);
  await doubleText(page);
  await openArea(page, 'You');
  await page.locator('.chances summary').click();
  await expectNoTextCutOff(page, '.chances');
  await page.getByRole('button', { name: 'Why? A long-lasting illness' }).click();
  await expectNoTextCutOff(page, '.sheet');
  const [words, bar] = await page.locator('.whysheet__step').first().evaluate((e) => ['.whysheet__words', '.whysheet__bar'].map((c) => e.querySelector(c)!.getBoundingClientRect().toJSON()));
  if (info.project.name === 'phone') expect(bar.top).toBeGreaterThanOrEqual(words.bottom);
  expect(bar.width).toBeGreaterThan(100);
  await expectNoHorizontalScroll(page);
  expect(await page.locator('.sheet').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: info.outputPath(`why-large-${info.project.name}.png`) });
});

test('the first card fits on a phone without scrolling', async ({ page }) => {
  // Without news and with it: a father of 82 who needs help from the start.
  for (const who of [{ ...TOLD, parents: undefined }, TOLD]) {
    await live(page, {}, 'abc', who);
    await expect(page.locator('.yearcard__said')).toContainText('Each year, change something or press Play.');
    expect(await page.locator('.yearcard__said').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
    await page.goto('about:blank');
  }
});
