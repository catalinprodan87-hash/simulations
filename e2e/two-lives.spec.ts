import { expect, test, type Page } from '@playwright/test';
import {
  doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectNothingCovered, expectTouchTargets,
  snapshot, tabTo, watchErrors,
} from './checks';

/** The same luck every time, so a failure can be seen again. */
async function open(page: Page, path = '') {
  await page.addInitScript(() => {
    crypto.getRandomValues = ((numbers: Uint32Array) => numbers.fill(7)) as typeof crypto.getRandomValues;
  });
  await page.goto(`./#/sim/two-lives${path}`);
  await expect(page.getByRole('heading', { level: 1, name: path ? 'How this works' : 'You are born' })).toBeVisible();
}

const title = (page: Page) => page.getByRole('heading', { level: 1 });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
let last = { x: -99, y: -99, at: 0 };
const press = async (page: Page, name: string | RegExp) => {
  const target = button(page, name);
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  // Pressing the same spot again at once would be a double tap. People who mean two presses take longer.
  const wait = Math.hypot(x - last.x, y - last.y) < 40 ? last.at + 350 - Date.now() : 0;
  if (wait > 0) await page.waitForTimeout(wait);
  last = { x, y, at: Date.now() };
  if ((page.viewportSize()?.width ?? 0) < 768) await target.tap();
  else await target.click();
};

/** Each moment: the start of its title, the answer to give, and the wish when it asks for one. */
const LIFE: [title: RegExp, answer: string, wish?: string][] = [
  [/^You are born/, 'I need my own space'], [/^At 7,/, 'Go out and play'], [/^At 16,/, 'Keep it to yourself', 'The other one'],
  [/^At 26,/, 'Work more'], [/^At 29,/, 'Say it', 'The same'], [/^At 33,/, 'Ask for help'], [/^At 40,/, 'More people'],
  [/^At 42,/, 'Wait a while'], [/^At 47,/, 'Leave it unsaid', 'The other one'], [/^At 51,/, 'Tell them you know', 'Not sure'],
  [/^At 68,/, 'Let people in'],
];

/** Plays the moments from one index to another; without the second, to the end. */
async function playFrom(page: Page, from: number, to = LIFE.length) {
  for (const [name, answer, wish] of LIFE.slice(from, to)) {
    await expect(title(page)).toHaveText(name);
    await press(page, answer);
    await press(page, wish ?? /^(Next|See both lives)$/);
  }
}

/** Plays from birth to the moment that starts so; without one, to the end. */
async function playTo(page: Page, stop?: RegExp) {
  await playFrom(page, 0, stop && LIFE.findIndex(([name]) => String(name) === String(stop)));
  if (stop) await expect(title(page)).toHaveText(stop);
}

async function expectGoodScreen(page: Page) {
  await expectNoHorizontalScroll(page);
  await expectContrast(page);
  await expectTouchTargets(page);
  await expectHeadingsInOrder(page);
}

test('a whole life, the gap, the life you wished for, and again', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await open(page);
  await expect(page.getByText('The village is invented.')).toBeInViewport();
  await playTo(page);

  await expect(title(page)).toHaveText('You lived to 80. Twice.');
  await expect(page.getByRole('img', { name: /^Line chart from birth to 80/ })).toBeInViewport();
  await press(page, 'Something in between');
  await expect(page.getByText('In 2 of 4 moments, you wished for something else. In 1, you were not sure.')).toBeVisible();
  await press(page, 'Privacy');
  await expect(button(page, 'Privacy')).toHaveAttribute('aria-pressed', 'true');
  await snapshot(page, testInfo, 'two-lives-end');

  await press(page, 'Live the life you wished for');
  await expect(title(page)).toHaveText(/^At 16,/);
  await expect(page.getByRole('heading', { name: 'What you did: keep it to yourself' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What you wished: tell someone' })).toBeVisible();
  await press(page, 'Next');
  await expect(title(page)).toHaveText(/^At 47,/);
  await press(page, 'See the life you wished for');
  await expect(title(page)).toHaveText('The life you wished for');
  await press(page, 'Bucharest');
  await expect(button(page, 'Privacy')).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Live again');
  await expect(title(page)).toHaveText('You are born');
  expect(errors).toEqual([]);
});

test('a whole life with the keyboard alone', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  for (const [name, answer, wish] of LIFE) {
    await expect(title(page)).toHaveText(name);
    await tabTo(page, new RegExp(`^${answer}$`));
    await page.keyboard.press('Enter');
    await tabTo(page, wish ? new RegExp(`^${wish}$`) : /^(Next|See both lives)$/);
    await page.keyboard.press('Enter');
  }
  await expect(title(page)).toBeFocused();
  await tabTo(page, /^The village$/);
  await page.keyboard.press('Space');
  await tabTo(page, /^Live the life you wished for$/);
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText(/^At 16,/);
  expect(errors).toEqual([]);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every kind of screen can be read and pressed, in ${colorScheme}`, async ({ page }, testInfo) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await open(page);
    await expectGoodScreen(page);
    await playTo(page, /^At 16,/);
    await expectGoodScreen(page);
    await press(page, 'Tell someone');
    await expectGoodScreen(page);
    await snapshot(page, testInfo, `two-lives-unsaid-${colorScheme}`);
    await press(page, 'Go back one step');
    for (const [name, answer, wish] of LIFE.slice(2)) {
      await expect(title(page)).toHaveText(name);
      await press(page, answer);
      if (name.test('At 42,')) {
        await expect(page.getByText('In real life, call 112 straight away.')).toBeInViewport();
        await expectGoodScreen(page);
      }
      await press(page, wish ?? /^(Next|See both lives)$/);
    }
    await press(page, 'The village');
    await expectGoodScreen(page);
    await press(page, 'Live the life you wished for');
    await expectGoodScreen(page);
    await press(page, 'Next');
    await press(page, 'See the life you wished for');
    await press(page, 'Bucharest');
    await expectGoodScreen(page);
    await page.getByRole('link', { name: 'How this works' }).click();
    await expect(title(page)).toHaveText('How this works');
    await page.getByText('At 33, your first child is born').click();
    await expectGoodScreen(page);
    await page.getByRole('link', { name: 'Back to your two lives' }).click();
    await expect(title(page)).toHaveText('The life you wished for');
    expect(errors).toEqual([]);
  });
}

test('the way on is in view after every answer, without scrolling', async ({ page }) => {
  await open(page);
  for (const [name, answer, wish] of LIFE) {
    await expect(title(page)).toHaveText(name);
    await expect(button(page, answer)).toBeInViewport({ ratio: 1 });
    await press(page, answer);
    const onward = wish ? ['The same', 'The other one', 'Not sure'] : [/^(Next|See both lives)$/];
    for (const next of onward) await expect(button(page, next)).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#two-result')).toBeInViewport({ ratio: 0.95 });
    await press(page, wish ?? /^(Next|See both lives)$/);
  }
});

test('with reduced motion nothing slides or changes colour slowly', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await press(page, 'I love having people around');
  const longest = await page.evaluate(() =>
    Math.max(...[...document.querySelectorAll('.two__scenes *, .two__bars *')].map((el) => parseFloat(getComputedStyle(el).transitionDuration))),
  );
  expect(longest).toBeLessThanOrEqual(0.00001);
});

for (const [name, size, large] of [['a small phone', { width: 375, height: 667 }, false], ['twice the text size', null, true], ['a small phone with twice the text size', { width: 375, height: 667 }, true]] as const) {
  test(`${name}: every text can be read whole`, async ({ page }, testInfo) => {
    test.skip(!!size && testInfo.project.name === 'desktop', 'a phone case');
    if (size) await page.setViewportSize(size);
    await open(page);
    if (large) await doubleText(page);
    const check = async () => {
      await expectNoHorizontalScroll(page);
      await expectNoTextCutOff(page);
      await expectNothingCovered(page);
    };
    await check();
    await playTo(page, /^At 16,/);
    await press(page, 'Tell someone');
    await check();
    // The last line of what happened can be scrolled clear of the buttons that stay at the bottom.
    const clear = await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const result = document.querySelector('#two-result')!.getBoundingClientRect().bottom;
      const foot = document.querySelector('.two__foot')!.getBoundingClientRect();
      return { hidden: result - foot.top, foot: foot.height / innerHeight };
    });
    expect(clear.hidden).toBeLessThanOrEqual(0);
    await press(page, 'The other one');
    for (const [, answer, wish] of LIFE.slice(3)) {
      await press(page, answer);
      await press(page, wish ?? /^(Next|See both lives)$/);
    }
    await press(page, 'The village');
    await check();
    await press(page, 'Live the life you wished for');
    await check();
    await snapshot(page, testInfo, `two-lives-${name.replaceAll(' ', '-')}`);
  });
}

/** Two taps by hand on this button, 60 ms apart; says what lies under the finger after the first. */
async function doubleTap(page: Page, name: string) {
  const target = button(page, name);
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const spot = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.waitForTimeout(350); // not the second tap of what was pressed before
  await page.touchscreen.tap(spot.x, spot.y);
  const under = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('a, button')?.textContent, spot);
  await page.waitForTimeout(60);
  await page.touchscreen.tap(spot.x, spot.y);
  return under;
}

test('a double tap presses one button, not the one that appears under the finger', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'desktop', 'taps need a touch screen');
  await open(page);
  await press(page, 'I need my own space');
  expect(await doubleTap(page, 'Next')).toBe('Back to all simulations');
  await expect(title(page)).toHaveText(/^At 7,/);

  await playFrom(page, 1, 8);
  await page.setViewportSize({ width: 375, height: 553 });
  expect(await doubleTap(page, 'Leave it unsaid')).toBe('The other one');
  await expect(title(page)).toHaveText(/^At 47,/);
  await expect(page.getByText('You chose: leave it unsaid.')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 812 });
  await press(page, 'The same');
  await playFrom(page, 9, 10);
  await press(page, 'Let people in');
  expect(await doubleTap(page, 'See both lives')).toBe('The village');
  await expect(title(page)).toHaveText('You lived to 80. Twice.');
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
});

for (const width of [360, 375]) {
  test(`on a phone ${width} px wide, the row at the bottom leaves every last line readable`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'desktop', 'a phone case');
    await page.setViewportSize({ width, height: 640 });
    await open(page);
    for (const [name, answer, wish] of LIFE) {
      await expect(title(page)).toHaveText(name);
      await press(page, answer);
      const room = await page.evaluate(() => {
        const text = [...document.querySelectorAll('.two__outcome p, .two__care')].at(-1)!.getBoundingClientRect().bottom;
        return document.querySelector('.two__foot')!.getBoundingClientRect().top - text;
      });
      expect(room, `after "${answer}"`).toBeGreaterThanOrEqual(0);
      await press(page, wish ?? /^(Next|See both lives)$/);
    }
  });
}

test('with forced colours, the bars and what you chose can still be seen', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await open(page);
  await press(page, 'I need my own space');
  const colour = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await colour('.two__track i')).not.toBe(await colour('.two__track'));
  await press(page, 'Next');
  await playFrom(page, 1);
  await press(page, 'Bucharest');
  expect(await colour('.two__choice [aria-pressed="true"]')).not.toBe(await colour('.two__choice [aria-pressed="false"]'));
});

test('another page and back keeps the life; a reload starts a new one', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await playTo(page, /^At 29,/);
  await page.getByRole('link', { name: 'How this works' }).click();
  await expect(title(page)).toHaveText('How this works');
  await page.goBack();
  await expect(title(page)).toHaveText(/^At 29,/);
  await page.reload();
  await expect(title(page)).toHaveText('You are born');
  expect(errors).toEqual([]);
});
