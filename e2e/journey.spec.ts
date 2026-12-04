import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, expectTouchTargets, openPanel, watchErrors } from './checks';

test('the whole journey: home, entry, story pick, explore, Bucharest, a person, Compare, Your 2040, Reality check', async ({ page }) => {
  const errors = watchErrors(page);

  // Home -> the live tile -> entry.
  await page.goto('./');
  await expect(page.getByRole('link', { name: /Mankind 2040/ }).first()).toBeVisible();
  await expectTouchTargets(page);
  await page.getByRole('link', { name: /Mankind 2040/ }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mankind 2040' })).toBeVisible();

  // Watch a future -> every story link leads to its own coming-soon page.
  await page.getByRole('button', { name: /Watch a future/ }).click();
  await expectTouchTargets(page);
  const stories = ['ai-boom', 'fractured', 'managed'];
  for (let i = 0; i < stories.length; i++) {
    await page.locator('.entry__future').nth(i).getByRole('link').click();
    await expect(page).toHaveURL(new RegExp(`#/sim/mankind-2040/story/${stories[i]}$`));
    await expect(page.getByText('Story mode is coming soon.')).toBeVisible();
    await expectTouchTargets(page);
    if (i < stories.length - 1) {
      await page.getByRole('link', { name: /Mankind 2040|Back/ }).first().click();
      await page.getByRole('button', { name: /Watch a future/ }).click();
    }
  }
  await page.getByRole('link', { name: 'Explore this future' }).first().click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=managed/);
  await openPanel(page, 'half'); // phone: the panel starts at peek
  await expect(page.getByRole('heading', { level: 2, name: '2026: World' })).toBeVisible();
  await expectTouchTargets(page);

  // Zoom to Bucharest with the level button, then meet a named person from the panel.
  await page.getByRole('button', { name: 'Bucharest', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: '2026: Bucharest' })).toBeVisible();
  const person = page.locator('.people').getByRole('button').first();
  await person.scrollIntoViewIfNeeded();
  const name = (await person.textContent()) ?? '';
  await person.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText(name.trim().split(/\s+/)[0]);
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expectNoHorizontalScroll(page);

  // Compare -> back to Explore.
  await page.getByRole('link', { name: 'Compare futures' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compare futures' })).toBeVisible();
  await expectTouchTargets(page);
  await page.getByRole('link', { name: /Explore|Back/ }).first().click();
  await openPanel(page); // a fresh Explore starts at peek on a phone
  await expect(page.getByRole('heading', { level: 2, name: /: Bucharest$/ })).toBeVisible();

  // Your 2040 (coming soon), then the Reality check, through the entry screen.
  await page.getByRole('link', { name: 'Mankind 2040 home' }).click();
  await page.getByRole('link', { name: /Your 2040/ }).click();
  await expect(page.getByText('Your 2040 is coming soon.')).toBeVisible();
  await expectTouchTargets(page);
  await page.getByRole('link', { name: /Mankind 2040|Back/ }).first().click();
  await page.getByRole('link', { name: 'Reality check' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Reality check/i })).toBeVisible();
  await expectTouchTargets(page);
  await expectNoHorizontalScroll(page);

  expect(errors).toEqual([]);
});
