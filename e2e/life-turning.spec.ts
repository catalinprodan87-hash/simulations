// The turning point in a real browser, with the numbers of the app itself: the way to it, its card, the way on, and what is told later.
import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNothingCovered, expectNoTextCutOff, expectTouchTargets, snapshot, tabTo, watchErrors } from './checks';
import { begin, closePanel, freeMap, openArea, openYear, panel, without3d } from './life-session';
import { useRealFonts } from './realFonts';

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await without3d(page);
});

/** Somebody with a partner and two children at school. */
const WHO = { age: 42, partner: true, partnerAge: 43, partnerPay: 1000, pay: 1500, children: [10, 13], savings: 9000 };
type Wanted = { moments?: string[]; told?: string; not?: string; from?: number };
type Found = { seed: string; year: number; keys: string[] };

/** The first life with such a year, looked for with the app's own model. */
async function find(page: Page, wanted: Wanted, who: object = WHO): Promise<Found> {
  return page.evaluate(
    async ({ wanted, who }) => {
      const at = (path: string) => import(/* @vite-ignore */ `/simulations/src/${path}` as string);
      const [{ loadLife, loadSimulation }, { lifeContext }, { liveTo }] = await Promise.all([at('data/load.ts'), at('life/world.ts'), at('life/engine/index.ts')]);
      const [sim, bundle] = await Promise.all([loadSimulation('mankind-2040'), loadLife('mankind-2040')]);
      const ctx = lifeContext(sim, bundle.life, 'fractured');
      const character = { gender: 'woman', work: 'office', parents: { mother: 'unknown', father: 'unknown' }, place: 'titan', home: 'rent', matters: ['money', 'work', 'family', 'health'], ...who };
      for (let k = 0; k < 6000; k++) {
        const seed = `turn${k}`;
        for (const r of liveTo({ character, seed }, ctx, {}, 2040)) {
          const asks = r.asks ?? [];
          if (r.view.year < (wanted.from ?? 2027) || r.view.year > 2038) continue;
          if (wanted.moments && (asks.length !== wanted.moments.length || !wanted.moments.every((m: string) => m === '*' || asks.some((a: { moment: string }) => a.moment === m)))) continue;
          if (wanted.told && !r.events.some((e: { moment?: string }) => e.moment === wanted.told)) continue;
          if (wanted.not && !asks.some((a: { not?: Record<string, string> }) => a.not?.[wanted.not!])) continue;
          return { seed, year: r.view.year, keys: asks.map((a: { key: string }) => a.key) };
        }
      }
      throw new Error(`no such life: ${JSON.stringify(wanted)}`);
    },
    { wanted, who },
  );
}
const open = (page: Page) => page.goto('./#/sim/mankind-2040/you').then(() => expect(page.getByRole('button', { name: 'Create your character' })).toBeVisible());
const way = (page: Page, key: string) => page.locator(`.yearcard [data-ask="${key}"]`);
const answer = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true });
const answers = (page: Page) =>
  page.evaluate(async () => {
    const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
    return s.getSession('mankind-2040').life.answers;
  });

async function fits(page: Page, root: string) {
  // Until the map is there, its "Loading" lies over the labels.
  await expect(page.locator('.game__loading')).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  await expectNoTextCutOff(page, root);
  await expectTouchTargets(page);
  await expectNothingCovered(page);
}

test('a turning point is opened from the year, read, answered, changed, and told the year after', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await open(page);
  const { seed, year, keys: [key] } = await find(page, { moments: ['marksFall'] });
  await begin(page, { year }, seed, WHO);
  await expect(way(page, key)).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#still-open')).toHaveText(/^You have not decided about the marks of your child of \d+\.$/);
  expect(await freeMap(page)).toBeGreaterThan(0.3);
  await fits(page, '.game');
  await snapshot(page, info, 'turn-way');

  await way(page, key).click();
  await expect(panel(page).getByRole('heading', { level: 2 })).toBeFocused();
  await expect(panel(page).locator('[aria-pressed="true"]')).toHaveCount(0);
  await expectHeadingsInOrder(page, '.lsheet');
  await fits(page, '.lsheet');
  await snapshot(page, info, 'turn-card');
  await answer(page, 'Pay for private lessons').click();
  await expect(answer(page, 'Pay for private lessons')).toHaveAttribute('aria-pressed', 'true');
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectContrast(page);
    if (colorScheme === 'dark') await snapshot(page, info, 'turn-card-dark');
  }
  await answer(page, 'Talk to the teachers').click();
  expect(await answers(page)).toEqual({ [year]: { [key]: 'talkSchool' } });
  await panel(page).getByRole('button', { name: 'Where does this come from? Talk to the teachers' }).click();
  await expect(page.getByRole('dialog')).toContainText('Talk to the teachers');
  await snapshot(page, info, 'turn-where');
  await page.keyboard.press('Escape');
  await closePanel(page);
  await expect(way(page, key)).toBeFocused();
  await expect(page.locator('#still-open')).toHaveCount(0);
  await snapshot(page, info, 'turn-decided');

  // The saved answer is there after a reload, and the next year tells it.
  await openYear(page);
  await page.getByRole('button', { name: 'Save this life on this device' }).click();
  await closePanel(page);
  await page.getByRole('button', { name: 'Next year' }).click();
  await expect(page.locator('.yearcard')).toContainText(`In ${year} you decided about the marks of your child of`);
  await snapshot(page, info, 'turn-told');
  await page.reload();
  await page.getByRole('button', { name: 'Go on with your saved life' }).click();
  await expect(page.locator('.yearcard')).toContainText('“Talk to the teachers”.');
  expect(errors).toEqual([]);
});

test('two decisions in one year: one leads to the other, by keyboard too, and the year can be left without them', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await open(page);
  const { seed, year, keys: [one, two] } = await find(page, { moments: ['*', '*'] });
  await begin(page, { year }, seed, WHO);
  await expect(way(page, one)).toBeInViewport({ ratio: 1 });
  await expect(way(page, two)).toBeInViewport({ ratio: 1 });
  await fits(page, '.game');
  await snapshot(page, info, 'turn-two');
  await tabTo(page, /^To decide: /);
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('heading', { level: 2 })).toBeFocused();
  const first = await panel(page).getByRole('heading', { level: 2 }).textContent();
  await panel(page).locator('[data-ask]').focus();
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('heading', { level: 2 })).toBeFocused();
  expect(await panel(page).getByRole('heading', { level: 2 }).textContent()).not.toBe(first);
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Next year' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(String(year + 1));
  expect(await answers(page)).toBeUndefined();
  expect(errors).toEqual([]);
});

test('a couple who argue: the help line stands on the card, with large text too, and the family says what is known', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await open(page);
  const { seed, year, keys: [key] } = await find(page, { moments: ['argueMore'] });
  await begin(page, { year }, seed, WHO);
  await way(page, key).click();
  const call = panel(page).getByRole('link', { name: /0800 500 333/ });
  await expect(call).toHaveAttribute('href', 'tel:0800500333');
  await call.scrollIntoViewIfNeeded();
  await fits(page, '.lsheet');
  await snapshot(page, info, 'turn-help');
  await closePanel(page);
  await openArea(page, 'Family');
  await expect(panel(page)).toContainText(`You and your partner often argue, since ${year}`);
  await fits(page, '.lsheet');
  await expectContrast(page);
  await snapshot(page, info, 'turn-family');
  await closePanel(page);
  await doubleText(page);
  await expectNoHorizontalScroll(page);
  await expectNothingCovered(page);
  await snapshot(page, info, 'turn-way-large');
  await way(page, key).click();
  await expectNoHorizontalScroll(page);
  await expectNoTextCutOff(page, '.lsheet');
  await snapshot(page, info, 'turn-card-large');
  await panel(page).locator('.turn__answer').nth(3).scrollIntoViewIfNeeded();
  await snapshot(page, info, 'turn-card-large-answers');
  expect(errors).toEqual([]);
});

test('an answer that is not possible has its reason and no button', async ({ page }, info) => {
  test.setTimeout(120_000);
  await open(page);
  const { seed, year, keys } = await find(page, { not: 'theory' });
  await begin(page, { year }, seed, WHO);
  await way(page, keys.find((k) => k.startsWith('whichSchool'))!).click();
  await expect(answer(page, 'One that leads to university')).toHaveCount(0);
  await expect(panel(page)).toContainText(/Not possible: /);
  await fits(page, '.lsheet');
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectContrast(page);
  }
  await panel(page).locator('.turn').screenshot({ path: info.outputPath('turn-not-possible.png') });
});

test('a low mood is told with a help line, and stands in the panel about you', async ({ page }, info) => {
  test.setTimeout(120_000);
  await open(page);
  const { seed, year } = await find(page, { told: 'feelLow' });
  await begin(page, { year }, seed, WHO);
  await expect(page.locator('.yearcard').getByRole('link', { name: /0374 456 420/ })).toBeAttached();
  await fits(page, '.game');
  await snapshot(page, info, 'mood-year');
  await openArea(page, 'You');
  await expect(panel(page)).toContainText(`You feel low on most days, since ${year}.`);
  await panel(page).getByRole('link', { name: /0374 456 420/ }).scrollIntoViewIfNeeded();
  await fits(page, '.lsheet');
  await snapshot(page, info, 'mood-you');
});

test('the end tells the moment and the answer', async ({ page }, info) => {
  test.setTimeout(120_000);
  await open(page);
  const { seed, year, keys: [key] } = await find(page, { moments: ['marksFall'] });
  await begin(page, { year }, seed, WHO);
  await page.evaluate(
    async ({ year, key }) => {
      const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
      s.setAnswer('mankind-2040', year, key, 'lessons');
      s.updateSession('mankind-2040', { year: 2040, stage: 'end' });
    },
    { year, key },
  );
  const line = page.locator('.story-year__mine', { hasText: 'You decided about the marks of your child of' });
  await line.scrollIntoViewIfNeeded();
  await expect(line).toContainText('“Pay for private lessons”.');
  await expectNoHorizontalScroll(page);
  await snapshot(page, info, 'turn-story');
});
