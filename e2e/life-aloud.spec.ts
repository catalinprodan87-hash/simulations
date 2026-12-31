import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { areaButton, live, openArea, openYear, panel, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/* Read aloud in the game. The speech engine is a fake: it keeps what is waiting on window, and the test says what it does. */

const DEVICE = { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true };
const ONLINE = { name: 'Google UK English Female', lang: 'en-GB', voiceURI: 'google-uk', localService: false };

async function fakeSpeech(page: Page, voices: object[]) {
  await page.addInitScript((list) => {
    const w = window as any;
    w.__queue = [];
    w.SpeechSynthesisUtterance = class {
      voice = null;
      onstart = null;
      onend = null;
      onerror = null;
      constructor(public text: string) {}
    };
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => list,
        speak: (u: unknown) => w.__queue.push(u),
        cancel: () => (w.__queue = []),
      },
    });
  }, voices);
}

const queued = (page: Page) => page.evaluate(() => (window as any).__queue.map((u: { text: string }) => u.text) as string[]);
const start = (page: Page, i: number) => page.evaluate((n) => (window as any).__queue[n].onstart(), i);
const finish = (page: Page) => page.evaluate(() => {
  const w = window as any;
  const q = w.__queue;
  w.__queue = [];
  q.forEach((u: any) => u.onend?.());
});
const toggle = (page: Page) => page.getByRole('button', { name: 'Read aloud' });
const year = (page: Page) => page.locator('.hud__year');
const lit = (page: Page) => page.locator('.sentence--lit');

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await useTestLife(page);
  await without3d(page);
});

test('the sentence is lit, Next stops the old year, Play waits, and 2040 reads too', async ({ page }, info) => {
  const errors = watchErrors(page);
  await fakeSpeech(page, [DEVICE, ONLINE]);
  await live(page, { year: 2037 });
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => queued(page)).not.toEqual([]);
  expect((await queued(page))[0]).toBe('2037.');
  expect(await page.evaluate(() => (window as any).__queue[0].voice.name)).toBe('Daniel');

  await start(page, 1);
  await expect(lit(page)).toHaveText((await queued(page))[1]);
  await expect(lit(page)).not.toHaveCSS('box-shadow', 'none');
  await expect(lit(page)).toHaveCSS('text-decoration-line', 'underline');
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  await page.waitForTimeout(300); // the fade is over
  await expectContrast(page);
  await snapshot(page, info, 'life-aloud');

  // The panel of the year says the same words, so the reading goes on there; behind another panel it is silent.
  await openYear(page);
  await expect(lit(page)).toHaveCount(1);
  await expect(panel(page).locator('.sentence--lit')).toHaveCount(1);
  await openArea(page, 'Work');
  await expect.poll(() => queued(page)).toEqual([]);
  await areaButton(page, 'Work').click();
  await expect.poll(async () => (await queued(page))[0]).toBe('2037.');

  // The old year stops at once.
  await page.getByRole('button', { name: 'Next year' }).click();
  await expect(year(page)).toContainText('2038');
  await expect(lit(page)).toHaveCount(0);
  await expect.poll(async () => (await queued(page))[0]).toBe('2038.');

  // Play does not go on while the year is being read, however long that takes.
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForTimeout(3_500);
  await expect(year(page)).toContainText('2038');
  await finish(page);
  await expect(year(page)).toContainText('2039');
  await page.getByRole('button', { name: 'Pause' }).click();

  await page.getByRole('button', { name: 'Next year' }).click();
  await expect(page.locator('.end__title')).toBeVisible();
  await expect.poll(async () => (await queued(page))[0]).toBe('2040.');
  await start(page, 1);
  await expect(lit(page)).toHaveCount(1);
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);
  await toggle(page).click();
  expect(await queued(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('the voices that work online are listed apart and say what they do', async ({ page }, info) => {
  const errors = watchErrors(page);
  await fakeSpeech(page, [ONLINE]);
  await live(page, { year: 2030 });
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('all work online', { exact: false })).toBeVisible();
  expect(await queued(page)).toEqual([]);
  const picker = page.getByRole('combobox', { name: 'Voice' });
  await expect(picker.locator('optgroup')).toHaveAttribute('label', 'Works online: the text of your life goes to the browser’s maker');
  await expect(page.getByText('Works online: the text of your life goes to the browser’s maker.')).toBeVisible();
  await expect(picker).toBeVisible();
  await expectTouchTargets(page);
  await snapshot(page, info, 'life-aloud-online');
  await picker.selectOption('google-uk');
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await queued(page))[0]).toBe('2030.');
  // The list folds away, and the warning stays in view while that voice reads.
  await expect(picker).toBeHidden();
  await expect(page.getByText('Works online: the text of your life goes to the browser’s maker.').filter({ visible: true })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('the control fits a 320 px screen with text twice the size, and moves nothing with reduced motion', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 720 });
  await fakeSpeech(page, [DEVICE, ONLINE]);
  await live(page, { year: 2030 });
  await doubleText(page);
  await toggle(page).scrollIntoViewIfNeeded();
  await toggle(page).click();
  await expect.poll(() => queued(page)).not.toEqual([]);
  await start(page, 1);
  await expect(lit(page)).toHaveCSS('transition-duration', /^(0s|1e-05s)/); // the app's rule for reduced motion;
  await expectNoHorizontalScroll(page);
  await expectNoTextCutOff(page, '.yearcard');
  await expectTouchTargets(page);
  await snapshot(page, info, 'life-aloud-320');
  // While a voice reads, the card keeps its room for the words; the choice of voice stands in the panel.
  await openYear(page);
  await page.locator('.aloud__voice summary').click();
  await expect(page.getByRole('combobox', { name: 'Voice' })).toBeVisible();
  await expectNoTextCutOff(page, '[data-testid=life-sheet]');
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
});
