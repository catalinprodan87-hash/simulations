/*
 * The questions at the start: six chapters, each with its own page, what may be skipped, the summary that changes any answer, and
 * where the answers stay. Every screen is looked at in both themes, and on the narrowest phone with text at double size.
 */
import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectContrast, expectHeadingsInOrder, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, tabTo, watchErrors } from './checks';
import { SKIP, START, openStep, without3d } from './life-session';
import { useRealFonts } from './realFonts';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const you = (page: Page) => page.getByRole('region', { name: 'This is you' });

const LEAVE = 'Is there something you do not want in this life?';

const FULL = {
  gender: 'woman', age: 41, work: 'office', pay: 1500, partner: true, partnerAge: 43, partnerPay: 1000, children: [5, 9, 15], parents: { mother: 68 }, place: 'titan', home: 'rent',
  homePay: 475, savings: 6000, ill: false, matters: ['money', 'family'],
  start: {
    education: 'middle', contract: 'temporary', tenure: 3, debts: 3000, smoking: 'stopped', alcohol: 'heavy', sport: 'little', sleep: 'short', mood: 'low', lonely: 'yes', childhood: 'hard',
    help: false, partnerEducation: 'low', partnerContract: 'self', partnerIll: true, together: 14, married: 'no', closeness: 'tense', school: [null, 'middling', 'badly'],
  },
};
const allSteps = (page: Page): Promise<string[]> =>
  page.evaluate(async () => (await import(/* @vite-ignore */ '/simulations/src/ui/life/questions.ts' as string)).STEPS);

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await without3d(page);
  await page.goto('./#/sim/mankind-2040/you');
  await expect(button(page, 'Create your character')).toBeVisible();
});

test('every screen fits, reads in order and has enough contrast, in light and dark', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await expect(page.getByText('You are not asked about ethnicity, religion or politics.')).toBeVisible();
  await snapshot(page, info, 'welcome');
  for (const [i, id] of (await allSteps(page)).entries()) {
    await openStep(page, id, { draft: FULL });
    await expect(title(page)).toBeFocused();
    await expectNoHorizontalScroll(page);
    await expectTouchTargets(page);
    await expectNoTextCutOff(page);
    await expectHeadingsInOrder(page);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await expectContrast(page);
      await snapshot(page, info, `${String(i).padStart(2, '0')}-${id}-${colorScheme}`);
    }
  }
  expect(errors).toEqual([]);
});

test('320 px with text at double size: every screen fits', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the narrowest screen is a phone');
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 640 });
  await doubleText(page);
  for (const id of await allSteps(page)) {
    await openStep(page, id, { draft: FULL });
    await expect(title(page)).toBeFocused();
    await expectNoHorizontalScroll(page);
    await expectNoTextCutOff(page);
    await expectTouchTargets(page);
    await snapshot(page, info, `big-${id}`);
  }
});

test('by keyboard, with everything skipped: the summary says so, answers are changed there, and Back finds everything as it was', async ({ page }, info) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('link', { name: 'Live your 2040' }).click();
  const go = async (name: RegExp) => {
    await tabTo(page, name);
    await page.keyboard.press('Enter');
  };
  await go(/^Create your character/);
  await expect(title(page)).toHaveText('You');
  await expect(title(page)).toBeFocused();
  await go(/^Start this chapter/);
  await go(/^Man$/);
  await page.keyboard.press('Tab');
  await page.keyboard.type('40');
  await page.keyboard.press('Enter');
  await go(/^Obor/);
  await go(/^I own it without a loan/);
  for (const answers of [[/^Trades/], [/^€800 to €1,200/, /^Almost nothing/], [], [/^On my own/], []]) {
    await go(/^Skip this chapter/);
    for (const a of answers) await go(a);
  }
  await expect(title(page)).toHaveText(LEAVE);
  await expect(title(page)).toBeFocused();
  await go(/^Nothing to leave out/);
  await expect(title(page)).toHaveText('What matters most to you?');
  await expect(title(page)).toBeFocused();
  await expect(you(page)).toContainText('Skipped, the average of people like you: smoking, alcohol, exercise, sleep, how often you felt happy, loneliness.');

  await go(/^Exercise, skipped, change/);
  await expect(title(page)).toHaveText('Do you exercise every week?');
  await expect(title(page)).toBeFocused();
  await expect(page.getByText('It stays on this device, in memory only, unless you choose to save the life.')).toBeVisible();
  await go(/^Every week/);
  await expect(title(page)).toHaveText('What matters most to you?');
  await expect(you(page)).toContainText('You exercise every week.');

  // Nothing was left out; one thing is, after all, by Tab and Space.
  await go(/^Nothing is left out of this life, change/);
  await expect(title(page)).toHaveText(LEAVE);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  await expect(page.getByRole('checkbox', { name: 'A child who uses drugs' })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', { name: 'A child who uses drugs' })).toBeChecked();
  await expectTouchTargets(page);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expectContrast(page);
    await snapshot(page, info, `leave-ticked-${colorScheme}`);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await go(/^Leave these out/);
  await expect(you(page)).toContainText('Left out of this life: a child who uses drugs.');

  // The browser's Back leaves the game; coming back finds the same screen.
  await page.goBack();
  await expect(page.getByRole('link', { name: 'Live your 2040' })).toBeVisible();
  await page.getByRole('link', { name: 'Live your 2040' }).click();
  await expect(title(page)).toHaveText('What matters most to you?');
  await expect(you(page)).toContainText('You exercise every week.');
  expect(errors).toEqual([]);
});

test('a full run: every question answered, with nothing of it in the address, the storage, the console or a request', async ({ page }, info) => {
  test.setTimeout(60_000);
  const out: string[] = [];
  page.on('console', (m) => out.push(m.text()));
  page.on('request', (r) => r.url().includes('/simulations/src/') || out.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`));
  const address = page.url();
  let taps = 0;
  const seen = new Set<string>();
  const tap = async (name: string | RegExp) => {
    seen.add((await title(page).textContent())!);
    taps++;
    await button(page, name).last().click();
  };
  const fill = async (n: number) => {
    await page.getByRole('spinbutton').first().fill(String(n));
    await tap('Continue');
  };
  await tap('Create your character');
  await tap(START); await tap('Woman'); await fill(41); await tap(/^Titan/); await tap('I rent'); await tap('€400 to €550');
  await tap(START); await tap('A university degree'); await tap('Office'); await tap('Permanent'); await fill(6);
  await tap(START); await tap('€1,200 to €1,800'); await tap('€2,000 to €10,000'); await tap('€1,000 to €5,000');
  await tap(START);
  for (const a of ['Yes', 'Every day', 'Once a week or more', 'Every week', 'Less than six hours', 'Rarely or never', 'Often']) await tap(a);
  await tap(START); await tap('Partner and children'); await fill(43); await tap('€800 to €1,200'); await tap('Ten classes or fewer'); await tap('Permanent'); await tap('No'); await fill(12);
  await tap('Yes'); await tap('We often argue'); await fill(9); await tap('So-so');
  await page.getByRole('group', { name: 'Your mother' }).getByRole('button', { name: 'Living', exact: true }).click();
  await page.getByRole('group', { name: 'Your father' }).getByRole('button', { name: 'Living', exact: true }).click();
  taps += 2;
  await tap('Continue');
  await tap(START); await tap('Bad, there was often too little'); await tap('No');
  await expect(title(page)).toHaveText(LEAVE);
  await tap('Nothing to leave out');
  await expect(title(page)).toHaveText('What matters most to you?');
  await expect(you(page)).not.toContainText(/Skipped|Not said|Still to answer|undefined/);
  await snapshot(page, info, 'full');
  await tap('Money');
  await tap('Choose your future');
  seen.delete('Your 2040');
  // Six pages of chapters, 32 questions, what to leave out and the last one.
  expect([seen.size, taps]).toEqual([40, 45]);

  expect(page.url()).toBe(address);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie, JSON.stringify(history.state)])).toEqual([0, 0, '', expect.not.stringMatching(/smok|tense|draft/)]);
  expect(out.filter((t) => /smok|daily|tense|lonely|heavy|debts/i.test(t))).toEqual([]);
});

test('"Surprise me" fills every chapter, and the summary changes any of it', async ({ page }, info) => {
  await button(page, 'Surprise me with a character').click();
  await expect(you(page)).not.toContainText(/Skipped|Still to answer|undefined|NaN/);
  await expect(you(page).getByRole('heading', { level: 3 })).toHaveText(['You', 'Education and work', 'Money', 'Health and habits', 'Your people', 'Your past and support']);
  await snapshot(page, info, 'surprise');
  await you(page).getByRole('link', { name: /years? in the job|^(have never smoked|smoked before|smoke every day)/i }).first().click();
  await button(page, 'Skip').click();
  await expect(title(page)).toHaveText('What matters most to you?');
  await expect(you(page)).toContainText('Skipped, the average of people like you:');
  await expectTouchTargets(page);
  await expect(button(page, 'Choose your future')).toBeEnabled();
  await expect(button(page, SKIP)).toHaveCount(0);
});
