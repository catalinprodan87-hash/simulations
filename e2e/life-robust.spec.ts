import { expect, test, type Page } from '@playwright/test';
import { expectHeadingsInOrder, expectNoHorizontalScroll, expectTouchTargets, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { AREA_LABELS, SKIP, START, closePanel, live, openArea, openYear, panel, suggested, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/* What a life does when a part of the app does not arrive, what it leaves behind, and people at the edges on the real numbers. */

const year = (page: Page) => page.locator('.hud__year');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

test('the game does not load: the page says so, and it opens once the connection is back, without a reload', async ({ page }) => {
  let broken = true;
  await page.route('**/src/ui/life/LifeScreen.tsx*', (route) => (broken ? route.abort() : route.continue()));
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('link', { name: 'Live your 2040' }).click();
  await expect(page.getByRole('alert')).toContainText('Something went wrong showing this page. Reload the page');
  await expect(page.getByRole('heading', { level: 1, name: 'Something went wrong' })).toBeVisible();

  broken = false;
  await page.getByRole('link', { name: 'go back to all simulations' }).click();
  await page.getByRole('link', { name: /Mankind 2040/ }).click();
  await page.getByRole('link', { name: 'Live your 2040' }).click();
  await expect(button(page, 'Create your character')).toBeVisible();
});

test('the fonts arrive late: nothing moves under the finger on the first page', async ({ page }) => {
  let arrive = () => {};
  await useRealFonts(page, new Promise((go) => (arrive = go)));
  await page.goto('./#/sim/mankind-2040/you', { waitUntil: 'commit' });
  const start = button(page, 'Create your character');
  await expect(start).toBeVisible();
  const before = await start.boundingBox();
  arrive();
  const arrived = () => page.evaluate(() => ['Public Sans', 'Big Shoulders Display'].every((n) => [...document.fonts].some((f) => f.family.replace(/["']/g, '') === n && f.status === 'loaded')));
  await expect.poll(arrived).toBe(true);
  expect(await start.boundingBox()).toEqual(before);
});

test('the 3D map does not load: the flat map takes its place, with its buttons', async ({ page }) => {
  await useTestLife(page);
  await page.route('**/src/scene/LifeMap.tsx*', (route) => route.abort());
  await live(page, { year: 2036 });
  await expect(page.locator('.lifemap--flat')).toBeVisible();
  await expect(page.locator('.lifemap canvas')).toHaveCount(0);
  await page.locator('.maplabel[data-kind=home] button').press('Enter');
  await expect(panel(page).getByRole('heading', { name: /^Your home in/ })).toBeVisible();
  await openArea(page, 'Money');
  await expect(page.getByRole('table', { name: 'Money in a month of 2036' })).toBeVisible();
  await closePanel(page);
  await button(page, 'Next year').click();
  await expect(year(page)).toHaveText(/^2037/);
});

test('the background worker does not load: the page counts the 100 lives itself', async ({ page }) => {
  await useTestLife(page);
  await without3d(page);
  let asked = 0;
  await page.route('**/src/life/livesWorker.ts*', (route) => (asked++, route.abort()));
  await live(page, { year: 2036 });
  await openYear(page);
  await suggested(page);
  expect(asked).toBeGreaterThan(0);
  await expect(page.locator('.changes__place')).not.toContainText('could not be calculated');
  await button(page, 'Next year').click();
  await expect(year(page)).toHaveText(/^2037/);
});

test('nothing entered is stored or sent unless asked for, and what an older or broken save left behind does no harm', async ({ page, baseURL }) => {
  const errors = watchErrors(page);
  await without3d(page);
  // The game keeps nothing on the device until asked (life-saved.spec.ts). Whatever stands there under a likely name is not read and not changed.
  const left = { life: '{"stage":"end","year":1999', session: '{"life":null,"choices":{"2050":"fly"}}', 'mankind-2040': 'undefined', 'simulations.life': '[]' };
  await page.addInitScript((left) => {
    for (const store of [localStorage, sessionStorage]) for (const [k, v] of Object.entries(left)) store.setItem(k, v);
  }, left);
  const sent: string[] = [];
  page.on('request', (r) => {
    const outside = !r.url().startsWith(new URL(baseURL!).origin) && !/^(data|blob):/.test(r.url()) && !/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r.url());
    if (r.method() !== 'GET' || outside || /zebra/i.test(r.url())) sent.push(`${r.method()} ${r.url()}`);
  });
  await page.goto('./#/sim/mankind-2040/you');
  await button(page, 'Surprise me with a character').click();
  await button(page, 'Choose your future').click();
  await button(page, /^Managed Transition/).click();
  await openYear(page);
  await suggested(page);
  await button(page, 'Write my own').click();
  await page.getByLabel('What would you change in 2026?').fill('adopt a zebra');
  await page.getByLabel('What would you change in 2026?').press('Enter');
  await expect(page.getByText('In your story for 2026: “adopt a zebra”')).toBeVisible();
  await button(page, 'Next year').click();
  await expect(page.locator('.events__did')).toContainText('adopt a zebra');
  expect(sent).toEqual([]);
  expect(await page.evaluate(async () => [{ ...localStorage }, { ...sessionStorage }, document.cookie, (await indexedDB.databases()).length])).toEqual([left, left, '', 0]);
  expect(page.url()).toMatch(/#\/sim\/mankind-2040\/you$/);

  await page.reload();
  await expect(button(page, 'Create your character')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the amounts in a reason why something is not possible can be traced', async ({ page }, info) => {
  await without3d(page);
  await live(page, { year: 2026 });
  await openArea(page, 'Home');
  const where = page.locator('.change--no').getByRole('button', { name: /^Where does this come from\? / });
  await expect(where.first()).toBeVisible();
  await where.first().press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Where does this come from?' });
  await expect(dialog.getByRole('heading', { name: 'Numbers about people' })).toBeVisible();
  await expect(dialog.locator('.lifenum__row').first()).toContainText(/Source:|Assumption:/);
  await page.keyboard.press('Escape');
  await expect(where.first()).toBeFocused();
  await where.first().scrollIntoViewIfNeeded();
  // In line with the sentence above it, which keeps its focus ring inside the card.
  const room = await where.first().evaluate((e) => {
    const [link, card] = [e.getBoundingClientRect(), e.closest('.change--no')!.getBoundingClientRect()];
    return { left: link.left - card.left, below: card.bottom - link.bottom };
  });
  expect(room.left).toBeGreaterThanOrEqual(12);
  expect(room.below).toBeGreaterThanOrEqual(5);
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await expectHeadingsInOrder(page);
  await page.screenshot({ path: info.outputPath(`reasons-${info.project.name}.png`) });
});

/** Answers in the order of the screens; a number is an age or years, a list is the children's ages; 'Both' and 'Neither' are of the parents. */
const EDGES: { who: string; future: RegExp; answers: (string | RegExp | number | number[])[]; matters: string[]; ends: string }[] = [
  { who: '18, a student without income', future: /^AI Boom/, answers: [START, 'Man', 18, /^Rahova/, 'I live with my parents, in their home', START, /^High school/, 'Student', 'Tech and IT', START, 'Nothing', 'Almost nothing', 'Nothing', START, 'No', 'Skip', 'Skip', 'Skip', 'Skip', 'Skip', 'Skip', START, 'Both', SKIP], matters: ['Money', 'Learning', 'My work'], ends: 'You are 32' },
  { who: '75, ill, without income', future: /^Fractured World/, answers: [START, 'Woman', 75, /^Obor/, 'I own it without a loan', SKIP, 'Retired', SKIP, 'Nothing', 'Almost nothing', START, 'Yes', 'Every day', 'Once a week or more', 'Less often, or not at all', 'Less than six hours', 'Rarely or never', 'Often', START, 'On my own', 'Neither', START, 'Bad, there was often too little', 'No'], matters: ['Health', 'My work', 'Money'], ends: 'You are 89' },
  { who: '90, with a loan', future: /^Managed Transition/, answers: [START, 'Man', 90, /^Aviației/, 'I own it with a loan', 'Over €1,550', SKIP, 'Retired', SKIP, 'Under €500', 'Up to €2,000', SKIP, START, 'With a partner', 'I don’t know', 'Nothing', 'Skip', 'Yes', 60, 'Yes', /^We get on well/, 'Neither', SKIP], matters: ['A home of my own', 'Feeling safe', 'Free time'], ends: 'You are 104' },
  { who: 'five children, out of work, without income', future: /^Fractured World/, answers: [START, 'Woman', 38, /^Rahova/, 'I rent', 'Over €850', START, 'Ten classes or fewer', 'Looking for work', 'Health and care', START, 'Nothing', 'Almost nothing', 'Over €30,000', SKIP, START, 'Children without a partner', [0, 3, 7, 12, 17], 'Badly', 'Continue', 'I’d rather not say', SKIP], matters: ['Money', 'Free time', 'Family', 'My work', 'A home of my own'], ends: 'You are 52' },
];

for (const { who, future, answers, matters, ends } of EDGES) {
  test(`a whole life on the real numbers: ${who}`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await without3d(page);
    await page.goto('./#/sim/mankind-2040/you');
    await button(page, 'Create your character').click();
    for (const a of answers) {
      if (a === 'Both' || a === 'Neither') {
        for (const parent of ['Your mother', 'Your father']) await page.getByRole('group', { name: parent }).getByRole('button', { name: a === 'Both' ? 'Living' : 'Not living', exact: true }).click();
        await button(page, 'Continue').click();
      } else if (typeof a === 'string' || a instanceof RegExp) await button(page, a).last().click();
      else {
        for (const [i, age] of [a].flat().entries()) {
          if (i > 0) await button(page, 'Add a child').click();
          await page.getByRole('spinbutton').nth(i).fill(String(age));
        }
        if (Array.isArray(a)) await expect(button(page, 'Add a child')).toHaveCount(0); // five is the most
        await button(page, 'Continue').click();
      }
    }
    await button(page, 'Nothing to leave out').click();
    // Nothing that matters chosen: there is nothing to aim for, so no life yet.
    await expect(button(page, 'Choose your future')).toBeDisabled();
    for (const m of matters) await button(page, m).click();
    await button(page, 'Choose your future').click();
    await button(page, future).click();
    const sane = () => expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity|\[object|-\d+ free|could not be calculated/);
    for (let y = 2026; y < 2040; y++) {
      await expect(year(page)).toHaveText(new RegExp(`^${y}`));
      await sane();
      if (y === 2026 || y === 2039) {
        await openYear(page);
        await suggested(page);
        await sane();
        for (const area of AREA_LABELS) {
          await openArea(page, area);
          await sane();
        }
      }
      await button(page, 'Next year').click();
    }
    await expect(page.locator('.end__title')).toContainText(ends);
    await expect(page.getByText(/^(All 100 are still living|\d+ of the 100 died)|make ordinary decisions as often/)).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.thing')).toHaveCount(matters.length);
    await sane();
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });
}
