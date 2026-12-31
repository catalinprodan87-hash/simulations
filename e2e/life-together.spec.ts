/*
 * Where the parts of Your people meet: a saved life with names opened after the numbers changed, the same saved life in two tabs,
 * "And if?" in a life with changes, and read aloud with names and own words, an online voice, and "And if?" over the page.
 */
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, snapshot, watchErrors } from './checks';
import { useTestLife } from './life-data';
import { begin, closePanel, live, openArea, openYear, without3d } from './life-session';
import { useRealFonts } from './realFonts';

const KEY = 'simulations.life.mankind-2040';
const year = (page: Page) => page.locator('.hud__year');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const people = (page: Page) => page.getByRole('region', { name: 'Your people' });
const kept = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY);
const SAVED = 'Saved on this device';
const LOST = 'This life is no longer being saved: the saved life was changed in another tab.';
/** `child3` and `partner2` would have come after 2026. */
const NAMES = { child1: 'Ana', mother: 'Mami', child3: 'Later', partner2: 'Other' };

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await without3d(page);
});

test('a saved life with names and changes, opened after the numbers changed: it says so, and keeps only the names that are sure', async ({ page }, info) => {
  await useTestLife(page);
  const errors = watchErrors(page);
  await live(page, { year: 2031, choices: { 2027: 'raise' }, notes: { 2030: 'adopt a cat' }, names: NAMES });
  await openYear(page);
  await button(page, 'Save this life on this device').click();
  await expect(page.getByText(SAVED, { exact: true })).toBeVisible();
  // As if the app had been given other numbers since.
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), numbers: '0badcafe' })), KEY);
  await page.reload();
  await button(page, 'Go on with your saved life').click();
  await expect(year(page)).toHaveText(/^2031/);
  const changed = page.getByText('The app’s numbers have changed since this life was saved, so some years may differ from what you saw.');
  await expect(changed).toBeVisible();
  await expect(changed).toContainText('The names of people who came into it after 2026 were not kept, because others may have come instead.');
  await openYear(page);
  await expect(changed).toBeVisible();
  await openArea(page, 'Family');
  await expect(people(page).locator('[data-person=child1]')).toContainText('Ana');
  await expect(people(page)).not.toContainText(/Later|Other/);
  await closePanel(page);
  await expect(page.locator('.events__did')).toContainText('adopt a cat');
  await expectNoHorizontalScroll(page);
  await snapshot(page, info, 'together-changed');

  await button(page, 'Next year').click();
  await expect(year(page)).toHaveText(/^2032/);
  await expect(changed).toHaveCount(0);
  const now = await kept(page);
  expect(now).toMatchObject({ year: 2032, choices: { 2027: 'raise' }, notes: { 2030: 'adopt a cat' }, names: { child1: 'Ana', mother: 'Mami' } });
  expect(now.numbers).not.toBe('0badcafe');
  expect(now).not.toHaveProperty('from');
  expect(errors).toEqual([]);
});

test('the same saved life in two tabs: the one that goes on is saved, the other says so and writes nothing over it', async ({ page, context }, info) => {
  await useTestLife(page);
  const errors = watchErrors(page);
  await live(page, { year: 2030, names: { child1: 'Ana' } });
  await openYear(page);
  await button(page, 'Save this life on this device').click();
  await expect(page.getByText(SAVED, { exact: true })).toBeVisible();

  const other = await context.newPage();
  const more = watchErrors(other);
  await useTestLife(other);
  await without3d(other);
  await other.goto('./#/sim/mankind-2040/you');
  await button(other, 'Go on with your saved life').click();
  await expect(year(other)).toHaveText(/^2030/);
  // Opening it writes nothing, so the first tab still saves.
  await expect(page.getByText(SAVED, { exact: true })).toBeVisible();
  await button(other, 'Next year').click();
  await expect(year(other)).toHaveText(/^2031/);
  await openYear(other);
  await expect(other.getByText(SAVED, { exact: true })).toBeVisible();

  await expect(page.getByText(LOST)).toBeVisible();
  await expect(page.getByText('A life is already saved on this device. Saving this one replaces it.')).toBeVisible();
  await snapshot(page, info, 'together-tabs');
  // The one that lost it says so with the panel closed too, on its card.
  await closePanel(page);
  await expect(page.locator('.yearcard').getByText(LOST)).toBeVisible();
  for (let i = 0; i < 3; i++) await button(page, 'Next year').click();
  await expect(year(page)).toHaveText(/^2033/);
  expect(await kept(page)).toMatchObject({ year: 2031 });

  // Asked again, this one takes its place, and now the other tab says so.
  await openYear(page);
  await button(page, 'Save this life on this device').click();
  await expect(page.getByText(SAVED, { exact: true })).toBeVisible();
  expect(await kept(page)).toMatchObject({ year: 2033 });
  await expect(other.getByText(LOST)).toBeVisible();
  await button(other, 'Next year').click();
  await expect(year(other)).toHaveText(/^2032/);
  expect(await kept(page)).toMatchObject({ year: 2033, names: { child1: 'Ana' } });
  expect([...errors, ...more]).toEqual([]);
});

test('"And if?" in a life with changes: from its own year in the game, and from 2026 beside the own life in 2040', async ({ page }) => {
  test.setTimeout(120_000);
  await useTestLife(page);
  const errors = watchErrors(page);
  const sheet = page.getByRole('dialog', { name: 'And if?' });
  const ask = async (event: string) => {
    if (await button(page, 'More about 2031').isVisible()) await openYear(page);
    await button(page, 'And if?').click();
    await sheet.getByRole('combobox', { name: 'In which year' }).selectOption('2035');
    await sheet.getByRole('button', { name: event }).click();
    await sheet.getByRole('button', { name: 'Show what follows' }).click();
    await expect(sheet.getByRole('status')).toContainText('of the 100 lives', { timeout: 60_000 });
  };
  const changes = { choices: { 2027: 'raise', 2029: 'care' }, names: { child1: 'Ana' } };
  await live(page, { year: 2031, ...changes }, 'abc', { parents: { mother: 88 } });
  await ask('You fall ill for a long time');
  await expect(sheet).toContainText('100 lives like yours from 2031 on. What will happen in your own life is not shown.');
  await expect(sheet.getByRole('region', { name: 'Your own life with it' })).toHaveCount(0);
  await expect(sheet).not.toContainText('changes you made');
  await page.keyboard.press('Escape');

  await begin(page, { year: 2040, stage: 'end', ...changes }, 'abc', { parents: { mother: 88 } });
  await expect(page.locator('.end__title')).toBeVisible();
  const now = page.locator('.thing', { has: page.getByRole('heading', { name: 'Work', exact: true }) }).locator('.thing__life--you dd > span');
  const was = await now.innerText();
  await ask('You lose your job');
  await expect(sheet).toContainText('These 100 lives start as you were in 2026. The changes you made are not in them; they are in your own life, shown after them.');
  const own = sheet.getByRole('region', { name: 'Your own life with it' });
  // The life as it was is the one of the page, changes and all.
  await expect(own.getByRole('listitem', { name: 'Work' }).locator('.andif__pair > div', { hasText: 'As it was' }).locator('dd > span')).toHaveText(was);
  await expectNoTextCutOff(page, '.sheet');
  await expectTouchTargets(page);
  await page.keyboard.press('Escape');
  await expect(now).toHaveText(was);
  expect(errors).toEqual([]);
});

test('read aloud: names and own words only with a voice of this device, and silence while "And if?" is open', async ({ page }) => {
  await useTestLife(page);
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const w = window as any;
    w.__queue = [];
    w.__all = [];
    w.SpeechSynthesisUtterance = class {
      voice: { name: string } | null = null;
      constructor(public text: string) {}
    };
    const voices = [
      { name: 'Google UK English Female', lang: 'en-GB', voiceURI: 'google-uk', localService: false },
      { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true },
    ];
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak: (u: { text: string; voice: { name: string } }) => {
          w.__queue.push(u.text);
          w.__all.push([u.voice?.name, u.text]);
        },
        cancel: () => (w.__queue = []),
      },
    });
  });
  const queue = () => page.evaluate(() => (window as any).__queue as string[]);
  // The child is six in 2028, the age of school, and in the year before the reader wrote something.
  await live(page, { year: 2028, names: { child2: 'Ana' }, notes: { 2027: 'adopt a cat' } });
  await expect(page.locator('.event__who').first()).toHaveText('Ana');
  await button(page, 'Read aloud').click();
  await expect.poll(queue).toContain('Ana.');
  expect(await queue()).toContain('In 2027 you wrote: adopt a cat.');

  await openYear(page);
  await page.locator('.aloud__voice summary').click();
  await page.getByRole('combobox', { name: 'Voice' }).selectOption('google-uk');
  await expect.poll(async () => (await queue()).length).toBeGreaterThan(0);
  await expect(page.locator('.event__who').first()).toHaveText('Ana');
  for (let y = 2029; y <= 2031; y++) {
    await button(page, 'Next year').click();
    await expect.poll(async () => (await queue())[0]).toBe(`${y}.`);
  }
  const online = await page.evaluate(() => (window as any).__all.filter(([voice]: string[]) => voice !== 'Daniel').map(([, text]: string[]) => text) as string[]);
  expect(online).toContain('2028.');
  expect(online.join(' ')).not.toMatch(/Ana|adopt|wrote/);

  await openYear(page);
  await button(page, 'And if?').click();
  await expect(page.getByRole('dialog', { name: 'And if?' })).toBeVisible();
  await expect.poll(queue).toEqual([]);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await queue())[0]).toBe('2031.');
  expect(errors).toEqual([]);
});

test('How this works lists every number of the real file, under headings in words', async ({ page }, info) => {
  const errors = watchErrors(page);
  const { numbers } = JSON.parse(readFileSync('public/simulations/mankind-2040/life.json', 'utf8')) as { numbers: { id: string }[] };
  await page.goto('./#/sim/mankind-2040/about');
  await button(page, 'Show the numbers behind a life').click();
  const groups = page.locator('.lifenum__group > summary');
  await expect(groups.first()).toHaveText(/^\s*Pay \(\d+\)/);
  for (const heading of await groups.allTextContents()) expect(heading.trim()).toMatch(/^[A-Z]/);
  for (const group of ['A partner\'s age', 'Grown children', 'Parents who need daily help']) await groups.filter({ hasText: group }).click();
  await expect(page.locator('.lifenum__row')).toHaveCount(numbers.length);
  await expect(page.locator('#life-numbers')).not.toContainText(/undefined|NaN/);
  await expectNoHorizontalScroll(page);
  await expectNoTextCutOff(page, '#life-numbers');
  await expectTouchTargets(page);
  await snapshot(page, info, 'together-numbers');
  expect(errors).toEqual([]);
});
