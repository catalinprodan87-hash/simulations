import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, watchErrors } from './checks';

/* Every named person, read from the REAL content, shows their own 2040 update in Explore and in Compare.
 * 2040 is where the futures differ most: some people have died in one future and not another, and their later
 * updates are written from the family's side. Nothing here hard-codes content; the expected text comes from the files. */

const FUTURES = ['ai-boom', 'fractured', 'managed'] as const;
const LEVELS = ['world', 'romania', 'bucharest'] as const;
const YEAR = '2040';

type Person = { id: string; name: string; level: string; years: Record<string, string> };
const people = Object.fromEntries(
  FUTURES.map((f) => [f, JSON.parse(fs.readFileSync(`public/simulations/mankind-2040/futures/${f}/characters.json`, 'utf8')) as Person[]]),
) as Record<(typeof FUTURES)[number], Person[]>;

test('in Explore, every person\'s card in 2040 shows that future\'s 2040 update', async ({ page }, testInfo) => {
  // The phone opens the same card from the sheet (phone.spec); one full sweep, at desktop, is enough here.
  test.skip(testInfo.project.name === 'phone', 'desktop sweep; the phone card is covered in phone.spec');
  const errors = watchErrors(page);
  for (const future of FUTURES) {
    for (const level of LEVELS) {
      const here = people[future].filter((c) => c.level === level);
      expect(here.length).toBeGreaterThan(0);
      // Explore reads its URL only when it mounts, and a hash-only goto keeps it mounted: start from a blank page each time.
      await page.goto('about:blank');
      await page.goto(`./#/sim/mankind-2040/explore?future=${future}&level=${level}&year=${YEAR}`);
      await expect(page.getByRole('heading', { level: 2, name: new RegExp(`^${YEAR}:`) })).toBeVisible();
      await expect(page.locator('.person')).toHaveCount(here.length);
      for (const c of here) {
        const update = c.years[YEAR];
        const row = page.locator('.person').filter({ hasText: c.name });
        await expect(row, `${future} ${level} ${c.id} list update`).toContainText(update);
        await row.click();
        const dialog = page.getByRole('dialog', { name: c.name });
        await expect(dialog.locator('[aria-current="true"]'), `${future} ${level} ${c.id} card`).toContainText(update);
        await expect(dialog).not.toContainText(/NaN|undefined/);
        await expectNoHorizontalScroll(page);
        await dialog.getByRole('button', { name: 'Close' }).click();
        await expect(dialog).toHaveCount(0);
      }
    }
  }
  expect(errors).toEqual([]);
});

test('in Compare, following each person in 2040 shows each future\'s own update side by side', async ({ page }) => {
  const errors = watchErrors(page);
  for (const level of LEVELS) {
    await page.goto(`./#/sim/mankind-2040/compare?year=${YEAR}&level=${level}`);
    const shared = people['ai-boom'].filter(
      (c) => c.level === level && FUTURES.every((f) => people[f].some((x) => x.id === c.id && x.level === level)),
    );
    expect(shared.length).toBeGreaterThan(0);
    await expect(page.locator('.compare__col')).toHaveCount(FUTURES.length);
    for (const c of shared) {
      await page.getByLabel('Follow one person').selectOption(c.id);
      for (const f of FUTURES) {
        const person = page.locator(`section[aria-labelledby="col-${f}"] .compare__person`);
        await expect(person.getByRole('heading', { name: c.name })).toBeVisible();
        await expect(person, `${level} ${c.id} in ${f}`).toContainText(people[f].find((x) => x.id === c.id)!.years[YEAR]);
      }
      await expectNoHorizontalScroll(page);
    }
  }
  expect(errors).toEqual([]);
});
