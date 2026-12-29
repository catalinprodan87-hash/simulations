import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, snapshot, watchErrors } from './checks';

const seeded: unknown[] = JSON.parse(fs.readFileSync('public/simulations/mankind-2040/reality-check.json', 'utf8'));

test('reality check: loads, launch notice, rows with sources, no sideways scroll', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/reality');
  await expect(page.getByRole('heading', { level: 1, name: 'Reality check' })).toBeVisible();
  await expect(page.getByText('Starts in 2027: 2026 is the starting point, built from published figures, so the simulation matches it by design.')).toBeVisible();
  const rows = page.getByRole('listitem');
  await expect(rows).toHaveCount(seeded.length);
  await expect(rows.first()).toContainText(/Projection|Estimate|Speculative/);
  await expect(rows.first()).toContainText('Source:');
  await expect(rows.first().getByText('Close').first()).toBeVisible();
  await expect(page.locator('body')).not.toContainText('NaN');
  // Each badge or chip word stays whole: long values ("22,370 USD (2021 PPP)") must wrap, not squeeze "Close" into "Clos/e".
  const badgeLines = await page.locator('.reality__badge, .reality__row .chip').evaluateAll((els) =>
    els.map((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return { text: el.textContent, kind: el.className, lines: new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size };
    }),
  );
  // Both kinds must be measured, so this guard can't go quiet if a class is renamed again.
  expect(badgeLines.some((b) => b.kind.includes('reality__badge'))).toBe(true);
  expect(badgeLines.some((b) => /\bchip\b/.test(b.kind))).toBe(true);
  expect(badgeLines.filter((b) => b.lines !== 1), 'badges broken across lines').toEqual([]);
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'reality');
  expect(errors).toEqual([]);
});

test('the entry screen links to the reality check', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('link', { name: 'Reality check' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/reality$/);
  await expect(page.getByText('Starts in 2027: 2026 is the starting point, built from published figures, so the simulation matches it by design.')).toBeVisible();
  await page.getByRole('link', { name: /home$/ }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'Watch a future' })).toBeVisible();
  expect(errors).toEqual([]);
});
